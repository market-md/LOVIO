import {
  DEFAULT_TEMPLATES,
  DEMO_DATES,
  DEMO_GAMES,
  DEMO_MEMORIES,
  DEMO_PUBLIC_SURPRISES,
} from '../data/seed';
import { isSupabaseConfigured, supabase } from './supabase';
import type {
  AdminOverviewData,
  AppNotification,
  CoupleGameSession,
  CoupleSpace,
  ImportantDate,
  MemoryItem,
  PublicSurpriseResponse,
  Surprise,
  SurpriseCreateResult,
  TemplateConfig,
  UserProfile,
} from '../types/lovio';

const ALLOWED_IMAGE_TYPES = new Set(['image/jpeg', 'image/png', 'image/webp']);
const MAX_FILE_BYTES = 5 * 1024 * 1024;

// Purely in-memory ephemeral demo store (NEVER pretends to persist to cloud or localStorage)
const demoMemory = {
  surprises: structuredClone(DEMO_PUBLIC_SURPRISES) as Array<Surprise & { manageToken?: string }>,
  memories: structuredClone(DEMO_MEMORIES) as MemoryItem[],
  dates: structuredClone(DEMO_DATES) as ImportantDate[],
  games: structuredClone(DEMO_GAMES) as CoupleGameSession[],
  templates: structuredClone(DEFAULT_TEMPLATES) as TemplateConfig[],
  notifications: [
    {
      id: 'notif-demo-1',
      userId: 'demo-alina',
      title: 'Новое воспоминание в ленте пары',
      body: 'Марк добавил(а) заметку к фотографии «Лавандовый закат у воды».',
      kind: 'memory',
      link: '/app/memories',
      read: false,
      createdAt: '2026-12-10T18:20:00.000Z',
    },
    {
      id: 'notif-demo-2',
      userId: 'demo-alina',
      title: 'Письмо в будущее запечатано',
      body: 'Письмо «Письмо в нашу следующую годовщину» откроется 14 февраля 2027.',
      kind: 'letter_unlocked',
      link: '/card/demo-future-letter',
      read: false,
      createdAt: '2026-12-01T09:05:00.000Z',
    },
  ] as AppNotification[],
  couple: {
    id: 'demo-couple-1',
    name: 'Алина и Марк',
    startedAt: '2024-11-28',
    memberIds: ['demo-alina', 'demo-mark'],
    members: [
      { id: 'demo-alina', name: 'Алина' },
      { id: 'demo-mark', name: 'Марк' },
    ],
    inviteCode: 'ALINA-MARK',
    privacySharedOnly: true,
    createdAt: '2026-01-15T10:10:00.000Z',
  } as CoupleSpace,
};

function requireBackendOrDemo(isDemoMode: boolean): 'supabase' | 'demo' {
  if (isSupabaseConfigured && supabase) return 'supabase';
  if (isDemoMode) return 'demo';
  throw new Error(
    'Supabase не подключён. Добавьте VITE_SUPABASE_URL и VITE_SUPABASE_ANON_KEY в .env или включите ознакомительный Demo Mode.'
  );
}

function randomWebToken(bytesLen = 16): string {
  const bytes = new Uint8Array(bytesLen);
  crypto.getRandomValues(bytes);
  let bin = '';
  for (const b of bytes) bin += String.fromCharCode(b);
  return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

export async function fileToBoundedDataUrl(file: File): Promise<string> {
  if (!ALLOWED_IMAGE_TYPES.has(file.type)) {
    throw new Error('Допустимы только изображения JPG, PNG или WEBP.');
  }
  if (file.size > MAX_FILE_BYTES) {
    throw new Error('Размер файла не должен превышать 5 МБ.');
  }

  return await new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Не удалось прочитать файл.'));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error('Повреждённое изображение.'));
      img.onload = () => {
        const maxDim = 1400;
        let { width, height } = img;
        if (width > maxDim || height > maxDim) {
          const ratio = Math.min(maxDim / width, maxDim / height);
          width = Math.round(width * ratio);
          height = Math.round(height * ratio);
        }
        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          reject(new Error('Не удалось обработать изображение.'));
          return;
        }
        ctx.drawImage(img, 0, 0, width, height);
        resolve(canvas.toDataURL('image/jpeg', 0.85));
      };
      img.src = String(reader.result);
    };
    reader.readAsDataURL(file);
  });
}

async function dataUrlToBlob(dataUrl: string): Promise<{ blob: Blob; mimeType: 'image/jpeg' | 'image/png' | 'image/webp'; ext: string }> {
  const res = await fetch(dataUrl);
  const blob = await res.blob();
  const mime = (blob.type === 'image/png' || blob.type === 'image/webp' ? blob.type : 'image/jpeg') as
    | 'image/jpeg'
    | 'image/png'
    | 'image/webp';
  const ext = mime === 'image/png' ? 'png' : mime === 'image/webp' ? 'webp' : 'jpg';
  return { blob, mimeType: mime, ext };
}

async function invokeEdge<T>(fnName: string, body: Record<string, unknown>): Promise<T> {
  if (!supabase) {
    throw new Error('Supabase не настроен.');
  }
  const { data, error } = await supabase.functions.invoke(fnName, { body });
  if (error) {
    let msg = error.message || 'Ошибка вызова функции Supabase.';
    try {
      const ctx = (error as unknown as { context?: Response }).context;
      if (ctx) {
        const parsed = await ctx.json();
        if (parsed?.error) msg = parsed.error;
      }
    } catch {
      // ignore json parse fallback
    }
    throw new Error(msg);
  }
  if (data?.error) {
    throw new Error(String(data.error));
  }
  return data as T;
}

// ---- Templates ----

export async function fetchTemplates(isDemoMode: boolean): Promise<TemplateConfig[]> {
  if (!isSupabaseConfigured || !supabase) {
    return isDemoMode ? demoMemory.templates.filter((t) => t.enabled) : DEFAULT_TEMPLATES;
  }
  const { data, error } = await supabase
    .from('templates')
    .select('*')
    .eq('enabled', true)
    .order('sort_order', { ascending: true });

  if (error || !data) return DEFAULT_TEMPLATES;
  return data.map((row) => ({
    id: row.id,
    nameRu: row.name_ru,
    nameRo: row.name_ro,
    nameEn: row.name_en,
    subtitleRu: row.subtitle_ru,
    defaultTitleRu: row.default_title_ru,
    defaultMessageRu: row.default_message_ru,
    tier: row.tier,
    enabled: row.enabled,
    accentHex: row.accent_hex,
  }));
}

// ---- Surprises / Postcards ----

export interface CreateSurprisePayload {
  type: Surprise['type'];
  category: Surprise['category'];
  title: string;
  recipientName: string;
  senderName: string;
  message: string;
  theme: Surprise['theme'];
  animation: Surprise['animation'];
  music: Surprise['music'];
  photos: string[];
  unlockAt?: string;
  reasons?: string[];
  secretNotes?: Array<{ id?: string; label: string; message: string }>;
  giftKind?: Surprise['giftKind'];
  giftMeta?: string;
  blocks?: Surprise['blocks'];
  honeypot?: string;
}

export async function createSurprise(
  payload: CreateSurprisePayload,
  user: UserProfile | null,
  isDemoMode: boolean
): Promise<SurpriseCreateResult> {
  const mode = requireBackendOrDemo(isDemoMode);

  if (mode === 'demo') {
    const now = new Date().toISOString();
    const publicToken = `demo-${randomWebToken(8)}`;
    const manageToken = user ? undefined : `mng-${randomWebToken(12)}`;
    const created: Surprise & { manageToken?: string } = {
      id: `demo_${Date.now()}`,
      publicToken,
      manageToken,
      ownerId: user?.id,
      coupleId: user?.coupleId,
      isGuest: !user,
      isPublished: true,
      type: payload.type,
      category: payload.category,
      title: payload.title,
      recipientName: payload.recipientName,
      senderName: payload.senderName,
      message: payload.message,
      theme: payload.theme,
      animation: payload.animation,
      music: payload.music,
      photos: payload.photos.slice(0, user?.plan === 'premium' ? 10 : 2),
      unlockAt: payload.unlockAt,
      reasons: payload.reasons,
      secretNotes: payload.secretNotes?.map((n, i) => ({
        id: n.id || `sn_${i + 1}`,
        label: n.label,
        message: n.message,
        opened: false,
      })),
      giftKind: payload.giftKind,
      giftMeta: payload.giftMeta,
      blocks: payload.blocks,
      viewsCount: 0,
      createdAt: now,
      updatedAt: now,
    };
    demoMemory.surprises.unshift(created);
    return {
      surprise: created,
      publicUrl: `/card/${publicToken}`,
      manageToken,
      manageUrl: manageToken ? `/manage/${manageToken}` : undefined,
    };
  }

  // Guest creation -> secure Supabase Edge Function
  if (!user) {
    const res = await invokeEdge<{
      publicToken: string;
      publicUrl: string;
      manageToken: string;
      manageUrl: string;
      expiresAt: string;
      photos: string[];
    }>('guest-surprises', {
      action: 'create',
      ...payload,
    });

    const now = new Date().toISOString();
    return {
      surprise: {
        id: 'guest',
        publicToken: res.publicToken,
        isGuest: true,
        isPublished: true,
        type: payload.type,
        category: payload.category,
        title: payload.title,
        recipientName: payload.recipientName,
        senderName: payload.senderName,
        message: payload.message,
        theme: payload.theme,
        animation: payload.animation,
        music: payload.music,
        photos: res.photos || [],
        unlockAt: payload.unlockAt,
        reasons: payload.reasons,
        secretNotes: payload.secretNotes?.map((n, i) => ({
          id: `sn_${i + 1}`,
          label: n.label,
          message: n.message,
          opened: false,
        })),
        giftKind: payload.giftKind,
        giftMeta: payload.giftMeta,
        blocks: payload.blocks,
        viewsCount: 0,
        expiresAt: res.expiresAt,
        createdAt: now,
        updatedAt: now,
      },
      publicUrl: `/card/${res.publicToken}`,
      manageToken: res.manageToken,
      manageUrl: `/manage/${res.manageToken}`,
    };
  }

  // Authenticated user creation via RLS
  const publicToken = randomWebToken(14);
  const { data: row, error } = await supabase!
    .from('postcards')
    .insert({
      public_token: publicToken,
      owner_id: user.id,
      couple_id: user.coupleId || null,
      is_guest: false,
      is_published: true,
      type: payload.type,
      category: payload.category,
      title: payload.title,
      recipient_name: payload.recipientName,
      sender_name: payload.senderName,
      message: payload.message,
      theme: payload.theme,
      animation: payload.animation,
      music: payload.music,
      unlock_at: payload.unlockAt || null,
      reasons: payload.reasons || null,
      gift_kind: payload.giftKind || null,
      gift_meta: payload.giftMeta || null,
      blocks: payload.blocks || null,
    })
    .select('*')
    .single();

  if (error || !row) {
    throw new Error(error?.message || 'Не удалось сохранить сюрприз в Supabase.');
  }

  if (payload.type === 'secret_box' && payload.secretNotes && payload.secretNotes.length > 0) {
    const { data: box } = await supabase!
      .from('surprise_boxes')
      .insert({
        postcard_id: row.id,
        owner_id: user.id,
        couple_id: user.coupleId || null,
        title: payload.title,
        description: payload.message,
      })
      .select('id')
      .single();

    if (box) {
      await supabase!.from('surprise_messages').insert(
        payload.secretNotes.map((n, idx) => ({
          box_id: box.id,
          label: n.label,
          message: n.message,
          sort_order: idx,
        }))
      );
    }
  }

  // Upload photos to private bucket `postcard-media`
  const maxPhotos = user.plan === 'premium' ? 10 : 2;
  const uploadedUrls: string[] = [];
  for (let i = 0; i < Math.min(payload.photos.length, maxPhotos); i++) {
    const raw = payload.photos[i];
    if (!raw.startsWith('data:image/')) continue;
    const { blob, mimeType, ext } = await dataUrlToBlob(raw);
    const storagePath = `${user.id}/${row.id}/${Date.now()}_${i}.${ext}`;
    const { error: upErr } = await supabase!.storage
      .from('postcard-media')
      .upload(storagePath, blob, { contentType: mimeType, upsert: false });

    if (!upErr) {
      await supabase!.from('postcard_media').insert({
        postcard_id: row.id,
        owner_id: user.id,
        storage_path: storagePath,
        mime_type: mimeType,
        size_bytes: blob.size,
        sort_order: i,
      });
      const { data: signed } = await supabase!.storage
        .from('postcard-media')
        .createSignedUrl(storagePath, 3600);
      if (signed?.signedUrl) uploadedUrls.push(signed.signedUrl);
    }
  }

  return {
    surprise: mapPostcardRow(row, uploadedUrls),
    publicUrl: `/card/${row.public_token}`,
  };
}

function mapPostcardRow(
  row: Record<string, unknown>,
  photos: string[],
  secretNotes?: Surprise['secretNotes']
): Surprise {
  return {
    id: String(row.id),
    publicToken: String(row.public_token),
    ownerId: row.owner_id ? String(row.owner_id) : undefined,
    coupleId: row.couple_id ? String(row.couple_id) : undefined,
    isGuest: Boolean(row.is_guest),
    isPublished: row.is_published !== false,
    type: row.type as Surprise['type'],
    category: row.category as Surprise['category'],
    title: String(row.title),
    recipientName: String(row.recipient_name),
    senderName: String(row.sender_name),
    message: String(row.message || ''),
    theme: row.theme as Surprise['theme'],
    animation: row.animation as Surprise['animation'],
    music: row.music as Surprise['music'],
    photos,
    unlockAt: row.unlock_at ? String(row.unlock_at) : undefined,
    reasons: Array.isArray(row.reasons) ? (row.reasons as string[]) : undefined,
    secretNotes,
    giftKind: row.gift_kind ? (row.gift_kind as Surprise['giftKind']) : undefined,
    giftMeta: row.gift_meta ? String(row.gift_meta) : undefined,
    blocks: Array.isArray(row.blocks) ? (row.blocks as Surprise['blocks']) : undefined,
    viewsCount: Number(row.views_count || 0),
    openedAt: row.opened_at ? String(row.opened_at) : undefined,
    blocked: Boolean(row.is_blocked),
    expiresAt: row.expires_at ? String(row.expires_at) : undefined,
    createdAt: String(row.created_at),
    updatedAt: String(row.updated_at),
  };
}

export async function fetchPublicSurprise(
  publicToken: string,
  userId: string | undefined,
  isDemoMode: boolean
): Promise<PublicSurpriseResponse> {
  if (!isSupabaseConfigured || !supabase) {
    const found = demoMemory.surprises.find((s) => s.publicToken === publicToken);
    if (!found) {
      throw new Error(
        isDemoMode
          ? 'Сюрприз по этой ссылке не найден в текущей демо-сессии.'
          : 'Supabase не подключён. Включите Demo Mode или настройте .env для просмотра сохранённых открыток.'
      );
    }
    found.viewsCount += 1;
    const now = new Date();
    const isOwner = Boolean(userId && found.ownerId === userId);
    const locked =
      found.type === 'future_letter' &&
      Boolean(found.unlockAt) &&
      now.getTime() < new Date(found.unlockAt!).getTime() &&
      !isOwner;

    if (locked) {
      const { message: _m, photos: _p, reasons: _r, secretNotes: _sn, blocks: _b, ...meta } = found;
      return {
        locked: true,
        serverNow: now.toISOString(),
        unlockAt: found.unlockAt,
        surprise: meta,
      };
    }

    return {
      locked: false,
      serverNow: now.toISOString(),
      unlockAt: found.unlockAt,
      surprise: found,
    };
  }

  return await invokeEdge<PublicSurpriseResponse>('public-surprise', {
    action: 'view',
    publicToken,
  });
}

export async function openSecretNote(
  publicToken: string,
  noteId: string,
  isDemoMode: boolean
): Promise<void> {
  if (!isSupabaseConfigured || !supabase) {
    if (!isDemoMode) return;
    const found = demoMemory.surprises.find((s) => s.publicToken === publicToken);
    const note = found?.secretNotes?.find((n) => n.id === noteId);
    if (note) note.opened = true;
    return;
  }
  await invokeEdge('public-surprise', {
    action: 'open_secret_note',
    publicToken,
    noteId,
  });
}

export async function submitModerationReport(
  publicToken: string,
  reason: string,
  isDemoMode: boolean
): Promise<void> {
  const mode = requireBackendOrDemo(isDemoMode);
  if (mode === 'demo') return;
  await invokeEdge('public-surprise', {
    action: 'report',
    publicToken,
    reason,
  });
}

// ---- Guest Manage Token Operations ----

export async function fetchGuestManage(
  manageToken: string,
  isDemoMode: boolean
): Promise<Surprise> {
  const mode = requireBackendOrDemo(isDemoMode);
  if (mode === 'demo') {
    const found = demoMemory.surprises.find((s) => s.manageToken === manageToken);
    if (!found) throw new Error('Ссылка управления недействительна.');
    return found;
  }

  const res = await invokeEdge<{ postcard: Record<string, unknown>; photos: string[] }>(
    'guest-surprises',
    { action: 'get_manage', manageToken }
  );
  return mapPostcardRow(res.postcard, res.photos || []);
}

export async function updateGuestManage(
  manageToken: string,
  patch: Partial<CreateSurprisePayload>,
  isDemoMode: boolean
): Promise<Surprise> {
  const mode = requireBackendOrDemo(isDemoMode);
  if (mode === 'demo') {
    const found = demoMemory.surprises.find((s) => s.manageToken === manageToken);
    if (!found) throw new Error('Ссылка управления недействительна.');
    Object.assign(found, patch, { updatedAt: new Date().toISOString() });
    return found;
  }

  const res = await invokeEdge<{ postcard: Record<string, unknown> }>('guest-surprises', {
    action: 'update_manage',
    manageToken,
    ...patch,
  });
  return mapPostcardRow(res.postcard, []);
}

export async function deleteGuestManage(manageToken: string, isDemoMode: boolean): Promise<void> {
  const mode = requireBackendOrDemo(isDemoMode);
  if (mode === 'demo') {
    const idx = demoMemory.surprises.findIndex((s) => s.manageToken === manageToken);
    if (idx === -1) throw new Error('Ссылка управления недействительна.');
    demoMemory.surprises.splice(idx, 1);
    return;
  }
  await invokeEdge('guest-surprises', { action: 'delete_manage', manageToken });
}

// ---- Authenticated Creations ----

export async function fetchMySurprises(userId: string, isDemoMode: boolean): Promise<Surprise[]> {
  const mode = requireBackendOrDemo(isDemoMode);
  if (mode === 'demo') {
    return demoMemory.surprises.filter((s) => s.ownerId === userId);
  }

  const { data: rows, error } = await supabase!
    .from('postcards')
    .select('*, postcard_media(storage_path, sort_order)')
    .eq('owner_id', userId)
    .order('created_at', { ascending: false });

  if (error || !rows) throw new Error('Не удалось загрузить ваши творения.');

  const result: Surprise[] = [];
  for (const row of rows) {
    const media = Array.isArray(row.postcard_media) ? row.postcard_media : [];
    const sorted = [...media].sort((a, b) => (a.sort_order ?? 0) - (b.sort_order ?? 0));
    const photos: string[] = [];
    for (const m of sorted) {
      const { data: signed } = await supabase!.storage
        .from('postcard-media')
        .createSignedUrl(m.storage_path, 3600);
      if (signed?.signedUrl) photos.push(signed.signedUrl);
    }
    result.push(mapPostcardRow(row, photos));
  }
  return result;
}

export async function updateMySurprise(
  id: string,
  patch: Partial<CreateSurprisePayload> & { isPublished?: boolean },
  isDemoMode: boolean
): Promise<Surprise> {
  const mode = requireBackendOrDemo(isDemoMode);
  if (mode === 'demo') {
    const found = demoMemory.surprises.find((s) => s.id === id);
    if (!found) throw new Error('Творение не найдено.');
    Object.assign(found, patch, { updatedAt: new Date().toISOString() });
    return found;
  }

  const updateData: Record<string, unknown> = {};
  if (typeof patch.title === 'string') updateData.title = patch.title;
  if (typeof patch.recipientName === 'string') updateData.recipient_name = patch.recipientName;
  if (typeof patch.senderName === 'string') updateData.sender_name = patch.senderName;
  if (typeof patch.message === 'string') updateData.message = patch.message;
  if (typeof patch.isPublished === 'boolean') updateData.is_published = patch.isPublished;

  const { data: row, error } = await supabase!
    .from('postcards')
    .update(updateData)
    .eq('id', id)
    .select('*')
    .single();

  if (error || !row) throw new Error('Не удалось обновить творение.');
  return mapPostcardRow(row, []);
}

export async function deleteMySurprise(id: string, isDemoMode: boolean): Promise<void> {
  const mode = requireBackendOrDemo(isDemoMode);
  if (mode === 'demo') {
    demoMemory.surprises = demoMemory.surprises.filter((s) => s.id !== id);
    return;
  }

  const { data: mediaList } = await supabase!
    .from('postcard_media')
    .select('storage_path')
    .eq('postcard_id', id);

  if (mediaList && mediaList.length > 0) {
    await supabase!.storage
      .from('postcard-media')
      .remove(mediaList.map((m) => m.storage_path));
  }
  const { error } = await supabase!.from('postcards').delete().eq('id', id);
  if (error) throw new Error('Не удалось удалить творение.');
}

// ---- Private Couple Memories (Signed URLs) ----

export async function fetchMemories(user: UserProfile, isDemoMode: boolean): Promise<MemoryItem[]> {
  const mode = requireBackendOrDemo(isDemoMode);
  if (mode === 'demo') {
    return demoMemory.memories;
  }

  const { data: rows, error } = await supabase!
    .from('memories')
    .select('*')
    .order('memory_date', { ascending: false });

  if (error || !rows) throw new Error('Не удалось загрузить альбом воспоминаний.');

  const result: MemoryItem[] = [];
  for (const row of rows) {
    const { data: signed } = await supabase!.storage
      .from('private-memories')
      .createSignedUrl(row.storage_path, 3600);
    result.push({
      id: row.id,
      ownerId: row.owner_id,
      coupleId: row.couple_id || undefined,
      title: row.title,
      caption: row.caption,
      date: row.memory_date,
      location: row.location || undefined,
      photoUrl: signed?.signedUrl || '',
      storagePath: row.storage_path,
      tag: row.tag,
      createdAt: row.created_at,
    });
  }
  return result;
}

export async function createMemory(
  payload: {
    title: string;
    caption: string;
    date: string;
    location?: string;
    tag: string;
    photoDataUrl: string;
  },
  user: UserProfile,
  isDemoMode: boolean
): Promise<MemoryItem> {
  const mode = requireBackendOrDemo(isDemoMode);
  if (mode === 'demo') {
    const created: MemoryItem = {
      id: `mem_${Date.now()}`,
      ownerId: user.id,
      coupleId: user.coupleId,
      title: payload.title,
      caption: payload.caption,
      date: payload.date,
      location: payload.location,
      photoUrl: payload.photoDataUrl,
      tag: payload.tag,
      createdAt: new Date().toISOString(),
    };
    demoMemory.memories.unshift(created);
    return created;
  }

  const { blob, mimeType, ext } = await dataUrlToBlob(payload.photoDataUrl);
  const scopeFolder = user.coupleId || user.id;
  const storagePath = `${scopeFolder}/${Date.now()}_${randomWebToken(6)}.${ext}`;

  const { error: upErr } = await supabase!.storage
    .from('private-memories')
    .upload(storagePath, blob, { contentType: mimeType, upsert: false });

  if (upErr) throw new Error('Не удалось загрузить фото в приватное хранилище.');

  const { data: row, error: insErr } = await supabase!
    .from('memories')
    .insert({
      owner_id: user.id,
      couple_id: user.coupleId || null,
      title: payload.title,
      caption: payload.caption,
      memory_date: payload.date,
      location: payload.location || null,
      tag: payload.tag,
      storage_path: storagePath,
      mime_type: mimeType,
      size_bytes: blob.size,
    })
    .select('*')
    .single();

  if (insErr || !row) throw new Error('Не удалось сохранить воспоминание.');

  const { data: signed } = await supabase!.storage
    .from('private-memories')
    .createSignedUrl(storagePath, 3600);

  return {
    id: row.id,
    ownerId: row.owner_id,
    coupleId: row.couple_id || undefined,
    title: row.title,
    caption: row.caption,
    date: row.memory_date,
    location: row.location || undefined,
    photoUrl: signed?.signedUrl || '',
    storagePath,
    tag: row.tag,
    createdAt: row.created_at,
  };
}

export async function deleteMemory(
  id: string,
  storagePath: string | undefined,
  isDemoMode: boolean
): Promise<void> {
  const mode = requireBackendOrDemo(isDemoMode);
  if (mode === 'demo') {
    demoMemory.memories = demoMemory.memories.filter((m) => m.id !== id);
    return;
  }
  if (storagePath) {
    await supabase!.storage.from('private-memories').remove([storagePath]);
  }
  const { error } = await supabase!.from('memories').delete().eq('id', id);
  if (error) throw new Error('Не удалось удалить воспоминание.');
}

// ---- Couple Dates ----

export async function fetchDates(isDemoMode: boolean): Promise<ImportantDate[]> {
  const mode = requireBackendOrDemo(isDemoMode);
  if (mode === 'demo') return demoMemory.dates;

  const { data, error } = await supabase!
    .from('couple_dates')
    .select('*')
    .order('event_date', { ascending: true });

  if (error || !data) throw new Error('Не удалось загрузить даты.');
  return data.map((row) => ({
    id: row.id,
    ownerId: row.owner_id,
    coupleId: row.couple_id || undefined,
    title: row.title,
    date: row.event_date,
    kind: row.kind,
    remindDaysBefore: row.remind_days_before,
    createdAt: row.created_at,
  }));
}

export async function createDateItem(
  payload: { title: string; date: string; kind: ImportantDate['kind']; remindDaysBefore: number },
  user: UserProfile,
  isDemoMode: boolean
): Promise<ImportantDate> {
  const mode = requireBackendOrDemo(isDemoMode);
  if (mode === 'demo') {
    const item: ImportantDate = {
      id: `dt_${Date.now()}`,
      ownerId: user.id,
      coupleId: user.coupleId,
      title: payload.title,
      date: payload.date,
      kind: payload.kind,
      remindDaysBefore: payload.remindDaysBefore,
      createdAt: new Date().toISOString(),
    };
    demoMemory.dates.push(item);
    return item;
  }

  const { data: row, error } = await supabase!
    .from('couple_dates')
    .insert({
      owner_id: user.id,
      couple_id: user.coupleId || null,
      title: payload.title,
      event_date: payload.date,
      kind: payload.kind,
      remind_days_before: payload.remindDaysBefore,
    })
    .select('*')
    .single();

  if (error || !row) throw new Error('Не удалось сохранить дату.');
  return {
    id: row.id,
    ownerId: row.owner_id,
    coupleId: row.couple_id || undefined,
    title: row.title,
    date: row.event_date,
    kind: row.kind,
    remindDaysBefore: row.remind_days_before,
    createdAt: row.created_at,
  };
}

export async function deleteDateItem(id: string, isDemoMode: boolean): Promise<void> {
  const mode = requireBackendOrDemo(isDemoMode);
  if (mode === 'demo') {
    demoMemory.dates = demoMemory.dates.filter((d) => d.id !== id);
    return;
  }
  const { error } = await supabase!.from('couple_dates').delete().eq('id', id);
  if (error) throw new Error('Не удалось удалить дату.');
}

// ---- Couple Space & Partner Invites ----

export async function createCoupleInvite(
  payload: { name?: string; startedAt?: string },
  isDemoMode: boolean
): Promise<{ inviteCode: string; inviteUrl: string }> {
  const mode = requireBackendOrDemo(isDemoMode);
  if (mode === 'demo') {
    const code = demoMemory.couple.inviteCode || 'ALINA-MARK';
    demoMemory.couple.inviteCode = code;
    return { inviteCode: code, inviteUrl: `/invite/${code}` };
  }
  return await invokeEdge<{ inviteCode: string; inviteUrl: string }>('couple-invites', {
    action: 'create_invite',
    ...payload,
  });
}

export async function previewCoupleInvite(
  code: string,
  isDemoMode: boolean
): Promise<{ name: string; inviterName: string; spotsLeft: number }> {
  const mode = requireBackendOrDemo(isDemoMode);
  if (mode === 'demo') {
    if (code.toUpperCase() !== (demoMemory.couple.inviteCode || '').toUpperCase()) {
      throw new Error('Приглашение не найдено.');
    }
    return {
      name: demoMemory.couple.name,
      inviterName: demoMemory.couple.members[0]?.name || 'Алина',
      spotsLeft: Math.max(0, 2 - demoMemory.couple.memberIds.length),
    };
  }
  const res = await invokeEdge<{
    couplePreview: { name: string; inviterName: string; spotsLeft: number };
  }>('couple-invites', { action: 'preview', code });
  return res.couplePreview;
}

export async function joinCoupleInvite(code: string, isDemoMode: boolean): Promise<void> {
  const mode = requireBackendOrDemo(isDemoMode);
  if (mode === 'demo') return;
  await invokeEdge('couple-invites', { action: 'join', code });
}

export async function updateCoupleSpace(
  coupleId: string,
  patch: { name?: string; startedAt?: string; privacySharedOnly?: boolean },
  isDemoMode: boolean
): Promise<void> {
  const mode = requireBackendOrDemo(isDemoMode);
  if (mode === 'demo') {
    Object.assign(demoMemory.couple, patch);
    return;
  }
  const updateData: Record<string, unknown> = {};
  if (typeof patch.name === 'string') updateData.name = patch.name;
  if (typeof patch.startedAt === 'string') updateData.started_at = patch.startedAt;
  if (typeof patch.privacySharedOnly === 'boolean') {
    updateData.privacy_shared_only = patch.privacySharedOnly;
  }
  const { error } = await supabase!.from('couples').update(updateData).eq('id', coupleId);
  if (error) throw new Error('Не удалось обновить пространство пары.');
}

// ---- Couple Games ----

export async function fetchMyGames(isDemoMode: boolean): Promise<CoupleGameSession[]> {
  if (!isSupabaseConfigured || !supabase) {
    return isDemoMode ? demoMemory.games : DEMO_GAMES;
  }
  const { data } = await supabase
    .from('game_sessions')
    .select('*')
    .order('created_at', { ascending: false });

  return (data || []).map((row) => ({
    id: row.id,
    code: row.code,
    mode: row.game_id,
    title: row.title,
    creatorId: row.creator_id || undefined,
    creatorName: row.creator_name,
    partnerName: row.partner_name || undefined,
    questions: row.questions || [],
    status: row.status,
    score: row.score ?? undefined,
    createdAt: row.created_at,
  }));
}

export async function createGameSession(
  payload: {
    mode: CoupleGameSession['mode'];
    title: string;
    creatorName: string;
    questions: Array<{ prompt: string; options?: string[]; authorAnswer?: string }>;
  },
  isDemoMode: boolean
): Promise<{ game: CoupleGameSession; inviteUrl: string }> {
  const mode = requireBackendOrDemo(isDemoMode);
  if (mode === 'demo') {
    const code = `LV-${randomWebToken(3).toUpperCase().replace(/[^A-Z0-9]/g, '7').slice(0, 5)}`;
    const session: CoupleGameSession = {
      id: `gm_${Date.now()}`,
      code,
      mode: payload.mode,
      title: payload.title,
      creatorName: payload.creatorName,
      questions: payload.questions.map((q, idx) => ({ id: `q_${idx + 1}`, ...q })),
      status: 'waiting',
      createdAt: new Date().toISOString(),
    };
    demoMemory.games.unshift(session);
    return { game: session, inviteUrl: `/game/${code}` };
  }

  const res = await invokeEdge<{ game: Record<string, unknown>; inviteUrl: string }>(
    'guest-surprises',
    {
      action: 'create_game',
      ...payload,
    }
  );
  const g = res.game;
  return {
    game: {
      id: String(g.id),
      code: String(g.code),
      mode: g.game_id as CoupleGameSession['mode'],
      title: String(g.title),
      creatorName: String(g.creator_name),
      questions: (g.questions as CoupleGameSession['questions']) || [],
      status: g.status as CoupleGameSession['status'],
      createdAt: String(g.created_at),
    },
    inviteUrl: `/game/${String(g.code)}`,
  };
}

export async function fetchGameByCode(
  code: string,
  isDemoMode: boolean
): Promise<CoupleGameSession> {
  if (!isSupabaseConfigured || !supabase) {
    const found = demoMemory.games.find((g) => g.code.toUpperCase() === code.toUpperCase());
    if (!found) {
      throw new Error(
        isDemoMode
          ? 'Игра по этому коду не найдена.'
          : 'Supabase не подключён. Включите Demo Mode для игры.'
      );
    }
    return found;
  }

  const res = await invokeEdge<{ game: Record<string, unknown> }>('guest-surprises', {
    action: 'get_game',
    code,
  });
  const g = res.game;
  return {
    id: String(g.code),
    code: String(g.code),
    mode: g.game_id as CoupleGameSession['mode'],
    title: String(g.title),
    creatorName: String(g.creator_name),
    partnerName: g.partner_name ? String(g.partner_name) : undefined,
    questions: (g.questions as CoupleGameSession['questions']) || [],
    status: g.status as CoupleGameSession['status'],
    score: typeof g.score === 'number' ? g.score : undefined,
    createdAt: String(g.created_at),
  };
}

export async function submitGameAnswers(
  code: string,
  partnerName: string,
  answers: Record<string, string>,
  isDemoMode: boolean
): Promise<CoupleGameSession> {
  const mode = requireBackendOrDemo(isDemoMode);
  if (mode === 'demo') {
    const found = demoMemory.games.find((g) => g.code.toUpperCase() === code.toUpperCase());
    if (!found) throw new Error('Игра не найдена.');
    let matches = 0;
    let total = 0;
    for (const q of found.questions) {
      if (answers[q.id]) q.partnerAnswer = answers[q.id];
      if (q.authorAnswer) {
        total += 1;
        if (q.partnerAnswer?.toLowerCase() === q.authorAnswer.toLowerCase()) matches += 1;
      }
    }
    found.partnerName = partnerName;
    found.status = 'completed';
    found.score = total > 0 ? Math.round((matches / total) * 100) : 100;
    return { ...found };
  }

  const res = await invokeEdge<{ game: Record<string, unknown> }>('guest-surprises', {
    action: 'submit_game',
    code,
    partnerName,
    answers,
  });
  const g = res.game;
  return {
    id: String(g.code),
    code: String(g.code),
    mode: g.game_id as CoupleGameSession['mode'],
    title: String(g.title),
    creatorName: String(g.creator_name),
    partnerName: g.partner_name ? String(g.partner_name) : undefined,
    questions: (g.questions as CoupleGameSession['questions']) || [],
    status: g.status as CoupleGameSession['status'],
    score: typeof g.score === 'number' ? g.score : undefined,
    createdAt: String(g.created_at),
  };
}

// ---- Notifications ----

export async function fetchNotifications(
  userId: string,
  isDemoMode: boolean
): Promise<AppNotification[]> {
  if (!isSupabaseConfigured || !supabase) {
    return isDemoMode ? demoMemory.notifications : [];
  }
  const { data } = await supabase
    .from('notifications')
    .select('*')
    .eq('user_id', userId)
    .order('created_at', { ascending: false })
    .limit(50);

  return (data || []).map((row) => ({
    id: row.id,
    userId: row.user_id,
    title: row.title,
    body: row.body,
    kind: row.kind,
    link: row.link || undefined,
    read: Boolean(row.is_read),
    createdAt: row.created_at,
  }));
}

export async function markNotificationRead(id: string, isDemoMode: boolean): Promise<void> {
  if (!isSupabaseConfigured || !supabase) {
    if (!isDemoMode) return;
    const item = demoMemory.notifications.find((n) => n.id === id);
    if (item) item.read = true;
    return;
  }
  await supabase.from('notifications').update({ is_read: true }).eq('id', id);
}

export async function markAllNotificationsRead(userId: string, isDemoMode: boolean): Promise<void> {
  if (!isSupabaseConfigured || !supabase) {
    if (!isDemoMode) return;
    for (const n of demoMemory.notifications) n.read = true;
    return;
  }
  await supabase.from('notifications').update({ is_read: true }).eq('user_id', userId);
}

// ---- Admin (Strictly Server-Side Verified via Edge Function) ----

export async function fetchAdminOverview(): Promise<AdminOverviewData> {
  const res = await invokeEdge<{
    stats: AdminOverviewData['stats'];
    templates: Array<Record<string, unknown>>;
    reports: Array<Record<string, unknown>>;
    users: Array<Record<string, unknown>>;
    postcards: Array<Record<string, unknown>>;
  }>('admin-actions', { action: 'overview' });

  return {
    stats: res.stats,
    templates: res.templates.map((t) => ({
      id: t.id as TemplateConfig['id'],
      nameRu: String(t.name_ru),
      nameRo: String(t.name_ro),
      nameEn: String(t.name_en),
      subtitleRu: String(t.subtitle_ru),
      defaultTitleRu: String(t.default_title_ru),
      defaultMessageRu: String(t.default_message_ru),
      tier: t.tier as TemplateConfig['tier'],
      enabled: Boolean(t.enabled),
      accentHex: String(t.accent_hex),
    })),
    reports: res.reports.map((r) => ({
      id: String(r.id),
      surpriseId: String(r.postcard_id),
      publicToken: String(r.public_token),
      reason: String(r.reason),
      status: r.status as 'open' | 'resolved' | 'dismissed',
      createdAt: String(r.created_at),
    })),
    users: res.users.map((u) => {
      const subs = u.subscriptions as Array<{ plan?: string }> | { plan?: string } | undefined;
      const plan = Array.isArray(subs) ? subs[0]?.plan : subs?.plan;
      return {
        id: String(u.id),
        email: String(u.email),
        name: String(u.name),
        role: u.role === 'admin' ? 'admin' : 'user',
        plan: plan === 'premium' ? 'premium' : 'free',
        privacyPublicProfile: false,
        privacyAllowPartnerNotify: true,
        consentAcceptedAt: String(u.created_at),
        banned: Boolean(u.is_banned),
        createdAt: String(u.created_at),
      };
    }),
    surprises: res.postcards.map((p) => mapPostcardRow(p, [])),
  };
}

export async function adminUpdateTemplate(
  id: string,
  patch: { enabled?: boolean; tier?: 'free' | 'premium' }
): Promise<void> {
  await invokeEdge('admin-actions', { action: 'update_template', id, ...patch });
}

export async function adminModerateReport(
  id: string,
  status: 'resolved' | 'dismissed',
  blockSurprise: boolean
): Promise<void> {
  await invokeEdge('admin-actions', {
    action: 'moderate_report',
    id,
    status,
    blockSurprise,
  });
}

export async function adminToggleUserBan(userId: string, banned: boolean): Promise<void> {
  await invokeEdge('admin-actions', { action: 'toggle_ban', userId, banned });
}

export async function adminDeletePostcard(postcardId: string): Promise<void> {
  await invokeEdge('admin-actions', { action: 'delete_postcard', postcardId });
}

export function getDemoCouple(): CoupleSpace {
  return demoMemory.couple;
}
