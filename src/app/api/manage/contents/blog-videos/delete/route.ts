import { r2Storage } from '@/lib/clients/r2Storage';
import { getSupabaseAdmin } from '@/lib/clients/supabase';
import { BLOG_VIDEO_BUCKET } from '@/lib/service/site/blog/blogVideos';
import { getBlogVideoStoragePrefix } from '@/lib/service/site/blog/blogVideos.server';
import verifySession from '@/lib/session/verifySession';
import { normalizeText } from '@/lib/utils';

export async function POST(request: Request) {
  try {
    const body = (await request.json()) as { siteName?: unknown; path?: unknown };
    const siteName = typeof body.siteName === 'string' ? normalizeText(body.siteName).toLowerCase() : '';
    const path = typeof body.path === 'string' ? normalizeText(body.path) : '';

    if (!siteName || !path) {
      return Response.json({ error: '삭제 요청이 유효하지 않습니다.' }, { status: 400 });
    }

    const supabaseAdmin = getSupabaseAdmin();
    const rhizomeResult = await supabaseAdmin.from('rhizomes').select('id').eq('site_key', siteName).maybeSingle();

    if (rhizomeResult.error || !rhizomeResult.data) {
      return Response.json({ error: '사이트를 찾을 수 없습니다.' }, { status: 404 });
    }

    const siteId = rhizomeResult.data.id as string;
    const session = await verifySession({ siteId });

    if (!session.authUserId || (session.case !== 'admin' && session.case !== 'staff' && session.case !== 'member')) {
      return Response.json({ error: '접근 권한이 없습니다.' }, { status: 403 });
    }

    if (!path.startsWith(getBlogVideoStoragePrefix(siteId, session.authUserId))) {
      return Response.json({ error: '삭제할 수 없는 영상입니다.' }, { status: 400 });
    }

    const savedVideoResult = await supabaseAdmin
      .from('blog_videos')
      .select('id')
      .eq('storage_path', path)
      .maybeSingle();

    if (savedVideoResult.error) {
      return Response.json({ error: '영상 정보를 확인하지 못했습니다.' }, { status: 500 });
    }

    if (savedVideoResult.data) {
      return Response.json({ ok: true });
    }

    const deleteResult = await r2Storage.from(BLOG_VIDEO_BUCKET).remove([path]);

    if (deleteResult.error) {
      return Response.json({ error: '영상을 삭제하지 못했습니다.' }, { status: 500 });
    }

    return Response.json({ ok: true });
  } catch (unknownError) {
    const error = unknownError instanceof Error ? unknownError.message : '영상을 삭제하지 못했습니다.';

    return Response.json({ error }, { status: 500 });
  }
}
