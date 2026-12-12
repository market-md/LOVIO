import {
  checkRateLimit,
  corsHeaders,
  getAuthenticatedUser,
  getServiceClient,
  jsonResponse,
  randomToken,
  sanitizeText,
} from '../_shared/cors.ts';

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders });
  }

  try {
    const supabase = getServiceClient();
    const body = (await req.json().catch(() => ({}))) as Record<string, unknown>;
    const action = typeof body.action === 'string' ? body.action : '';

    if (action === 'preview') {
      const allowed = await checkRateLimit(supabase, req, 'invite_preview', 30, 15);
      if (!allowed) return jsonResponse({ error: 'Слишком много проверок приглашения.' }, 429);

      const code = sanitizeText(body.code, 40).toUpperCase();
      if (!code) return jsonResponse({ error: 'Укажите код приглашения.' }, 400);

      const { data: couple } = await supabase
        .from('couples')
        .select('id, name, invite_expires_at')
        .eq('invite_code', code)
        .maybeSingle();

      if (!couple) {
        return jsonResponse({ error: 'Приглашение не найдено или уже недействительно.' }, 404);
      }
      if (couple.invite_expires_at && new Date(couple.invite_expires_at).getTime() < Date.now()) {
        return jsonResponse({ error: 'Срок действия приглашения истёк.' }, 410);
      }

      const { data: members } = await supabase
        .from('couple_members')
        .select('user_id, profiles(name)')
        .eq('couple_id', couple.id);

      const firstMember = members?.[0] as { profiles?: { name?: string } } | undefined;
      return jsonResponse({
        couplePreview: {
          name: couple.name,
          inviterName: firstMember?.profiles?.name || 'Ваш партнёр',
          spotsLeft: Math.max(0, 2 - (members?.length || 0)),
        },
      });
    }

    // All remaining actions require valid Supabase Auth JWT
    const user = await getAuthenticatedUser(supabase, req);
    if (!user) {
      return jsonResponse({ error: 'Требуется авторизация.' }, 401);
    }

    if (action === 'create_invite') {
      const { data: existingMember } = await supabase
        .from('couple_members')
        .select('couple_id')
        .eq('user_id', user.id)
        .maybeSingle();

      let coupleId = existingMember?.couple_id;
      const inviteCode = randomToken(6).toUpperCase().replace(/[^A-Z0-9]/g, 'K').slice(0, 10);
      const inviteExpiresAt = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString();

      if (!coupleId) {
        const { data: profile } = await supabase
          .from('profiles')
          .select('name')
          .eq('id', user.id)
          .single();

        const startedAt =
          typeof body.startedAt === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(body.startedAt)
            ? body.startedAt
            : new Date().toISOString().slice(0, 10);

        const { data: createdCouple, error: cErr } = await supabase
          .from('couples')
          .insert({
            name: sanitizeText(body.name, 100) || `Пространство ${profile?.name || 'пары'}`,
            started_at: startedAt,
            invite_code: inviteCode,
            invite_expires_at: inviteExpiresAt,
            created_by: user.id,
          })
          .select('*')
          .single();

        if (cErr || !createdCouple) {
          return jsonResponse({ error: 'Не удалось создать пространство пары.' }, 500);
        }
        coupleId = createdCouple.id;

        await supabase.from('couple_members').insert({
          couple_id: coupleId,
          user_id: user.id,
          role: 'creator',
        });
      } else {
        await supabase
          .from('couples')
          .update({ invite_code: inviteCode, invite_expires_at: inviteExpiresAt })
          .eq('id', coupleId);
      }

      return jsonResponse({
        inviteCode,
        inviteUrl: `/#/invite/${inviteCode}`,
        expiresAt: inviteExpiresAt,
      });
    }

    if (action === 'join') {
      const code = sanitizeText(body.code, 40).toUpperCase();
      if (!code) return jsonResponse({ error: 'Укажите код приглашения.' }, 400);

      const { data: couple } = await supabase
        .from('couples')
        .select('*')
        .eq('invite_code', code)
        .maybeSingle();

      if (!couple) {
        return jsonResponse({ error: 'Приглашение не найдено.' }, 404);
      }
      if (couple.invite_expires_at && new Date(couple.invite_expires_at).getTime() < Date.now()) {
        return jsonResponse({ error: 'Срок приглашения истёк.' }, 410);
      }

      const { data: members } = await supabase
        .from('couple_members')
        .select('user_id, profiles(name)')
        .eq('couple_id', couple.id);

      const memberIds = (members || []).map((m) => m.user_id);
      if (memberIds.includes(user.id)) {
        return jsonResponse({ ok: true, coupleId: couple.id });
      }
      if (memberIds.length >= 2) {
        return jsonResponse({ error: 'В этом пространстве уже два участника.' }, 409);
      }

      const { data: alreadyInOther } = await supabase
        .from('couple_members')
        .select('couple_id')
        .eq('user_id', user.id)
        .maybeSingle();

      if (alreadyInOther) {
        return jsonResponse({ error: 'Вы уже состоите в другом пространстве пары.' }, 409);
      }

      const { error: joinErr } = await supabase.from('couple_members').insert({
        couple_id: couple.id,
        user_id: user.id,
        role: 'member',
      });

      if (joinErr) {
        return jsonResponse({ error: 'Не удалось присоединиться к пространству.' }, 500);
      }

      const { data: joinerProfile } = await supabase
        .from('profiles')
        .select('name')
        .eq('id', user.id)
        .single();

      const partnerRow = members?.[0] as { user_id: string; profiles?: { name?: string } } | undefined;
      if (partnerRow?.profiles?.name && joinerProfile?.name) {
        await supabase
          .from('couples')
          .update({
            name: `${partnerRow.profiles.name} и ${joinerProfile.name}`,
            invite_code: null,
          })
          .eq('id', couple.id);
      }

      if (partnerRow?.user_id) {
        await supabase.from('notifications').insert({
          user_id: partnerRow.user_id,
          title: 'Партнёр принял(а) приглашение',
          body: `${joinerProfile?.name || 'Ваш партнёр'} присоединился(ась) к вашему пространству.`,
          kind: 'invite',
          link: '/app/couple',
        });
      }

      return jsonResponse({ ok: true, coupleId: couple.id });
    }

    if (action === 'delete_account') {
      // Remove private storage files owned by user
      const { data: myMedia } = await supabase
        .from('postcard_media')
        .select('storage_path')
        .eq('owner_id', user.id);

      if (myMedia && myMedia.length > 0) {
        await supabase.storage
          .from('postcard-media')
          .remove(myMedia.map((m) => m.storage_path));
      }

      const { data: myMemories } = await supabase
        .from('memories')
        .select('storage_path')
        .eq('owner_id', user.id);

      if (myMemories && myMemories.length > 0) {
        await supabase.storage
          .from('private-memories')
          .remove(myMemories.map((m) => m.storage_path));
      }

      const { error: delErr } = await supabase.auth.admin.deleteUser(user.id);
      if (delErr) {
        return jsonResponse({ error: 'Не удалось удалить аккаунт.' }, 500);
      }
      return jsonResponse({ ok: true });
    }

    return jsonResponse({ error: 'Неизвестное действие.' }, 400);
  } catch (err) {
    console.error('couple-invites error:', err);
    return jsonResponse({ error: 'Внутренняя ошибка сервера.' }, 500);
  }
});
