import { getSupabaseAdmin } from '@/lib/clients/supabase';
import { EMPTY_POST_BADGES, type PostBadges } from '@/lib/service/site/blog/postBadges';

type PostBadgeTarget = {
  id: string | number;
  site_id?: string | null;
  series_id?: string | number | null;
};

const ID_CHUNK_SIZE = 200;

function toChunks<T>(items: T[]) {
  const chunks: T[][] = [];

  for (let index = 0; index < items.length; index += ID_CHUNK_SIZE) {
    chunks.push(items.slice(index, index + ID_CHUNK_SIZE));
  }

  return chunks;
}

async function selectIn<T>(
  ids: string[],
  query: (chunk: string[]) => PromiseLike<{ data: T[] | null; error: unknown }>,
) {
  if (ids.length === 0) {
    return [] as T[];
  }

  const results = await Promise.all(toChunks(ids).map((chunk) => query(chunk)));
  const rows: T[] = [];

  for (const result of results) {
    if (result.error) {
      throw new Error('글 표시 정보를 불러오지 못했습니다.');
    }

    rows.push(...(result.data ?? []));
  }

  return rows;
}

export async function getPostBadgeMap(posts: PostBadgeTarget[]) {
  const badgeMap = new Map<string, PostBadges>();

  if (posts.length === 0) {
    return badgeMap;
  }

  const supabaseAdmin = getSupabaseAdmin();
  const postIds = [...new Set(posts.map((post) => String(post.id)))];
  const siteIds = [...new Set(posts.map((post) => post.site_id).filter((value): value is string => Boolean(value)))];
  const seriesIds = [
    ...new Set(
      posts
        .map((post) => (post.series_id === null || post.series_id === undefined ? '' : String(post.series_id)))
        .filter(Boolean),
    ),
  ];

  const [settings, postAds, postProductAds, commonAds, seriesRows] = await Promise.all([
    selectIn<{ site_id: string }>(siteIds, (chunk) =>
      supabaseAdmin.from('blog_ad_settings').select('site_id').in('site_id', chunk).eq('is_enabled', true),
    ),
    selectIn<{ post_id: string; ad_type: string | null }>(postIds, (chunk) =>
      supabaseAdmin.from('blog_post_ads').select('post_id, ad_type').in('post_id', chunk).is('deleted_at', null),
    ),
    selectIn<{ post_id: string }>(postIds, (chunk) =>
      supabaseAdmin.from('blog_ads').select('post_id').in('post_id', chunk).is('deleted_at', null),
    ),
    selectIn<{ site_id: string }>(siteIds, (chunk) =>
      supabaseAdmin.from('blog_ads').select('site_id').in('site_id', chunk).is('post_id', null).is('deleted_at', null),
    ),
    selectIn<{ id: string | number; is_subscription: boolean | null }>(seriesIds, (chunk) =>
      supabaseAdmin.from('board_series').select('id, is_subscription').in('id', chunk),
    ),
  ]);

  const enabledSiteIds = new Set(settings.map((row) => String(row.site_id)));
  const postAdTypes = new Map(postAds.map((row) => [String(row.post_id), row.ad_type]));
  const productAdPostIds = new Set(postProductAds.map((row) => String(row.post_id)));
  const commonAdSiteIds = new Set(commonAds.map((row) => String(row.site_id)));
  const subscriptionSeriesIds = new Set(
    seriesRows.filter((row) => row.is_subscription === true).map((row) => String(row.id)),
  );

  for (const post of posts) {
    const postId = String(post.id);
    const seriesId = post.series_id === null || post.series_id === undefined ? '' : String(post.series_id);
    const isAdEnabled = Boolean(post.site_id && enabledSiteIds.has(post.site_id));
    const postAdType = postAdTypes.get(postId);
    let promotionBadge: PostBadges['promotionBadge'] = null;

    if (isAdEnabled) {
      if (postAdType === 'sponsorship') {
        promotionBadge = 'sponsor';
      } else if (postAdType === 'advertisement' || productAdPostIds.has(postId)) {
        promotionBadge = 'advertisement';
      } else if (seriesId && post.site_id && commonAdSiteIds.has(post.site_id)) {
        promotionBadge = 'promotion';
      }
    }

    badgeMap.set(postId, {
      promotionBadge,
      seriesBadge: seriesId ? (subscriptionSeriesIds.has(seriesId) ? 'subscription' : 'normal') : null,
    });
  }

  return badgeMap;
}

export function getPostBadges(badgeMap: Map<string, PostBadges>, postId: string | number) {
  return badgeMap.get(String(postId)) ?? EMPTY_POST_BADGES;
}

export async function getPostBadgeMapByIds(postIds: (string | number)[]) {
  const ids = [...new Set(postIds.map(String).filter(Boolean))];
  const supabaseAdmin = getSupabaseAdmin();
  const rows = await selectIn<{ id: string; site_id: string | null; series_id: string | null }>(ids, (chunk) =>
    supabaseAdmin.from('posts').select('id, site_id, series_id').in('id', chunk),
  );

  return getPostBadgeMap(rows);
}

export async function attachPostBadgesByPostId<T extends { post_id: string }>(items: T[]) {
  const badgeMap = await getPostBadgeMapByIds(items.map((item) => item.post_id));

  return items.map((item) => {
    const badges = getPostBadges(badgeMap, item.post_id);

    return { ...item, promotion_badge: badges.promotionBadge, series_badge: badges.seriesBadge };
  });
}
