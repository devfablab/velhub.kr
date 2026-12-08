import { r2Storage } from '@/lib/clients/r2Storage';
import { getSupabaseAdmin } from '@/lib/clients/supabase';
import { isValidBlogSubscription } from '@/lib/payments/blogDonation';
import { PAYMENT_TARGET_TYPE, SUBSCRIPTION_TYPE } from '@/lib/payments/types';
import { getHubPostDisplayMap, type HubPostDisplay } from '@/lib/service/hub/postDisplay';
import verifySession from '@/lib/session/verifySession';
import { normalizeText } from '@/lib/utils';

const POST_LIMIT = 50;
const NOTICE_LIMIT = 10;
const LIST_BOARD_TYPES = ['basic', 'blog', 'feed', 'gallery', 'youtube'];

type SupabaseAdminClient = ReturnType<typeof getSupabaseAdmin>;

type MembershipRow = {
  site_id: string;
  role: string | null;
  is_approval: boolean | null;
  is_block: boolean | null;
  kicked_at: string | null;
  banned_at: string | null;
  withdrawn_at: string | null;
};

type SubscriptionRow = {
  subscription_type: string;
  target_id: string;
  status: string;
  current_period_end: string | null;
  expired_at: string | null;
  past_due_started_at: string | null;
  created_at: string;
};

type SiteRow = {
  id: string;
  site_type: string | null;
};

type PostRow = {
  id: string;
  site_id: string;
  published_at: string;
};

async function getBlogNotices(supabaseAdmin: SupabaseAdminClient, siteIds: string[]) {
  if (siteIds.length === 0) return [];

  const [boardsResult, sitesResult] = await Promise.all([
    supabaseAdmin.from('notice_boards').select('id, site_id').in('site_id', siteIds).eq('is_enabled', true),
    supabaseAdmin.from('rhizomes').select('id, site_key, site_label, profile_picture').in('id', siteIds),
  ]);

  if (boardsResult.error || sitesResult.error) throw new Error('블로그 공지를 불러오지 못했습니다.');

  const boardSiteMap = new Map((boardsResult.data ?? []).map((board) => [board.id as string, board.site_id as string]));

  if (boardSiteMap.size === 0) return [];

  const noticesResult = await supabaseAdmin
    .from('notice_posts')
    .select('id, board_id, content, image_src, image_width, image_height, created_at')
    .in('board_id', Array.from(boardSiteMap.keys()))
    .eq('is_private', false)
    .order('created_at', { ascending: false })
    .limit(NOTICE_LIMIT);

  if (noticesResult.error) throw new Error('블로그 공지를 불러오지 못했습니다.');

  const siteMap = new Map((sitesResult.data ?? []).map((site) => [site.id as string, site]));

  return (noticesResult.data ?? []).flatMap((notice) => {
    const site = siteMap.get(boardSiteMap.get(notice.board_id as string) ?? '');

    if (!site) return [];

    const profilePicture = normalizeText(site.profile_picture);

    return [
      {
        id: notice.id as string,
        href: `/${site.site_key}/notice`,
        content: notice.content as string,
        createdAt: notice.created_at as string,
        siteName: normalizeText(site.site_label) || (site.site_key as string),
        siteImage: !profilePicture
          ? null
          : /^https?:\/\//i.test(profilePicture)
            ? profilePicture
            : r2Storage.from('avatar').getPublicUrl(profilePicture).data.publicUrl || null,
        images: notice.image_src
          ? [
              {
                url: r2Storage.from('notice').getPublicUrl(notice.image_src as string).data.publicUrl,
                width: notice.image_width as number | null,
                height: notice.image_height as number | null,
              },
            ]
          : [],
      },
    ];
  });
}

function isActiveMembership(membership: MembershipRow) {
  return (
    membership.is_approval === true &&
    !membership.is_block &&
    !membership.kicked_at &&
    !membership.banned_at &&
    !membership.withdrawn_at
  );
}

function getValidSubscriptionTargetIds(subscriptions: SubscriptionRow[], subscriptionType: string) {
  const latestSubscriptions = new Map<string, SubscriptionRow>();

  subscriptions
    .filter((subscription) => subscription.subscription_type === subscriptionType)
    .forEach((subscription) => {
      const savedSubscription = latestSubscriptions.get(subscription.target_id);

      if (!savedSubscription || savedSubscription.created_at < subscription.created_at) {
        latestSubscriptions.set(subscription.target_id, subscription);
      }
    });

  return Array.from(latestSubscriptions.values())
    .filter((subscription) => isValidBlogSubscription(subscription))
    .map((subscription) => subscription.target_id);
}

async function getOpenSites(supabaseAdmin: SupabaseAdminClient, siteIds: string[]) {
  if (siteIds.length === 0) return [];

  const result = await supabaseAdmin
    .from('rhizomes')
    .select('id, site_type')
    .in('id', siteIds)
    .in('site_type', ['blog', 'community'])
    .not('is_closed', 'is', true)
    .not('is_blocked', 'is', true)
    .not('is_shutdown', 'is', true);

  if (result.error) throw new Error('사이트 정보를 불러오지 못했습니다.');

  return (result.data ?? []) as SiteRow[];
}

async function getListBoardIds(supabaseAdmin: SupabaseAdminClient, siteIds: string[]) {
  if (siteIds.length === 0) return [];

  const result = await supabaseAdmin
    .from('boards')
    .select('id')
    .in('site_id', siteIds)
    .in('board_type', LIST_BOARD_TYPES);

  if (result.error) throw new Error('게시판 정보를 불러오지 못했습니다.');

  return (result.data ?? []).map((board) => board.id as string);
}

async function getLatestPosts(
  supabaseAdmin: SupabaseAdminClient,
  { siteIds, boardIds, seriesIds }: { siteIds: string[]; boardIds: string[]; seriesIds?: string[] },
) {
  if (siteIds.length === 0 || boardIds.length === 0 || (seriesIds && seriesIds.length === 0)) return [];

  let query = supabaseAdmin
    .from('posts')
    .select('id, site_id, published_at')
    .in('site_id', siteIds)
    .in('board_id', boardIds)
    .eq('published_status', 'published')
    .eq('is_closed', false)
    .eq('is_wording_blinded', false)
    .not('published_at', 'is', null)
    .lte('published_at', new Date().toISOString());

  if (seriesIds) {
    query = query.in('series_id', seriesIds);
  }

  const result = await query.order('published_at', { ascending: false }).limit(POST_LIMIT);

  if (result.error) throw new Error('최신 소식을 불러오지 못했습니다.');

  return (result.data ?? []) as PostRow[];
}

export async function GET() {
  try {
    const session = await verifySession({ siteId: null });

    if (!session.authUserId || !session.stigmaId) return Response.json({ posts: [], notices: [] });

    const stigmaId = session.stigmaId;
    const supabaseAdmin = getSupabaseAdmin();
    const [membershipsResult, ownedSitesResult, favoritesResult, subscriptionsResult] = await Promise.all([
      supabaseAdmin
        .from('rhizome_stigmas')
        .select('site_id, role, is_approval, is_block, kicked_at, banned_at, withdrawn_at')
        .eq('user_id', stigmaId),
      supabaseAdmin.from('rhizomes').select('id').eq('owner_id', stigmaId),
      supabaseAdmin.from('blog_favorites').select('site_id').eq('user_id', stigmaId),
      supabaseAdmin
        .from('subscriptions')
        .select('subscription_type, target_id, status, current_period_end, expired_at, past_due_started_at, created_at')
        .eq('subscriber_user_id', stigmaId)
        .in('subscription_type', [SUBSCRIPTION_TYPE.SUBSCRIPTION_SITE, SUBSCRIPTION_TYPE.SUBSCRIPTION_SERIES])
        .in('target_type', [PAYMENT_TARGET_TYPE.SITE, PAYMENT_TARGET_TYPE.SERIES]),
    ]);

    if (membershipsResult.error || ownedSitesResult.error || favoritesResult.error || subscriptionsResult.error) {
      return Response.json({ error: '최신 소식을 불러오지 못했습니다.' }, { status: 500 });
    }

    const memberships = (membershipsResult.data ?? []) as MembershipRow[];
    const subscriptions = (subscriptionsResult.data ?? []) as SubscriptionRow[];
    const joinedSiteIds = memberships.filter(isActiveMembership).map((membership) => membership.site_id);
    const operatorSiteIds = [
      ...(ownedSitesResult.data ?? []).map((site) => site.id as string),
      ...memberships
        .filter((membership) => !membership.withdrawn_at && ['owner', 'manager'].includes(membership.role ?? ''))
        .map((membership) => membership.site_id),
    ];
    const teamMemberSiteIds = memberships
      .filter((membership) => isActiveMembership(membership) && ['member', 'observer'].includes(membership.role ?? ''))
      .map((membership) => membership.site_id);
    const favoriteSiteIds = (favoritesResult.data ?? []).map((favorite) => favorite.site_id as string);
    const subscribedSiteIds = getValidSubscriptionTargetIds(subscriptions, SUBSCRIPTION_TYPE.SUBSCRIPTION_SITE);
    const subscribedSeriesIds = getValidSubscriptionTargetIds(subscriptions, SUBSCRIPTION_TYPE.SUBSCRIPTION_SERIES);

    const seriesResult =
      subscribedSeriesIds.length > 0
        ? await supabaseAdmin.from('board_series').select('id, site_id').in('id', subscribedSeriesIds)
        : { data: [], error: null };

    if (seriesResult.error) {
      return Response.json({ error: '최신 소식을 불러오지 못했습니다.' }, { status: 500 });
    }

    const seriesRows = (seriesResult.data ?? []) as { id: string; site_id: string }[];
    const candidateSiteIds = Array.from(
      new Set([
        ...joinedSiteIds,
        ...operatorSiteIds,
        ...favoriteSiteIds,
        ...subscribedSiteIds,
        ...seriesRows.map((series) => series.site_id),
      ]),
    );
    const sites = await getOpenSites(supabaseAdmin, candidateSiteIds);
    const blogSiteIds = sites.filter((site) => site.site_type === 'blog').map((site) => site.id);
    const blogsResult =
      blogSiteIds.length > 0
        ? await supabaseAdmin.from('blogs').select('site_id, blog_type').in('site_id', blogSiteIds)
        : { data: [], error: null };

    if (blogsResult.error) {
      return Response.json({ error: '최신 소식을 불러오지 못했습니다.' }, { status: 500 });
    }

    const teamBlogSiteIds = new Set(
      (blogsResult.data ?? []).filter((blog) => blog.blog_type === 'team').map((blog) => blog.site_id as string),
    );
    const siteTypeMap = new Map(sites.map((site) => [site.id, site.site_type]));
    const communitySiteIds = sites
      .filter((site) => site.site_type === 'community' && joinedSiteIds.includes(site.id))
      .map((site) => site.id);
    const fullBlogSiteIds = blogSiteIds.filter(
      (siteId) =>
        operatorSiteIds.includes(siteId) ||
        (teamBlogSiteIds.has(siteId) && teamMemberSiteIds.includes(siteId)) ||
        favoriteSiteIds.includes(siteId) ||
        (!teamBlogSiteIds.has(siteId) && subscribedSiteIds.includes(siteId)),
    );
    const seriesBlogSiteIds = blogSiteIds.filter(
      (siteId) => teamBlogSiteIds.has(siteId) && !fullBlogSiteIds.includes(siteId),
    );
    const teamSeriesIds = seriesRows
      .filter((series) => seriesBlogSiteIds.includes(series.site_id))
      .map((series) => series.id);

    const [communityBoardIds, fullBlogBoardIds, seriesBlogBoardIds] = await Promise.all([
      getListBoardIds(supabaseAdmin, communitySiteIds),
      getListBoardIds(supabaseAdmin, fullBlogSiteIds),
      getListBoardIds(supabaseAdmin, seriesBlogSiteIds),
    ]);
    const [notices, postGroups] = await Promise.all([
      getBlogNotices(
        supabaseAdmin,
        fullBlogSiteIds.filter((siteId) => !teamBlogSiteIds.has(siteId)),
      ),
      Promise.all([
        getLatestPosts(supabaseAdmin, { siteIds: communitySiteIds, boardIds: communityBoardIds }),
        getLatestPosts(supabaseAdmin, { siteIds: fullBlogSiteIds, boardIds: fullBlogBoardIds }),
        getLatestPosts(supabaseAdmin, {
          siteIds: seriesBlogSiteIds,
          boardIds: seriesBlogBoardIds,
          seriesIds: teamSeriesIds,
        }),
      ]),
    ]);
    const posts = Array.from(new Map(postGroups.flat().map((post) => [post.id, post])).values())
      .sort((a, b) => b.published_at.localeCompare(a.published_at))
      .slice(0, POST_LIMIT);
    const blogPostIds = posts.filter((post) => siteTypeMap.get(post.site_id) === 'blog').map((post) => post.id);
    const communityPostIds = posts
      .filter((post) => siteTypeMap.get(post.site_id) === 'community')
      .map((post) => post.id);
    const [blogPostMap, communityPostMap] = await Promise.all([
      getHubPostDisplayMap({ postIds: blogPostIds, siteType: 'blog', viewerStigmaId: stigmaId }),
      getHubPostDisplayMap({ postIds: communityPostIds, siteType: 'community', viewerStigmaId: stigmaId }),
    ]);

    return Response.json({
      notices,
      posts: posts
        .map((post) => blogPostMap.get(post.id) ?? communityPostMap.get(post.id))
        .filter((post): post is HubPostDisplay => Boolean(post)),
    });
  } catch {
    return Response.json({ error: '최신 소식을 불러오지 못했습니다.' }, { status: 500 });
  }
}
