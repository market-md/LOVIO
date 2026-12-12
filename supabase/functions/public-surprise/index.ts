import {
  checkRateLimit,
  corsHeaders,
  getAuthenticatedUser,
  getServiceClient,
  jsonResponse,
  sanitizeText,
} from '../_shared/cors.ts';

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders });
  }

  try {
    const supabase = getServiceClient();
    const body = (await req.json().catch(() => ({}))) as Record<string, unknown>;
    const action = typeof body.action === 'string' ? body.action : 'view';

    if (action === 'report') {
      const allowed = await checkRateLimit(supabase, req, 'public_report', 10, 60);
      if (!allowed) return jsonResponse({ error: 'Превышен лимит жалоб.' }, 429);

      const publicToken = sanitizeText(body.publicToken, 96);
      const reason = sanitizeText(body.reason, 500);
      if (!publicToken || reason.length < 3) {
        return jsonResponse({ error: 'Укажите корректную причину жалобы.' }, 400);
      }

      const { data: card } = await supabase
        .from('postcards')
        .select('id, public_token')
        .eq('public_token', publicToken)
        .maybeSingle();

      if (!card) return jsonResponse({ error: 'Открытка не найдена.' }, 404);

      await supabase.from('reports').insert({
        postcard_id: card.id,
        public_token: card.public_token,
        reason,
        status: 'open',
      });

      return jsonResponse({ ok: true }, 201);
    }

    if (action === 'open_secret_note') {
      const allowed = await checkRateLimit(supabase, req, 'open_secret_note', 40, 15);
      if (!allowed) return jsonResponse({ error: 'Слишком много запросов.' }, 429);

      const publicToken = sanitizeText(body.publicToken, 96);
      const noteId = sanitizeText(body.noteId, 64);

      const { data: card } = await supabase
        .from('postcards')
        .select('id, is_published, is_blocked')
        .eq('public_token', publicToken)
        .maybeSingle();

      if (!card || !card.is_published || card.is_blocked) {
        return jsonResponse({ error: 'Коробочка не найдена.' }, 404);
      }

      const { data: box } = await supabase
        .from('surprise_boxes')
        .select('id')
        .eq('postcard_id', card.id)
        .maybeSingle();

      if (!box) return jsonResponse({ error: 'Коробочка не найдена.' }, 404);

      const { data: note } = await supabase
        .from('surprise_messages')
        .update({ is_opened: true, opened_at: new Date().toISOString() })
        .eq('id', noteId)
        .eq('box_id', box.id)
        .select('id, label, message, is_opened')
        .maybeSingle();

      if (!note) return jsonResponse({ error: 'Записка не найдена.' }, 404);
      return jsonResponse({ note });
    }

    // Default: view public postcard by random token
    const allowed = await checkRateLimit(supabase, req, 'public_view', 60, 5);
    if (!allowed) return jsonResponse({ error: 'Слишком много просмотров. Попробуйте через пару минут.' }, 429);

    const token = sanitizeText(body.publicToken, 96);
    if (!token) return jsonResponse({ error: 'Не указан токен открытки.' }, 400);

    const { data: card } = await supabase
      .from('postcards')
      .select('*')
      .eq('public_token', token)
      .maybeSingle();

    if (!card || !card.is_published) {
      return jsonResponse({ error: 'Сюрприз по этой ссылке не найден или был удалён.' }, 404);
    }

    if (card.is_blocked) {
      return jsonResponse({ error: 'Этот сюрприз скрыт модератором за нарушение правил.' }, 403);
    }

    if (card.expires_at && new Date(card.expires_at).getTime() < Date.now()) {
      return jsonResponse({ error: 'Срок хранения этой гостевой открытки истёк.' }, 410);
    }

    await supabase
      .from('postcards')
      .update({
        views_count: (card.views_count || 0) + 1,
        opened_at: card.opened_at || new Date().toISOString(),
      })
      .eq('id', card.id);

    const authUser = await getAuthenticatedUser(supabase, req);
    const isOwner = Boolean(authUser && card.owner_id === authUser.id);
    const serverNow = new Date();
    const isLockedFuture =
      card.type === 'future_letter' &&
      card.unlock_at &&
      serverNow.getTime() < new Date(card.unlock_at).getTime() &&
      !isOwner;

    // Strip internal UUIDs and secret manage hash!
    const publicBase = {
      publicToken: card.public_token,
      type: card.type,
      category: card.category,
      title: card.title,
      recipientName: card.recipient_name,
      senderName: card.sender_name,
      theme: card.theme,
      animation: card.animation,
      music: card.music,
      unlockAt: card.unlock_at,
      giftKind: card.gift_kind,
      giftMeta: card.gift_meta,
      viewsCount: (card.views_count || 0) + 1,
      createdAt: card.created_at,
    };

    if (isLockedFuture) {
      return jsonResponse({
        locked: true,
        serverNow: serverNow.toISOString(),
        unlockAt: card.unlock_at,
        surprise: publicBase,
      });
    }

    // Generate short-lived signed URLs for postcard media ONLY after passing access & unlock checks
    const { data: mediaRows } = await supabase
      .from('postcard_media')
      .select('storage_path')
      .eq('postcard_id', card.id)
      .order('sort_order', { ascending: true });

    const photos: string[] = [];
    for (const m of mediaRows || []) {
      const { data: signed } = await supabase.storage
        .from('postcard-media')
        .createSignedUrl(m.storage_path, 3600);
      if (signed?.signedUrl) photos.push(signed.signedUrl);
    }

    let secretNotes: Array<{ id: string; label: string; message: string; opened: boolean }> | undefined;
    if (card.type === 'secret_box') {
      const { data: box } = await supabase
        .from('surprise_boxes')
        .select('id')
        .eq('postcard_id', card.id)
        .maybeSingle();

      if (box) {
        const { data: notes } = await supabase
          .from('surprise_messages')
          .select('id, label, message, is_opened')
          .eq('box_id', box.id)
          .order('sort_order', { ascending: true });
        secretNotes = (notes || []).map((n) => ({
          id: n.id,
          label: n.label,
          message: n.message,
          opened: n.is_opened,
        }));
      }
    }

    return jsonResponse({
      locked: false,
      serverNow: serverNow.toISOString(),
      unlockAt: card.unlock_at,
      surprise: {
        ...publicBase,
        message: card.message,
        photos,
        reasons: card.reasons || undefined,
        secretNotes,
        blocks: card.blocks || undefined,
      },
    });
  } catch (err) {
    console.error('public-surprise error:', err);
    return jsonResponse({ error: 'Ошибка загрузки открытки.' }, 500);
  }
});
