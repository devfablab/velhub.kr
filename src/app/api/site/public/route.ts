import { getSupabaseAdmin } from '@/lib/clients/supabase';
import { getChorogonBirthDate } from '@/lib/identity/chorogon';
import { hasMembershipFeature } from '@/lib/memberships/features';
import { getVisibleBlogHomeAds } from '@/lib/service/site/blog/blogAds/server';
import { isPersonalBlogType } from '@/lib/service/site/blog/notice/access';
import { getVisibleCommunityBoards } from '@/lib/service/site/community/managerOnlyBoards';
import { getSessionClaims } from '@/lib/session/server';
import verifySession from '@/lib/session/verifySession';
import { normalizeText } from '@/lib/utils';

type BoardRow = {
  id: string;
  board_type: string;
  board_key: string;
  board_label: string;
  sort_order: number;
  write_permission: string | null;
};

function onlyDigits(value: string | null | undefined) {
  return normalizeText(value).replace(/\D/g, '');
}

function isAdult(birthDate: string | null | undefined) {
  const digits = onlyDigits(birthDate);

  if (digits.length !== 8) {
    return false;
  }

  const year = Number(digits.slice(0, 4));
  const month = Number(digits.slice(4, 6));
  const day = Number(digits.slice(6, 8));
  const today = new Date();
  const birthdayThisYear = new Date(today.getFullYear(), month - 1, day);
  let age = today.getFullYear() - year;

  if (today < birthdayThisYear) {
    age -= 1;
  }

  return age >= 19;
}

export async function GET(request: Request) {
  try {
    const requestUrl = new URL(request.url);
    const siteName = normalizeText(requestUrl.searchParams.get('siteName')).toLowerCase();
    const customDomain = normalizeText(requestUrl.searchParams.get('customDomain')).toLowerCase();

    if (!siteName && !customDomain) {
      return Response.json({ error: '사이트 주소가 유효하지 않습니다.' }, { status: 400 });
    }

    const supabaseAdmin = getSupabaseAdmin();

    let rhizomeQuery = supabaseAdmin
      .from('rhizomes')
      .select(
        'id, owner_id, site_key, site_label, site_type, visibility_type, is_shutdown, is_blocked, is_closed, custom_domain',
      );

    rhizomeQuery = customDomain
      ? rhizomeQuery.eq('custom_domain', customDomain)
      : rhizomeQuery.eq('site_key', siteName);
    const rhizome = await rhizomeQuery.maybeSingle();

    if (rhizome.error) {
      return Response.json({ error: '사이트 정보를 불러오지 못했습니다.' }, { status: 500 });
    }

    if (!rhizome.data) {
      return Response.json({ error: '사이트를 찾을 수 없습니다.' }, { status: 404 });
    }

    const siteId = rhizome.data.id;
    const ownerId = rhizome.data.owner_id;
    const siteType = rhizome.data.site_type;
    const hasOwnerDomainPromise =
      ownerId && rhizome.data.custom_domain ? hasMembershipFeature(ownerId, 'owner_domain') : Promise.resolve(false);

    const siteLimitPromise =
      ownerId && (siteType === 'blog' || siteType === 'community')
        ? Promise.all([
            hasMembershipFeature(ownerId, 'owner_unlimited_sites'),
            supabaseAdmin
              .from('rhizomes')
              .select('id')
              .eq('owner_id', ownerId)
              .eq('site_type', siteType)
              .order('created_at', { ascending: true })
              .order('id', { ascending: true }),
          ])
        : Promise.resolve(null);

    const chorogonPromise = ownerId
      ? (async () => {
          return await supabaseAdmin
            .from('profile_identities')
            .select('birth_date, birth_date_dummy, identity_verified_at')
            .eq('user_id', ownerId)
            .maybeSingle();
        })()
      : Promise.resolve(null);
    const boardsPromise = (async () => {
      return await supabaseAdmin
        .from('boards')
        .select('id, board_type, board_key, board_label, sort_order, write_permission')
        .eq('site_id', siteId)
        .order('sort_order', { ascending: true });
    })();
    const categoriesPromise =
      siteType === 'blog'
        ? supabaseAdmin.from('board_categories').select('id', { count: 'exact', head: true }).eq('site_id', siteId)
        : Promise.resolve({ count: 0, error: null });
    const seriesPromise = supabaseAdmin
      .from('board_series')
      .select('id', { count: 'exact', head: true })
      .eq('site_id', siteId);
    const communityPromise =
      siteType === 'community'
        ? (async () => {
            return await supabaseAdmin
              .from('communities')
              .select('join_accept_status, join_accept_start_day, join_accept_end_day')
              .eq('site_id', siteId)
              .maybeSingle();
          })()
        : Promise.resolve(null);
    const blogCommunityPromise =
      siteType === 'blog'
        ? Promise.all([
            supabaseAdmin.from('blogs').select('blog_type').eq('site_id', siteId).maybeSingle(),
            supabaseAdmin.from('blog_communities').select('is_enabled').eq('site_id', siteId).maybeSingle(),
          ])
        : Promise.resolve(null);
    const hasShoppingPromise =
      siteType === 'blog' ? getVisibleBlogHomeAds(siteId).then((ads) => ads.length > 0) : Promise.resolve(false);
    const noticeBoardPromise =
      siteType === 'blog'
        ? supabaseAdmin.from('notice_boards').select('board_label, is_enabled').eq('site_id', siteId).maybeSingle()
        : Promise.resolve(null);
    const pagesPromise = Promise.resolve(
      supabaseAdmin
        .from('pages')
        .select('board_id, subject, slug')
        .eq('site_id', siteId)
        .order('sort_order', { ascending: true }),
    );
    const sessionPromise = siteType === 'community' ? verifySession({ siteId }) : Promise.resolve(null);
    sessionPromise.catch(() => undefined);
    const privateBoardPromise =
      siteType === 'community'
        ? (async () => {
            const session = await getSessionClaims();
            if (!session?.userId) return { data: null, error: null };

            const stigmaResult = await supabaseAdmin
              .from('stigmas')
              .select('id')
              .eq('user_id', session.userId)
              .maybeSingle();
            if (stigmaResult.error || !stigmaResult.data) return { data: null, error: stigmaResult.error };

            const membershipResult = await supabaseAdmin
              .from('rhizome_stigmas')
              .select('id')
              .eq('site_id', siteId)
              .eq('user_id', stigmaResult.data.id)
              .maybeSingle();
            if (membershipResult.error || !membershipResult.data) return { data: null, error: membershipResult.error };

            return await supabaseAdmin.from('private_boards').select('board_label').eq('site_id', siteId).maybeSingle();
          })()
        : Promise.resolve(null);

    const [
      chorogonRes,
      boardsRes,
      categoriesRes,
      seriesRes,
      communityRes,
      privateBoardRes,
      siteLimitResult,
      hasOwnerDomainFeature,
      blogCommunityResult,
      hasShopping,
      noticeBoardResult,
    ] = await Promise.all([
      chorogonPromise,
      boardsPromise,
      categoriesPromise,
      seriesPromise,
      communityPromise,
      privateBoardPromise,
      siteLimitPromise,
      hasOwnerDomainPromise,
      blogCommunityPromise,
      hasShoppingPromise,
      noticeBoardPromise,
    ]);

    const [blogResult, blogCommunityConfigResult] = blogCommunityResult ?? [null, null];

    const [hasUnlimitedSites, ownerSitesResult] = siteLimitResult ?? [false, null];
    const ownerSiteIds = ownerSitesResult?.data?.map((site) => site.id) ?? [];
    const isMembershipSuspended = !hasUnlimitedSites && ownerSiteIds.indexOf(siteId) > 0;

    let purchaseAvailable = false;
    if (chorogonRes && !chorogonRes.error && chorogonRes.data?.identity_verified_at) {
      const birthDate = getChorogonBirthDate(chorogonRes.data);
      purchaseAvailable = isAdult(birthDate);
    }

    if (boardsRes?.error) {
      return Response.json({ error: '메뉴 설정을 불러오지 못했습니다.' }, { status: 500 });
    }

    const session = await sessionPromise;
    const boardRows =
      siteType === 'community' && session
        ? await getVisibleCommunityBoards(siteName, session.case, (boardsRes?.data ?? []) as BoardRow[])
        : ((boardsRes?.data ?? []) as BoardRow[]);
    const pageBoardIds = boardRows.filter((board) => board.board_type === 'page').map((board) => board.id);
    const pageSubjectMap = new Map<string, string>();
    const pageSlugMap = new Map<string, string>();

    if (pageBoardIds.length > 0) {
      const pages = await pagesPromise;
      const pageBoardIdSet = new Set(pageBoardIds);

      if (!pages.error) {
        for (const page of (pages.data ?? []).filter((item) => pageBoardIdSet.has(item.board_id))) {
          if (!pageSubjectMap.has(page.board_id)) {
            pageSubjectMap.set(page.board_id, page.subject ?? '');
          }
          if (!pageSlugMap.has(page.board_id)) {
            pageSlugMap.set(page.board_id, page.slug ?? '');
          }
        }
      }
    }

    let joinAcceptStatus: string | null = null;
    let joinAcceptStartDay: string | null = null;
    let joinAcceptEndDay: string | null = null;

    if (communityRes && !communityRes.error && communityRes.data) {
      joinAcceptStatus = communityRes.data.join_accept_status;
      joinAcceptStartDay = communityRes.data.join_accept_start_day;
      joinAcceptEndDay = communityRes.data.join_accept_end_day;
    }

    return Response.json({
      siteInfo: {
        site_key: rhizome.data.site_key,
        custom_domain: rhizome.data.custom_domain,
        has_owner_domain_feature: hasOwnerDomainFeature,
        site_type: rhizome.data.site_type,
        site_label: rhizome.data.site_label,
        visibility_type: rhizome.data.visibility_type,
        is_shutdown: rhizome.data.is_shutdown,
        is_blocked: rhizome.data.is_blocked,
        is_closed: rhizome.data.is_closed,
        is_membership_suspended: isMembershipSuspended,
        purchase_available: purchaseAvailable,
        join_accept_status: joinAcceptStatus,
        join_accept_start_day: joinAcceptStartDay,
        join_accept_end_day: joinAcceptEndDay,
        has_categories: !categoriesRes.error && Number(categoriesRes.count ?? 0) > 0,
        has_series: !seriesRes.error && Number(seriesRes.count ?? 0) > 0,
        blog_type: blogResult?.data?.blog_type ?? null,
        is_blog_community_enabled: blogCommunityConfigResult?.data?.is_enabled === true,
        has_shopping: hasShopping,
        // 공지: 1인 블로그 + 활성화일 때만 메뉴 이름 전달
        notice_label:
          isPersonalBlogType(blogResult?.data?.blog_type) && noticeBoardResult?.data?.is_enabled === true
            ? noticeBoardResult.data.board_label
            : null,
      },
      menus: boardRows.map((board) => ({
        id: board.id,
        board_type: board.board_type,
        board_label: board.board_label,
        display_label:
          board.board_type === 'blog'
            ? board.board_label
            : board.board_type === 'page'
              ? pageSubjectMap.get(board.id)
              : board.board_label,
        slug: board.board_type === 'page' ? `p/${pageSlugMap.get(board.id)}` : board.board_key,
        sort_order: board.sort_order,
        is_renameable: board.board_type === 'blog',
      })),
      privateBoard: privateBoardRes?.data ? { label: privateBoardRes.data.board_label } : null,
    });
  } catch (unknownError) {
    if (unknownError instanceof Error) {
      return Response.json({ error: unknownError.message || '사이트 정보를 불러오지 못했습니다.' }, { status: 500 });
    }
    return Response.json({ error: '사이트 정보를 불러오지 못했습니다.' }, { status: 500 });
  }
}
