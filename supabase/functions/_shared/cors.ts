import { createClient } from 'https://esm.sh/@supabase/supabase-js@2.49.4';

export const corsHeaders = {
  'Access-Control-Allow-Origin': Deno.env.get('ALLOWED_ORIGIN') || '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'GET, POST, PATCH, DELETE, OPTIONS',
};

export function jsonResponse(data: unknown, status = 200): Response {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      ...corsHeaders,
      'Content-Type': 'application/json; charset=utf-8',
    },
  });
}

export function getServiceClient() {
  const url = Deno.env.get('SUPABASE_URL')!;
  const serviceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
  return createClient(url, serviceKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
}

export async function sha256Hex(input: string): Promise<string> {
  const bytes = new TextEncoder().encode(input);
  const digest = await crypto.subtle.digest('SHA-256', bytes);
  return Array.from(new Uint8Array(digest))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

export function randomToken(byteLength = 16): string {
  const bytes = new Uint8Array(byteLength);
  crypto.getRandomValues(bytes);
  let binary = '';
  for (const b of bytes) binary += String.fromCharCode(b);
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

export function sanitizeText(value: unknown, maxLen: number): string {
  if (typeof value !== 'string') return '';
  return value
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, '')
    .trim()
    .slice(0, maxLen);
}

export async function checkRateLimit(
  supabase: ReturnType<typeof getServiceClient>,
  req: Request,
  action: string,
  maxRequests: number,
  windowMinutes: number
): Promise<boolean> {
  const forwarded = req.headers.get('x-forwarded-for') || req.headers.get('cf-connecting-ip') || 'unknown';
  const ip = forwarded.split(',')[0].trim();
  const ipHash = await sha256Hex(`${action}:${ip}`);
  const cutoff = new Date(Date.now() - windowMinutes * 60_000).toISOString();

  const { count } = await supabase
    .from('guest_rate_limits')
    .select('id', { count: 'exact', head: true })
    .eq('ip_hash', ipHash)
    .eq('action', action)
    .gte('created_at', cutoff);

  if ((count ?? 0) >= maxRequests) {
    return false;
  }

  await supabase.from('guest_rate_limits').insert({ ip_hash: ipHash, action });
  return true;
}

export interface DecodedUploadImage {
  bytes: Uint8Array;
  mimeType: 'image/jpeg' | 'image/png' | 'image/webp';
  ext: 'jpg' | 'png' | 'webp';
}

export function decodeAndValidateBase64Image(dataUrl: unknown): DecodedUploadImage | null {
  if (typeof dataUrl !== 'string') return null;
  const match = dataUrl.match(/^data:(image\/(?:jpeg|png|webp));base64,([A-Za-z0-9+/=]+)$/);
  if (!match) return null;

  const declaredMime = match[1] as 'image/jpeg' | 'image/png' | 'image/webp';
  const b64 = match[2];
  // Max 5 MB decoded (~6.8 MB base64)
  if (b64.length > 7_000_000) return null;

  const bin = atob(b64);
  if (bin.length === 0 || bin.length > 5 * 1024 * 1024) return null;

  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) {
    bytes[i] = bin.charCodeAt(i);
  }

  // Verify magic bytes
  const isJpeg = bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff;
  const isPng =
    bytes[0] === 0x89 && bytes[1] === 0x50 && bytes[2] === 0x4e && bytes[3] === 0x47;
  const isWebp =
    bytes[0] === 0x52 &&
    bytes[1] === 0x49 &&
    bytes[2] === 0x46 &&
    bytes[3] === 0x46 &&
    bytes[8] === 0x57 &&
    bytes[9] === 0x45 &&
    bytes[10] === 0x42 &&
    bytes[11] === 0x50;

  if (declaredMime === 'image/jpeg' && isJpeg) {
    return { bytes, mimeType: 'image/jpeg', ext: 'jpg' };
  }
  if (declaredMime === 'image/png' && isPng) {
    return { bytes, mimeType: 'image/png', ext: 'png' };
  }
  if (declaredMime === 'image/webp' && isWebp) {
    return { bytes, mimeType: 'image/webp', ext: 'webp' };
  }
  return null;
}

export async function getAuthenticatedUser(
  supabase: ReturnType<typeof getServiceClient>,
  req: Request
) {
  const authHeader = req.headers.get('authorization');
  if (!authHeader?.startsWith('Bearer ')) return null;
  const jwt = authHeader.slice(7).trim();
  if (!jwt) return null;
  const { data, error } = await supabase.auth.getUser(jwt);
  if (error || !data?.user) return null;
  return data.user;
}
