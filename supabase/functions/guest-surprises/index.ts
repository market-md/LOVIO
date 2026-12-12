import {
  checkRateLimit,
  corsHeaders,
  decodeAndValidateBase64Image,
  getAuthenticatedUser,
  getServiceClient,
  jsonResponse,
  randomToken,
  sanitizeText,
  sha256Hex,
} from '../_shared/cors.ts';

const ALLOWED_TYPES = new Set([
  'card',
  'future_letter',
  'reasons_book',
  'secret_box',
  'virtual_gift',
  'custom_page',
]);
const ALLOWED_CATEGORIES = new Set([
  'love',
  'miss',
  'morning',
  'night',
  'anniversary',
  'apology',
  'birthday',
  'just_because',
]);
const ALLOWED_THEMES = new Set(['blush', 'lavender', 'ivory', 'velvet']);
const ALLOWED_ANIM = new Set(['none', 'petals', 'hearts', 'stars']);
const ALLOWED_MUSIC = new Set(['none', 'waltz', 'lullaby', 'twilight']);
const ALLOWED_GIFTS = new Set(['bouquet', 'star', 'plush', 'polaroid', 'heart_locket']);

function parsePostcardPayload(body: Record<string, unknown>) {
  const type = typeof body.type === 'string' && ALLOWED_TYPES.has(body.type) ? body.type : 'card';
  const category =
    typeof body.category === 'string' && ALLOWED_CATEGORIES.has(body.category)
      ? body.category
      : 'love';
  const theme =
    typeof body.theme === 'string' && ALLOWED_THEMES.has(body.theme) ? body.theme : 'blush';
  const animation =
    typeof body.animation === 'string' && ALLOWED_ANIM.has(body.animation)
      ? body.animation
      : 'petals';
  const music =
    typeof body.music === 'string' && ALLOWED_MUSIC.has(body.music) ? body.music : 'waltz';
  const giftKind =
    typeof body.giftKind === 'string' && ALLOWED_GIFTS.has(body.giftKind) ? body.giftKind : null;

  const title = sanitizeText(body.title, 180);
  const recipientName = sanitizeText(body.recipientName, 80);
  const senderName = sanitizeText(body.senderName, 80);
  const message = sanitizeText(body.message, 8000);

  if (!title || !recipientName || !senderName) {
    return { ok: false as const, error: 'Заполните заголовок, имя получателя и имя отправителя.' };
  }
  if ((type === 'card' || type === 'future_letter') && !message) {
    return { ok: false as const, error: 'Добавьте текст вашего письма.' };
  }

  let unlockAt: string | null = null;
  if (type === 'future_letter') {
    if (typeof body.unlockAt !== 'string') {
      return { ok: false as const, error: 'Выберите дату и время открытия письма.' };
    }
    const dt = new Date(body.unlockAt);
    if (Number.isNaN(dt.getTime())) {
      return { ok: false as const, error: 'Некорректная дата открытия.' };
    }
    unlockAt = dt.toISOString();
  }

  const reasons = Array.isArray(body.reasons)
    ? body.reasons.map((r) => sanitizeText(r, 240)).filter(Boolean).slice(0, 100)
    : null;

  const secretNotes = Array.isArray(body.secretNotes)
    ? body.secretNotes
        .slice(0, 24)
        .map((n: unknown, idx: number) => {
          const rec = (n || {}) as Record<string, unknown>;
          return {
            label: sanitizeText(rec.label, 90) || `Секрет #${idx + 1}`,
            message: sanitizeText(rec.message, 1500),
          };
        })
        .filter((n) => n.message.length > 0)
    : [];

  const blocks = Array.isArray(body.blocks)
    ? body.blocks.slice(0, 12).map((b: unknown, idx: number) => {
        const rec = (b || {}) as Record<string, unknown>;
        return {
          id: sanitizeText(rec.id, 40) || `blk_${idx + 1}`,
          type: ['hero', 'story', 'gallery', 'quote', 'countdown'].includes(String(rec.type))
            ? String(rec.type)
            : 'story',
          heading: sanitizeText(rec.heading, 140),
          body: sanitizeText(rec.body, 3000),
          targetDate: typeof rec.targetDate === 'string' ? sanitizeText(rec.targetDate, 40) : undefined,
        };
      })
    : null;

  return {
    ok: true as const,
    data: {
      type,
      category,
      title,
      recipientName,
      senderName,
      message,
      theme,
      animation,
      music,
      unlockAt,
      reasons,
      secretNotes,
      giftKind,
      giftMeta: sanitizeText(body.giftMeta, 240) || null,
      blocks,
    },
  };
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders });
  }

  try {
    const supabase = getServiceClient();
    const body = (await req.json().catch(() => ({}))) as Record<string, unknown>;
    const action = typeof body.action === 'string' ? body.action : '';

    // Honeypot anti-spam check
    if (typeof body.honeypot === 'string' && body.honeypot.trim().length > 0) {
      return jsonResponse({ error: 'Отклонено системой защиты от спама.' }, 400);
    }

    if (action === 'create') {
      const allowed = await checkRateLimit(supabase, req, 'guest_create', 15, 60);
      if (!allowed) {
        return jsonResponse({ error: 'Превышен лимит создания открыток. Попробуйте позже.' }, 429);
      }

      const parsed = parsePostcardPayload(body);
      if (!parsed.ok) {
        return jsonResponse({ error: parsed.error }, 400);
      }

      const publicToken = randomToken(16);
      const manageToken = randomToken(24);
      const manageTokenHash = await sha256Hex(manageToken);
      const expiresAt = new Date(Date.now() + 90 * 24 * 60 * 60 * 1000).toISOString();

      const { data: created, error: insertErr } = await supabase
        .from('postcards')
        .insert({
          public_token: publicToken,
          manage_token_hash: manageTokenHash,
          is_guest: true,
          is_published: true,
          type: parsed.data.type,
          category: parsed.data.category,
          title: parsed.data.title,
          recipient_name: parsed.data.recipientName,
          sender_name: parsed.data.senderName,
          message: parsed.data.message,
          theme: parsed.data.theme,
          animation: parsed.data.animation,
          music: parsed.data.music,
          unlock_at: parsed.data.unlockAt,
          reasons: parsed.data.reasons,
          gift_kind: parsed.data.giftKind,
          gift_meta: parsed.data.giftMeta,
          blocks: parsed.data.blocks,
          expires_at: expiresAt,
        })
        .select('*')
        .single();

      if (insertErr || !created) {
        return jsonResponse({ error: 'Не удалось сохранить гостевой сюрприз.' }, 500);
      }

      // Secret box normalized rows
      if (parsed.data.type === 'secret_box' && parsed.data.secretNotes.length > 0) {
        const { data: box } = await supabase
          .from('surprise_boxes')
          .insert({
            postcard_id: created.id,
            title: parsed.data.title,
            description: parsed.data.message,
          })
          .select('id')
          .single();

        if (box) {
          await supabase.from('surprise_messages').insert(
            parsed.data.secretNotes.map((n, idx) => ({
              box_id: box.id,
              label: n.label,
              message: n.message,
              sort_order: idx,
            }))
          );
        }
      }

      // Guest media upload (max 2 images, <= 5 MB each, magic byte verified)
      const rawPhotos = Array.isArray(body.photos) ? body.photos.slice(0, 2) : [];
      const signedUrls: string[] = [];
      for (let i = 0; i < rawPhotos.length; i++) {
        const decoded = decodeAndValidateBase64Image(rawPhotos[i]);
        if (!decoded) continue;
        const storagePath = `guests/${created.id}/${Date.now()}_${i}.${decoded.ext}`;
        const { error: upErr } = await supabase.storage
          .from('postcard-media')
          .upload(storagePath, decoded.bytes, { contentType: decoded.mimeType, upsert: false });

        if (!upErr) {
          await supabase.from('postcard_media').insert({
            postcard_id: created.id,
            storage_path: storagePath,
            mime_type: decoded.mimeType,
            size_bytes: decoded.bytes.byteLength,
            sort_order: i,
          });
          const { data: signed } = await supabase.storage
            .from('postcard-media')
            .createSignedUrl(storagePath, 3600);
          if (signed?.signedUrl) signedUrls.push(signed.signedUrl);
        }
      }

      return jsonResponse(
        {
          publicToken: created.public_token,
          publicUrl: `/#/card/${created.public_token}`,
          manageToken,
          manageUrl: `/#/manage/${manageToken}`,
          expiresAt: created.expires_at,
          photos: signedUrls,
        },
        201
      );
    }

    if (action === 'get_manage' || action === 'update_manage' || action === 'delete_manage') {
      const allowed = await checkRateLimit(supabase, req, 'guest_manage', 30, 15);
      if (!allowed) {
        return jsonResponse({ error: 'Слишком много попыток управления. Подождите 15 минут.' }, 429);
      }

      const rawManage = sanitizeText(body.manageToken, 140);
      if (!rawManage) {
        return jsonResponse({ error: 'Отсутствует токен управления.' }, 400);
      }
      const manageHash = await sha256Hex(rawManage);

      const { data: found } = await supabase
        .from('postcards')
        .select('*')
        .eq('manage_token_hash', manageHash)
        .eq('is_guest', true)
        .maybeSingle();

      if (!found) {
        return jsonResponse({ error: 'Ссылка управления недействительна или открытка удалена.' }, 404);
      }

      if (action === 'delete_manage') {
        const { data: mediaList } = await supabase
          .from('postcard_media')
          .select('storage_path')
          .eq('postcard_id', found.id);

        if (mediaList && mediaList.length > 0) {
          await supabase.storage
            .from('postcard-media')
            .remove(mediaList.map((m) => m.storage_path));
        }
        await supabase.from('postcards').delete().eq('id', found.id);
        return jsonResponse({ ok: true });
      }

      if (action === 'update_manage') {
        const parsed = parsePostcardPayload(body);
        if (!parsed.ok) {
          return jsonResponse({ error: parsed.error }, 400);
        }
        const { data: updated, error: updErr } = await supabase
          .from('postcards')
          .update({
            title: parsed.data.title,
            recipient_name: parsed.data.recipientName,
            sender_name: parsed.data.senderName,
            message: parsed.data.message,
            theme: parsed.data.theme,
            animation: parsed.data.animation,
            music: parsed.data.music,
            unlock_at: parsed.data.unlockAt,
            reasons: parsed.data.reasons,
            gift_kind: parsed.data.giftKind,
            gift_meta: parsed.data.giftMeta,
            blocks: parsed.data.blocks,
          })
          .eq('id', found.id)
          .select('*')
          .single();

        if (updErr || !updated) {
          return jsonResponse({ error: 'Не удалось обновить открытку.' }, 500);
        }

        const { manage_token_hash: _mth, ...safe } = updated;
        return jsonResponse({ postcard: safe });
      }

      // get_manage
      const { data: mediaRows } = await supabase
        .from('postcard_media')
        .select('storage_path')
        .eq('postcard_id', found.id)
        .order('sort_order', { ascending: true });

      const photos: string[] = [];
      for (const m of mediaRows || []) {
        const { data: signed } = await supabase.storage
          .from('postcard-media')
          .createSignedUrl(m.storage_path, 3600);
        if (signed?.signedUrl) photos.push(signed.signedUrl);
      }

      const { manage_token_hash: _mth, ...safe } = found;
      return jsonResponse({ postcard: safe, photos });
    }

    // Couple games (works for both guests & registered users safely via server)
    if (action === 'create_game') {
      const allowed = await checkRateLimit(supabase, req, 'game_create', 20, 60);
      if (!allowed) return jsonResponse({ error: 'Лимит создания игр исчерпан.' }, 429);

      const authUser = await getAuthenticatedUser(supabase, req);
      const mode = ['know_me', 'truth_or_dare', 'romantic_qa', 'guess_partner', 'random_task'].includes(
        String(body.mode)
      )
        ? String(body.mode)
        : 'know_me';

      const title = sanitizeText(body.title, 120) || 'Наша игра для двоих';
      const creatorName = sanitizeText(body.creatorName, 80) || 'Партнёр';
      const rawQuestions = Array.isArray(body.questions) ? body.questions.slice(0, 20) : [];
      const questions = rawQuestions
        .map((q: unknown, i: number) => {
          const rec = (q || {}) as Record<string, unknown>;
          return {
            id: `q_${i + 1}`,
            prompt: sanitizeText(rec.prompt, 280),
            options: Array.isArray(rec.options)
              ? rec.options.map((o) => sanitizeText(o, 100)).filter(Boolean).slice(0, 5)
              : undefined,
            authorAnswer: sanitizeText(rec.authorAnswer, 200) || undefined,
          };
        })
        .filter((q) => q.prompt.length > 0);

      if (questions.length === 0) {
        return jsonResponse({ error: 'Добавьте хотя бы один вопрос для игры.' }, 400);
      }

      let coupleId: string | null = null;
      if (authUser) {
        const { data: cm } = await supabase
          .from('couple_members')
          .select('couple_id')
          .eq('user_id', authUser.id)
          .maybeSingle();
        coupleId = cm?.couple_id ?? null;
      }

      const code = `LV-${randomToken(4).toUpperCase().replace(/[^A-Z0-9]/g, '7').slice(0, 6)}`;
      const { data: session, error: gErr } = await supabase
        .from('game_sessions')
        .insert({
          game_id: mode,
          code,
          title,
          creator_id: authUser?.id ?? null,
          couple_id: coupleId,
          creator_name: creatorName,
          questions,
          status: 'waiting',
        })
        .select('*')
        .single();

      if (gErr || !session) {
        return jsonResponse({ error: 'Не удалось создать игровую сессию.' }, 500);
      }

      return jsonResponse({ game: session, inviteUrl: `/#/game/${session.code}` }, 201);
    }

    if (action === 'get_game') {
      const code = sanitizeText(body.code, 24).toUpperCase();
      if (!code) return jsonResponse({ error: 'Укажите код игры.' }, 400);

      const { data: game } = await supabase
        .from('game_sessions')
        .select('code, game_id, title, creator_name, partner_name, questions, status, score, created_at')
        .eq('code', code)
        .gt('expires_at', new Date().toISOString())
        .maybeSingle();

      if (!game) return jsonResponse({ error: 'Игра по этому коду не найдена.' }, 404);
      return jsonResponse({ game });
    }

    if (action === 'submit_game') {
      const allowed = await checkRateLimit(supabase, req, 'game_submit', 30, 15);
      if (!allowed) return jsonResponse({ error: 'Слишком много попыток.' }, 429);

      const code = sanitizeText(body.code, 24).toUpperCase();
      const partnerName = sanitizeText(body.partnerName, 80) || 'Партнёр';
      const answers = (body.answers || {}) as Record<string, string>;

      const { data: game } = await supabase
        .from('game_sessions')
        .select('*')
        .eq('code', code)
        .maybeSingle();

      if (!game) return jsonResponse({ error: 'Игра не найдена.' }, 404);

      const questions = Array.isArray(game.questions) ? game.questions : [];
      let matches = 0;
      let totalWithAuthor = 0;

      const updatedQuestions = questions.map((q: Record<string, unknown>) => {
        const qId = String(q.id || '');
        const partnerAns = typeof answers[qId] === 'string' ? sanitizeText(answers[qId], 200) : undefined;
        const authorAns = typeof q.authorAnswer === 'string' ? q.authorAnswer : undefined;
        if (authorAns) {
          totalWithAuthor += 1;
          if (partnerAns && partnerAns.toLowerCase() === authorAns.toLowerCase()) {
            matches += 1;
          }
        }
        return { ...q, partnerAnswer: partnerAns };
      });

      const score = totalWithAuthor > 0 ? Math.round((matches / totalWithAuthor) * 100) : 100;
      const { data: saved } = await supabase
        .from('game_sessions')
        .update({
          partner_name: partnerName,
          questions: updatedQuestions,
          status: 'completed',
          score,
        })
        .eq('id', game.id)
        .select('code, game_id, title, creator_name, partner_name, questions, status, score, created_at')
        .single();

      if (game.creator_id) {
        await supabase.from('notifications').insert({
          user_id: game.creator_id,
          title: `${partnerName} прошёл(а) вашу игру`,
          body: `Игра «${game.title}» завершена — результат ${score}%.`,
          kind: 'game',
          link: `/game/${game.code}`,
        });
      }

      return jsonResponse({ game: saved });
    }

    return jsonResponse({ error: 'Неизвестное действие.' }, 400);
  } catch (err) {
    console.error('guest-surprises error:', err);
    return jsonResponse({ error: 'Внутренняя ошибка сервера.' }, 500);
  }
});
