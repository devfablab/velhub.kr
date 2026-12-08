import { notFound } from 'next/navigation';
import { getPostList, type PostListItem } from '@/lib/board/getPostList';
import { getImageWithAutoOg } from '@/lib/board/postThumbnail';
import { r2Storage } from '@/lib/clients/r2Storage';
import { getSupabaseAdmin } from '@/lib/clients/supabase';
import { readPublicCache } from '@/lib/publicCache';
import { getSitePageMetadata } from '@/lib/seoSite';
import { getVisibleBlogHomeAds } from '@/lib/service/site/blog/blogAds/server';
import { getVisibleCommunityBoards } from '@/lib/service/site/community/managerOnlyBoards';
import verifySession from '@/lib/session/verifySession';
import Blog, { type BlogHomeData } from './blog';
import Community from './community';
import { GET as getBlogHome } from '@/app/api/site/[siteName]/blog-home/route';

type RouteContext = {
  params: Promise<{
    siteName: string;
  }>;
};

type BoardType = 'basic' | 'gallery' | 'youtube' | 'feed' | 'page';

type HomeOrderRow = {
  id: string;
  site_id: string;
  board_id: string;
  order: number;
  is_show: boolean;
};

type BoardRow = {
  id: string;
  board_key: string;
  board_label: string;
  board_type: BoardType;
  markdown_status: string | null;
  post_type: 'none' | 'prefix' | 'series' | null;
  is_active: boolean;
  sort_order: number | null;
  write_permission: string | null;
};

type CategoryRow = {
  id: string;
  category_key: string;
  category_label: string;
  summary: string | null;
  thumbnail_image: string | null;
  thumbnail_width: number | null;
  thumbnail_height: number | null;
  auto_og_image: string | null;
  sort_order: number;
};

type SeriesRow = {
  id: string;
  series_key: string;
  series_label: string;
  summary: string | null;
  thumbnail_image: string | null;
  thumbnail_width: number | null;
  thumbnail_height: number | null;
  auto_og_image: string | null;
  last_published_at: string | null;
  created_at: string;
  is_completed: boolean;
};

function getBoardContentSize(boardType: BoardType) {
  if (boardType === 'basic') {
    return 10;
  } else if (boardType === 'gallery') {
    return 9;
  }

  return 3;
}

async function loadBlogHomeData(siteName: string) {
  const response = await getBlogHome(
    new Request(`http://localhost/api/site/${encodeURIComponent(siteName)}/blog-home`),
    {
      params: Promise.resolve({ siteName }),
    },
  );

  if (!response.ok) {
    throw new Error(`blog home ${response.status}`);
  }

  return (await response.json()) as BlogHomeData;
}

async function getBlogHomeData(siteName: string, isPublicSite: boolean): Promise<BlogHomeData | null> {
  try {
    if (!isPublicSite) {
      return await loadBlogHomeData(siteName);
    }

    return await readPublicCache({
      key: `blog-home:${siteName}`,
      tags: [`site:${siteName}`, 'people'],
      ttlSeconds: 60,
      load: () => loadBlogHomeData(siteName),
    });
  } catch {
    return null;
  }
}

function getBlogHomeImageUrl(bucket: 'category' | 'series', path: string | null) {
  if (!path) {
    return null;
  }

  return r2Storage.from(bucket).getPublicUrl(path).data.publicUrl ?? null;
}

export async function generateMetadata(context: RouteContext) {
  const { siteName } = await context.params;

  return getSitePageMetadata({
    siteName,
    pagePath: '/',
    isMain: true,
  });
}

export default async function Page(context: RouteContext) {
  const { siteName } = await context.params;
  const normalizedSiteName = siteName.trim().toLowerCase();

  if (!normalizedSiteName) {
    notFound();
  }

  const supabaseAdmin = getSupabaseAdmin();

  const rhizomeResult = await supabaseAdmin
    .from('rhizomes')
    .select('id, created_at, site_label, profile_picture, summary, site_type, visibility_type, theme_type, is_shutdown')
    .eq('site_key', normalizedSiteName)
    .maybeSingle();

  if (rhizomeResult.error || !rhizomeResult.data) {
    notFound();
  }

  const rhizome = rhizomeResult.data;

  if (rhizome.site_type === 'blog') {
    const [siteResult, blogInfo, blogBoardResult] = await Promise.all([
      supabaseAdmin.from('sites').select('updated_at, updated_by').eq('site_id', rhizome.id).maybeSingle(),
      supabaseAdmin.from('blogs').select('created_at, comment_provider').eq('site_id', rhizome.id).maybeSingle(),
      supabaseAdmin
        .from('boards')
        .select('id, board_key, board_label, board_type, markdown_status, post_type, is_active, sort_order')
        .eq('site_id', rhizome.id)
        .eq('board_key', 'b')
        .eq('board_type', 'blog')
        .eq('is_active', true)
        .maybeSingle(),
    ]);

    if (siteResult.error || !siteResult.data || blogInfo.error || !blogInfo.data || blogBoardResult.error) {
      notFound();
    }

    const sitesInfo = { rhizomes: rhizome, sites: siteResult.data };

    if (blogBoardResult.data === null) {
      return (
        <Blog
          siteName={normalizedSiteName}
          board={null}
          sitesInfo={sitesInfo}
          blogInfo={blogInfo.data}
          hasPublishedPosts={false}
        />
      );
    }

    const blogBoard = blogBoardResult.data as BoardRow;

    const [homeData, postExistsResult, categoriesResult, seriesResult, ads] = await Promise.all([
      getBlogHomeData(normalizedSiteName, rhizome.visibility_type === 'public' && !rhizome.is_shutdown),
      supabaseAdmin
        .from('posts')
        .select('id')
        .eq('site_id', rhizome.id)
        .eq('board_id', blogBoard.id)
        .eq('is_closed', false)
        .eq('is_wording_blinded', false)
        .eq('published_status', 'published')
        .limit(1),
      supabaseAdmin
        .from('board_categories')
        .select(
          'id, category_key, category_label, summary, thumbnail_image, thumbnail_width, thumbnail_height, auto_og_image, sort_order',
        )
        .eq('site_id', rhizome.id)
        .order('sort_order', { ascending: true })
        .overrideTypes<CategoryRow[], { merge: false }>(),
      supabaseAdmin
        .from('board_series')
        .select(
          'id, series_key, series_label, summary, thumbnail_image, thumbnail_width, thumbnail_height, auto_og_image, last_published_at, created_at, is_completed',
        )
        .eq('site_id', rhizome.id)
        .order('last_published_at', { ascending: false, nullsFirst: false })
        .order('created_at', { ascending: false })
        .overrideTypes<SeriesRow[], { merge: false }>(),
      getVisibleBlogHomeAds(rhizome.id),
    ]);

    if (postExistsResult.error || categoriesResult.error || seriesResult.error) {
      notFound();
    }

    const categories = (categoriesResult.data ?? []).map((category) => {
      const image = getImageWithAutoOg(
        getBlogHomeImageUrl('category', category.thumbnail_image),
        category.thumbnail_width,
        category.thumbnail_height,
        category.auto_og_image,
      );

      return {
        id: category.id,
        key: category.category_key,
        label: category.category_label,
        summary: category.summary,
        imageUrl: image.url,
        imageWidth: image.width,
        imageHeight: image.height,
      };
    });
    const series = (seriesResult.data ?? []).map((seriesItem) => {
      const image = getImageWithAutoOg(
        getBlogHomeImageUrl('series', seriesItem.thumbnail_image),
        seriesItem.thumbnail_width,
        seriesItem.thumbnail_height,
        seriesItem.auto_og_image,
      );

      return {
        id: seriesItem.id,
        key: seriesItem.series_key,
        label: seriesItem.series_label,
        summary: seriesItem.summary,
        imageUrl: image.url,
        imageWidth: image.width,
        imageHeight: image.height,
        publishedAt: seriesItem.last_published_at,
        isCompleted: seriesItem.is_completed,
      };
    });

    return (
      <Blog
        siteName={normalizedSiteName}
        board={blogBoard}
        sitesInfo={sitesInfo}
        blogInfo={blogInfo.data}
        hasPublishedPosts={(postExistsResult.data ?? []).length > 0}
        homeData={homeData}
        categories={categories}
        series={series}
        ads={ads}
        communityTitle={rhizome.site_label ?? ''}
      />
    );
  }

  if (rhizome.site_type === 'community') {
    const [siteResult, communityInfo, homeOrderResult] = await Promise.all([
      supabaseAdmin.from('sites').select('updated_at, updated_by').eq('site_id', rhizome.id).maybeSingle(),
      supabaseAdmin
        .from('communities')
        .select('created_at, join_type, policy_post, policy_comment')
        .eq('site_id', rhizome.id)
        .maybeSingle(),
      supabaseAdmin
        .from('community_home_orders')
        .select('id, site_id, board_id, order, is_show')
        .eq('site_id', rhizome.id)
        .eq('is_show', true)
        .order('order', { ascending: true }),
    ]);

    if (siteResult.error || !siteResult.data || communityInfo.error || !communityInfo.data || homeOrderResult.error) {
      notFound();
    }

    const sitesInfo = { rhizomes: rhizome, sites: siteResult.data };

    const homeOrders = (homeOrderResult.data ?? []) as HomeOrderRow[];
    const boardIds = homeOrders.map((homeOrder) => homeOrder.board_id);

    let homeBoards: Array<{
      board: BoardRow;
      contents: PostListItem[];
    }> = [];

    if (boardIds.length > 0) {
      const [boardResult, session] = await Promise.all([
        supabaseAdmin
          .from('boards')
          .select(
            'id, board_key, board_label, board_type, markdown_status, post_type, is_active, sort_order, write_permission',
          )
          .eq('site_id', rhizome.id)
          .eq('is_active', true)
          .in('id', boardIds)
          .neq('board_type', 'page'),
        verifySession({ siteId: rhizome.id }),
      ]);

      if (boardResult.error) {
        notFound();
      }

      const visibleBoards = await getVisibleCommunityBoards(
        normalizedSiteName,
        session.case,
        (boardResult.data ?? []) as BoardRow[],
      );
      const boardMap = new Map(visibleBoards.map((board) => [board.id, board]));

      homeBoards = await Promise.all(
        homeOrders
          .map((homeOrder) => boardMap.get(homeOrder.board_id) ?? null)
          .filter((board): board is BoardRow => Boolean(board))
          .map(async (board) => {
            const postList = await getPostList({
              siteId: rhizome.id,
              siteKey: normalizedSiteName,
              siteType: rhizome.site_type,
              boardId: board.id,
              page: 1,
              size: getBoardContentSize(board.board_type),
              filter: 'all',
              sessionCase:
                session.case === 'admin' || session.case === 'staff'
                  ? 'staff'
                  : session.case === 'member'
                    ? 'member'
                    : 'guest',
              stigmaId: session.stigmaId,
              sort: 'latest',
              includePin: false,
              excludeClosed: true,
            });

            return {
              board,
              contents: postList.contents,
            };
          }),
      );
    }

    return (
      <Community
        siteName={normalizedSiteName}
        sitesInfo={sitesInfo}
        communityInfo={communityInfo.data}
        homeBoards={homeBoards}
      />
    );
  }

  notFound();
}
