import {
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
    const user = await getAuthenticatedUser(supabase, req);
    if (!user) {
      return jsonResponse({ error: 'Требуется авторизация.' }, 401);
    }

    // Strict server-side admin verification from PostgreSQL profiles table
    const { data: profile } = await supabase
      .from('profiles')
      .select('id, role, is_banned')
      .eq('id', user.id)
      .single();

    if (!profile || profile.role !== 'admin' || profile.is_banned) {
      return jsonResponse({ error: 'Доступ запрещён: требуются права администратора.' }, 403);
    }

    const body = (await req.json().catch(() => ({}))) as Record<string, unknown>;
    const action = typeof body.action === 'string' ? body.action : 'overview';

    if (action === 'overview') {
      const [
        { count: usersCount },
        { count: postcardsCount },
        { count: couplesCount },
        { count: memoriesCount },
        { count: gamesCount },
        { data: templates },
        { data: reports },
        { data: users },
        { data: postcards },
      ] = await Promise.all([
        supabase.from('profiles').select('id', { count: 'exact', head: true }),
        supabase.from('postcards').select('id', { count: 'exact', head: true }),
        supabase.from('couples').select('id', { count: 'exact', head: true }),
        supabase.from('memories').select('id', { count: 'exact', head: true }),
        supabase.from('game_sessions').select('id', { count: 'exact', head: true }),
        supabase.from('templates').select('*').order('sort_order', { ascending: true }),
        supabase.from('reports').select('*').order('created_at', { ascending: false }).limit(50),
        supabase
          .from('profiles')
          .select('id, email, name, role, is_banned, created_at, subscriptions(plan)')
          .order('created_at', { ascending: false })
          .limit(100),
        supabase
          .from('postcards')
          .select(
            'id, public_token, type, category, title, recipient_name, sender_name, is_guest, is_published, is_blocked, views_count, created_at'
          )
          .order('created_at', { ascending: false })
          .limit(50),
      ]);

      return jsonResponse({
        stats: {
          usersCount: usersCount ?? 0,
          surprisesCount: postcardsCount ?? 0,
          couplesCount: couplesCount ?? 0,
          memoriesCount: memoriesCount ?? 0,
          openReportsCount: (reports || []).filter((r) => r.status === 'open').length,
          gamesCount: gamesCount ?? 0,
        },
        templates: templates || [],
        reports: reports || [],
        users: users || [],
        postcards: postcards || [],
      });
    }

    if (action === 'update_template') {
      const id = sanitizeText(body.id, 40);
      const patch: Record<string, unknown> = {};
      if (typeof body.enabled === 'boolean') patch.enabled = body.enabled;
      if (body.tier === 'free' || body.tier === 'premium') patch.tier = body.tier;

      const { data: template, error } = await supabase
        .from('templates')
        .update(patch)
        .eq('id', id)
        .select('*')
        .single();

      if (error || !template) return jsonResponse({ error: 'Шаблон не найден.' }, 404);
      return jsonResponse({ template });
    }

    if (action === 'moderate_report') {
      const id = sanitizeText(body.id, 64);
      const status = body.status === 'resolved' || body.status === 'dismissed' ? body.status : null;
      if (!status) return jsonResponse({ error: 'Некорректный статус жалобы.' }, 400);

      const { data: report, error } = await supabase
        .from('reports')
        .update({ status, reviewed_by: user.id })
        .eq('id', id)
        .select('*')
        .single();

      if (error || !report) return jsonResponse({ error: 'Жалоба не найдена.' }, 404);

      if (body.blockSurprise === true) {
        await supabase
          .from('postcards')
          .update({ is_blocked: true })
          .eq('id', report.postcard_id);
      }
      return jsonResponse({ report });
    }

    if (action === 'toggle_ban') {
      const targetId = sanitizeText(body.userId, 64);
      const { data: target } = await supabase
        .from('profiles')
        .select('id, role')
        .eq('id', targetId)
        .maybeSingle();

      if (!target || target.role === 'admin') {
        return jsonResponse({ error: 'Невозможно изменить статус этого пользователя.' }, 400);
      }

      const { data: updated } = await supabase
        .from('profiles')
        .update({ is_banned: Boolean(body.banned) })
        .eq('id', targetId)
        .select('id, email, name, role, is_banned, created_at')
        .single();

      return jsonResponse({ user: updated });
    }

    if (action === 'delete_postcard') {
      const postcardId = sanitizeText(body.postcardId, 64);
      const { data: mediaList } = await supabase
        .from('postcard_media')
        .select('storage_path')
        .eq('postcard_id', postcardId);

      if (mediaList && mediaList.length > 0) {
        await supabase.storage
          .from('postcard-media')
          .remove(mediaList.map((m) => m.storage_path));
      }

      await supabase.from('postcards').delete().eq('id', postcardId);
      return jsonResponse({ ok: true });
    }

    return jsonResponse({ error: 'Неизвестное действие администратора.' }, 400);
  } catch (err) {
    console.error('admin-actions error:', err);
    return jsonResponse({ error: 'Внутренняя ошибка сервера.' }, 500);
  }
});
