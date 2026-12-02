import { NextResponse } from 'next/server';
import { getR2PublicUrl } from '@/lib/clients/r2Public';
import { r2Storage } from '@/lib/clients/r2Storage';
import { getSupabaseAdmin } from '@/lib/clients/supabase';
import { decrypt } from '@/lib/encryption/decrypt';
import { getPostContentText } from '@/lib/reports/manage';
import { getCreatorFollowCounts } from '@/lib/service/lounge/creatorFollowing';
import { getPostBadgeMap, getPostBadges } from '@/lib/service/site/blog/postBadges.server';
import { getAuthorState } from '@/lib/session/author';
import { getCurrentStigma } from '@/lib/session/utils';
import { normalizeText } from '@/lib/utils';

type CreatorBoardType = 'basic' | 'blog' | 'feed' | 'gallery' | 'youtube';
type PostImage = { path?: string | null };

function isCreatorBoardType(value: string | null): value is CreatorBoardType {
  return value === 'basic' || value === 'blog' || value === 'feed' || value === 'gallery' || value === 'youtube';
}

function getContentExcerpt(value: string) {
  const content = normalizeText(value).replace(/\s+/g, ' ');
  const characters = Array.from(content);

  if (characters.length <= 127) return content;

  return `${characters.slice(0, 126).join('')}…`;
}

function getFirstImageSize(value: unknown): { imageWidth: number | null; imageHeight: number | null } {
  const image =
    Array.isArray(value) && value[0] && typeof value[0] === 'object' ? (value[0] as Record<string, unknown>) : null;
  const width = Number(image?.width);
  const height = Number(image?.height);

  return Number.isFinite(width) && width > 0 && Number.isFinite(height) && height > 0
    ? { imageWidth: width, imageHeight: height }
    : { imageWidth: null, imageHeight: null };
}

function getFirstImageUrl(value: unknown) {
  if (!Array.isArray(value)) return null;

  const path = normalizeText((value[0] as PostImage | undefined)?.path);
  return path ? getR2PublicUrl('post', path) : null;
}

function getAvatarUrl(path: string | null) {
  if (!path) return null;
  if (/^https?:\/\//.test(path)) return path;
  return r2Storage.from('avatar').getPublicUrl(path).data.publicUrl ?? null;
}

function decryptUserName(value: string) {
  const text = normalizeText(value);
  if (!text) return null;
  try {
    const decrypted = decrypt(text);
    return decrypted.startsWith('naver_') ? null : decrypted;
  } catch {
    return null;
  }
}

export async function GET(_: Request, context: { params: Promise<{ handleName: string }> }) {
  const { handleName } = await context.params;
  const normalizedHandleName = handleName.trim().toLowerCase();
  const supabaseAdmin = getSupabaseAdmin();
  const creatorResult = await supabaseAdmin
    .from('creators')
    .select('id, user_id, handle_name, cover_image, introduction')
    .eq('handle_name', normalizedHandleName)
    .maybeSingle();
  if (creatorResult.error) return NextResponse.json({ message: '작가 프로필을 불러오지 못했습니다.' }, { status: 500 });
  if (!creatorResult.data) return NextResponse.json({ message: '작가 프로필을 찾을 수 없습니다.' }, { status: 404 });

  const page = Math.max(1, Number(new URL(_.url).searchParams.get('page') ?? '1') || 1);
  const from = (page - 1) * 50;
  const creator = creatorResult.data;
  const followCountsPromise = getCreatorFollowCounts(creator.id, creator.user_id);
  followCountsPromise.catch(() => undefined);
  const [currentStigma, linksResult, stigmaResult, seriesResult] = await Promise.all([
    getCurrentStigma(),
    supabaseAdmin
      .from('creator_links')
      .select('id, label, url, sort_order')
      .eq('creator_id', creator.id)
      .order('sort_order'),
    supabaseAdmin.from('stigmas').select('user_name, avatar').eq('id', creator.user_id).maybeSingle(),
    supabaseAdmin.from('board_series').select('id, series_label').eq('user_id', creator.user_id),
  ]);
  if (linksResult.error || stigmaResult.error || seriesResult.error)
    return NextResponse.json({ message: '작가 정보를 불러오지 못했습니다.' }, { status: 500 });

  const isOwner = currentStigma?.stigmaId === creator.user_id;
  const loadViewerCreator = async () => {
    const authorState = currentStigma ? await getAuthorState(currentStigma.stigmaId) : { isAuthor: false };

    const viewerCreatorResult =
      currentStigma && !isOwner && authorState.isAuthor
        ? await supabaseAdmin.from('creators').select('handle_name').eq('user_id', currentStigma.stigmaId).maybeSingle()
        : { data: null, error: null };

    return { authorState, viewerCreatorResult };
  };
  const loadFollow = async () =>
    currentStigma && !isOwner
      ? await supabaseAdmin
          .from('creator_follows')
          .select('id')
          .eq('follower_id', currentStigma.stigmaId)
          .eq('creator_id', creator.id)
          .maybeSingle()
      : { data: null, error: null };
  const loadFeatures = async () => {
    const { getMembershipFeatures } = await import('@/lib/memberships/features');

    return Promise.all([
      getMembershipFeatures(creator.user_id),
      currentStigma && !isOwner ? getMembershipFeatures(currentStigma.stigmaId) : Promise.resolve(null),
    ]);
  };
  const featuresPromise = loadFeatures();
  featuresPromise.catch(() => undefined);
  const [{ authorState, viewerCreatorResult }, followResult] = await Promise.all([loadViewerCreator(), loadFollow()]);

  if (viewerCreatorResult.error || followResult.error)
    return NextResponse.json({ message: '작가 정보를 불러오지 못했습니다.' }, { status: 500 });

  const series = seriesResult.data ?? [];
  const seriesIds = series.map((item) => item.id);
  const tab = new URL(_.url).searchParams.get('tab') || 'all';
  const [features, viewerFeatures] = await featuresPromise;
  const hasBranding = features.has('creator_branding');
  const canUseSeriesPosts = features.has('creator_posts') || viewerFeatures?.has('creator_posts') === true;
  const selectedTab = canUseSeriesPosts && tab === 'series' ? 'series' : 'all';

  let postsQuery = supabaseAdmin
    .from('posts')
    .select(
      'id, site_id, board_id, series_id, subject, slug, published_at, summary, content_html, content_markdown, content_simple, images, youtube_id, ai_usage',
      { count: 'exact' },
    )
    .eq('user_id', creator.user_id)
    .eq('published_status', 'published')
    .eq('is_closed', false)
    .eq('is_wording_blinded', false);

  const shouldQueryPosts = selectedTab !== 'series' || seriesIds.length > 0;

  if (selectedTab === 'series' && seriesIds.length > 0) {
    postsQuery = postsQuery.in('series_id', seriesIds);
  }

  const postsResult = shouldQueryPosts
    ? await postsQuery.order('published_at', { ascending: false }).range(from, from + 49)
    : { data: [], error: null, count: 0 };

  if (postsResult.error) return NextResponse.json({ message: '글을 불러오지 못했습니다.' }, { status: 500 });

  const posts = postsResult.data ?? [];
  const [sitesResult, boardsResult, badgeMap] = await Promise.all([
    posts.length
      ? supabaseAdmin
          .from('rhizomes')
          .select('id, site_key, site_label')
          .in('id', [...new Set(posts.map((post) => post.site_id))])
      : { data: [], error: null },
    posts.length
      ? supabaseAdmin
          .from('boards')
          .select('id, board_key, board_type')
          .in('id', [...new Set(posts.map((post) => post.board_id))])
      : { data: [], error: null },
    getPostBadgeMap(posts),
  ]);
  if (sitesResult.error || boardsResult.error)
    return NextResponse.json({ message: '글 경로를 불러오지 못했습니다.' }, { status: 500 });
  const siteMap = new Map(
    (sitesResult.data ?? []).map((site) => [site.id, { key: site.site_key, label: site.site_label }]),
  );
  const boardMap = new Map((boardsResult.data ?? []).map((board) => [board.id, board]));
  const seriesMap = new Map(series.map((item) => [item.id, item.series_label]));
  const followCounts = await followCountsPromise;

  return NextResponse.json({
    creator: {
      handleName: creator.handle_name,
      coverImage: hasBranding ? creator.cover_image : null,
      introduction: hasBranding ? creator.introduction : null,
      activityName: decryptUserName(stigmaResult.data?.user_name ?? '') ?? '작가',
      profileImage: getAvatarUrl(stigmaResult.data?.avatar ?? null),
      ...followCounts,
      links: hasBranding
        ? (linksResult.data ?? []).map((link) => ({
            id: link.id,
            label: link.label,
            url: link.url,
            sortOrder: link.sort_order,
          }))
        : [],
    },
    hasBranding,
    canUseSeriesPosts,
    tab: selectedTab,
    posts: posts.flatMap((post) => {
      const board = boardMap.get(post.board_id);
      if (!board || !isCreatorBoardType(board.board_type)) return [];

      return [
        {
          id: post.id,
          subject: post.subject ?? '제목 없음',
          publishedAt: post.published_at,
          seriesLabel: post.series_id ? (seriesMap.get(post.series_id) ?? '연재') : '단편',
          siteLabel: siteMap.get(post.site_id)?.label ?? '사이트',
          url: `/${siteMap.get(post.site_id)?.key ?? ''}/${board.board_key}/${post.slug ?? ''}`,
          boardType: board.board_type,
          content: getContentExcerpt(
            getPostContentText({
              boardType: board.board_type,
              contentHtml: post.content_html,
              contentMarkdown: post.content_markdown,
              contentSimple: post.content_simple,
              summary: post.summary,
              youtubeUrl: null,
            }),
          ),
          image: board.board_type === 'gallery' ? getFirstImageUrl(post.images) : null,
          ...(board.board_type === 'gallery'
            ? getFirstImageSize(post.images)
            : { imageWidth: null, imageHeight: null }),
          youtubeId: board.board_type === 'youtube' ? post.youtube_id : null,
          aiUsage: post.ai_usage ?? null,
          promotionBadge: getPostBadges(badgeMap, post.id).promotionBadge,
          seriesBadge: getPostBadges(badgeMap, post.id).seriesBadge,
          creator: {
            activityName: decryptUserName(stigmaResult.data?.user_name ?? '') ?? '작가',
            handleName: creator.handle_name,
            profileImage: getAvatarUrl(stigmaResult.data?.avatar ?? null),
          },
        },
      ];
    }),
    total: postsResult.count ?? 0,
    page,
    isOwner,
    canUseCreatorLibrary: authorState.isAuthor,
    canFollowCreatorLibrary: authorState.isAuthor || viewerFeatures?.has('affetto_my_posts') === true,
    viewerCreatorHandleName: viewerCreatorResult.data?.handle_name ?? null,
    isFollowing: Boolean(followResult.data),
  });
}
