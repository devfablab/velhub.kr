import { getSupabaseAdmin } from '@/lib/clients/supabase';
import {
  canPlayBlogVideo,
  closeUnavailableBlogVideoPosts,
  createBlogVideoPlaybackUrl,
  getBlogVideoByPostId,
} from '@/lib/service/site/blog/blogVideos.server';
import verifySession from '@/lib/session/verifySession';
import { normalizeText } from '@/lib/utils';

type RouteContext = {
  params: Promise<{
    boardName: string;
    contentId: string;
  }>;
};

export async function GET(request: Request, context: RouteContext) {
  try {
    const { boardName, contentId } = await context.params;
    const siteName = normalizeText(new URL(request.url).searchParams.get('siteName')).toLowerCase();
    const normalizedBoardName = normalizeText(boardName).toLowerCase();
    const normalizedContentId = normalizeText(contentId);

    if (!siteName || !normalizedBoardName || !/^\d+$/.test(normalizedContentId)) {
      return Response.json({ error: '요청이 유효하지 않습니다.' }, { status: 400 });
    }

    const supabaseAdmin = getSupabaseAdmin();
    const rhizomeResult = await supabaseAdmin
      .from('rhizomes')
      .select('id, site_type')
      .eq('site_key', siteName)
      .maybeSingle();

    if (rhizomeResult.error || !rhizomeResult.data || rhizomeResult.data.site_type !== 'blog') {
      return Response.json({ error: '영상을 찾을 수 없습니다.' }, { status: 404 });
    }

    const siteId = rhizomeResult.data.id as string;
    const boardResult = await supabaseAdmin
      .from('boards')
      .select('id')
      .eq('site_id', siteId)
      .eq('board_key', normalizedBoardName)
      .eq('board_type', 'blog')
      .maybeSingle();

    if (boardResult.error || !boardResult.data) {
      return Response.json({ error: '영상을 찾을 수 없습니다.' }, { status: 404 });
    }

    const postResult = await supabaseAdmin
      .from('posts')
      .select('id, user_id, series_id, is_closed')
      .eq('site_id', siteId)
      .eq('board_id', boardResult.data.id)
      .eq('slug', normalizedContentId)
      .maybeSingle();

    if (postResult.error || !postResult.data) {
      return Response.json({ error: '영상을 찾을 수 없습니다.' }, { status: 404 });
    }

    const blogVideo = await getBlogVideoByPostId(supabaseAdmin, postResult.data.id as string);

    if (!blogVideo) {
      return Response.json({ error: '영상을 찾을 수 없습니다.' }, { status: 404 });
    }

    const isAvailable = await closeUnavailableBlogVideoPosts(supabaseAdmin, siteId);
    const session = await verifySession({ siteId });
    const canPlay = await canPlayBlogVideo({
      supabaseAdmin,
      siteId,
      post: {
        id: postResult.data.id as string,
        user_id: postResult.data.user_id as string | null,
        series_id: postResult.data.series_id as string | null,
        is_closed: isAvailable ? (postResult.data.is_closed as boolean | null) : true,
      },
      stigmaId: session.stigmaId,
      sessionCase: session.case,
    });

    if (!canPlay) {
      return Response.json({ error: '블로그 구독자만 볼 수 있는 영상입니다.' }, { status: 403 });
    }

    return Response.json(
      { url: await createBlogVideoPlaybackUrl(blogVideo.storage_path) },
      { headers: { 'Cache-Control': 'no-store' } },
    );
  } catch (unknownError) {
    const error = unknownError instanceof Error ? unknownError.message : '영상을 불러오지 못했습니다.';

    return Response.json({ error }, { status: 500 });
  }
}
