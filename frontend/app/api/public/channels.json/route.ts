import { NextResponse } from 'next/server';

export const dynamic = 'force-dynamic';
import { createClient } from '@supabase/supabase-js';

export const revalidate = 60;

export async function GET() {
  const sb = createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    { auth: { persistSession: false } }
  );

  let channels: any[] = [];
  try {
    const { data } = await sb
      .from('channels')
      .select('id, name_bn, name_en, stream_url, type, logo, is_live')
      .eq('is_active', true)
      .order('sort_order', { ascending: true });
    if (data && data.length > 0) channels = data;
  } catch {}

  // Never emit a fake stream URL. An empty channel list is an explicit unavailable state.
  channels = channels.filter((channel) => typeof channel.stream_url === 'string' && /^https:\/\/[^\s]+$/i.test(channel.stream_url) && !channel.stream_url.includes('YOUR-CHANNEL'));
  if (channels.length === 0) {
    return NextResponse.json({ channels: [], total: 0, available: false, reason: 'stream_unavailable' }, { status: 503, headers: { 'Cache-Control': 'public, max-age=30, s-maxage=30' } });
  }

  return NextResponse.json(
    { channels, total: channels.length },
    { headers: { 'Cache-Control': 'public, max-age=60, s-maxage=60, stale-while-revalidate=120' } }
  );
}
