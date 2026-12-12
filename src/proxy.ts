import { type NextRequest, NextResponse } from 'next/server';
import { getSupabaseAuthHealth, isSupabaseAuthOutage } from '@/lib/auth/health.server';
import {
  getReadSecurityState,
  getSecurityState,
  SECURITY_CHECK_REQUIRED_CODE,
  type SecurityState,
  SETTINGS_CHECK_REQUIRED_CODE,
} from '@/lib/auth/securityCheck.server';
import { getClientLocation } from '@/lib/clientRequest';
import { updateSession } from '@/lib/session/server';
import { getNeedsSocialSignUp, getSiteMemberState, getStigmaByUserId } from '@/lib/session/siteMember.server';
import { getSiteRoutingInfo } from '@/lib/site/siteState.server';
import { normalizeText } from '@/lib/utils';

type CommunityManageRole =
  'owner' | 'community-manager' | 'board-manager' | 'board-general-manager' | 'board-assistant-manager';

type CommunityManageLevel = CommunityManageRole | 'member';

type SessionRouteResult = {
  ok: boolean;
  allow?: boolean;
  redirectTo?: string | null;
  role?: string | null;
  siteType?: string | null;
  communityRoles?: CommunityManageRole[];
  managedBoardKeys?: string[];
  siteRole?: string | null;
  invite?: boolean;
  inviteHref?: string | null;
  isRejoin?: boolean;
  needsSocialSignUp?: boolean;
  handleName?: string | null;
  hasAffettoMyPosts?: boolean;
  hasCreatorLounge?: boolean;
  hasCreatorPosts?: boolean;
  hasOwnerLounge?: boolean;
  feature?: { canUse?: boolean };
};

type RhizomeStateResult = {
  siteInfo?: {
    site_key?: string | null;
    custom_domain?: string | null;
    has_owner_domain_feature?: boolean | null;
    visibility_type?: string | null;
    is_shutdown?: boolean | null;
    is_blocked?: boolean | null;
    is_closed?: boolean | null;
    is_membership_suspended?: boolean | null;
    site_type?: string | null;
    join_accept_status?: string | null;
    join_accept_start_day?: string | null;
    join_accept_end_day?: string | null;
    has_categories?: boolean;
    has_series?: boolean;
    blog_type?: string | null;
    is_blog_community_enabled?: boolean;
  };
};

const SETTINGS_API_PATHS = [
  '/api/info/general/user',
  '/api/info/advanced/user/edit',
  '/api/attachment/add/avatar/user',
  '/api/attachment/delete/avatar/user',
  '/api/auth/default-login-method',
  '/api/auth/mfa/recovery-code',
  '/api/auth/password/change',
  '/api/auth/access-logs',
  '/api/auth/security-pin',
  '/api/notifications/email/password-reset',
];

const BLOCKED_COUNTRIES = new Set(['SO', 'AF', 'YE', 'LY', 'SD', 'HT', 'ML', 'IQ', 'IR', 'UA', 'VE', 'KP']);

const SECURITY_CHECK_EXEMPT_API_PATHS = ['/api/auth/security-check', '/api/auth/health'];

const SIGN_IN_FLOW_API_PATHS = ['/api/auth/social', '/api/auth/social/check', '/api/auth/recovery-email'];

function isSettingsApiRequest(pathname: string, method: string) {
  if (pathname === '/api/account/withdrawal') {
    return method === 'POST';
  }

  return SETTINGS_API_PATHS.includes(pathname);
}

function securityJsonResponse(status: number, error: string, code: string) {
  return NextResponse.json({ error, code }, { status, headers: { 'Cache-Control': 'no-store, max-age=0' } });
}

function signOutRevokedRequest(request: NextRequest, isApiRequest: boolean) {
  const response = isApiRequest
    ? securityJsonResponse(401, '로그인 정보가 만료되었습니다. 다시 로그인해 주세요.', 'session_revoked')
    : NextResponse.redirect(new URL('/auth/sign-in', request.url));

  request.cookies
    .getAll()
    .filter((cookieItem) => cookieItem.name.includes('-auth-token'))
    .forEach((cookieItem) => response.cookies.delete(cookieItem.name));

  return response;
}

function isJoinClosed(
  joinAcceptStatus: string | null | undefined,
  joinAcceptStartDay: string | null | undefined,
  joinAcceptEndDay: string | null | undefined,
) {
  const normalizedStatus = normalizeText(joinAcceptStatus);

  if (normalizedStatus === 'disabled') {
    return true;
  }

  if (normalizedStatus === 'period') {
    const startDay = normalizeText(joinAcceptStartDay);
    const endDay = normalizeText(joinAcceptEndDay);
    const today = new Date();
    const todayValue = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, '0')}-${String(
      today.getDate(),
    ).padStart(2, '0')}`;

    if (startDay && endDay && todayValue >= startDay && todayValue <= endDay) {
      return true;
    }
  }

  return false;
}

function isManagePath(pathname: string) {
  if (pathname.startsWith('/api')) {
    return false;
  }

  const segments = pathname.split('/').filter(Boolean);

  return segments.length >= 2 && segments[1] === 'manage';
}

function isPrivateBoardPath(pathname: string) {
  if (pathname.startsWith('/api')) {
    return false;
  }

  const segments = pathname.split('/').filter(Boolean);

  return segments.length >= 2 && segments[1] === 'private';
}

function isBlogCommunityPath(pathname: string, siteName: string) {
  return pathname === `/${siteName}/community-on-blog` || pathname.startsWith(`/${siteName}/community-on-blog/`);
}

function isBlogCommunityManagePath(pathname: string, siteName: string) {
  return (
    pathname === `/${siteName}/manage/community-on-blog` ||
    pathname.startsWith(`/${siteName}/manage/community-on-blog/`)
  );
}

function isJoinPath(pathname: string) {
  if (pathname.startsWith('/api')) {
    return false;
  }

  const segments = pathname.split('/').filter(Boolean);

  return segments.length === 2 && segments[1] === 'join';
}

function isRejoinPath(pathname: string) {
  if (pathname.startsWith('/api')) {
    return false;
  }

  const segments = pathname.split('/').filter(Boolean);

  return segments.length === 2 && segments[1] === 'rejoin';
}

function getSiteNameFromPath(pathname: string) {
  const segments = pathname.split('/').filter(Boolean);

  return segments[0] ?? '';
}

function isReservedRootPath(pathname: string) {
  const firstSegment = pathname.split('/').filter(Boolean)[0] ?? '';

  return (
    firstSegment === '' ||
    firstSegment === '_next' ||
    firstSegment === 'favicon.ico' ||
    firstSegment === 'broken-image.jpg' ||
    firstSegment === 'avatar.png' ||
    firstSegment === '.well-known' ||
    firstSegment === 'auth' ||
    firstSegment === 'settings' ||
    firstSegment === 'new' ||
    firstSegment === 'concierge' ||
    firstSegment === 'about' ||
    firstSegment === 'hub' ||
    firstSegment === 'lounge' ||
    firstSegment === 'user' ||
    firstSegment === 'dummy.webp' ||
    firstSegment === 'together.webp' ||
    firstSegment === 'velhub_branding.pdf' ||
    firstSegment === 'velhub_partnership.pdf' ||
    firstSegment === 'velhub_streamer.pdf' ||
    firstSegment === 'velhub_membership.pdf' ||
    firstSegment === 'favicon' ||
    firstSegment === 'memberships' ||
    firstSegment === 'creator' ||
    firstSegment === 'forbidden'
  );
}

function isSitePath(pathname: string) {
  if (pathname.startsWith('/api')) {
    return false;
  }

  if (isReservedRootPath(pathname)) {
    return false;
  }

  return pathname.startsWith('/');
}

function getRequestHostname(request: NextRequest) {
  const forwardedHost = normalizeText(request.headers.get('x-forwarded-host')).split(',')[0]?.trim();
  const host = forwardedHost || normalizeText(request.headers.get('host'));

  return host.replace(/:\d+$/, '').toLowerCase();
}

function isCustomDomainHostname(hostname: string) {
  return (
    Boolean(hostname) &&
    hostname !== 'localhost' &&
    hostname !== '127.0.0.1' &&
    !hostname.endsWith('.localhost') &&
    !hostname.endsWith('.vercel.app') &&
    hostname !== 'velhub.kr' &&
    hostname !== 'www.velhub.kr' &&
    hostname !== 'velhub.xyz' &&
    hostname !== 'www.velhub.xyz'
  );
}

function isInvitePath(pathname: string) {
  const segments = pathname.split('/').filter(Boolean);

  return segments.length >= 3 && (segments[1] === 'invite-blog' || segments[1] === 'invite-community');
}

function isInviteOnlyPath(pathname: string, siteName: string) {
  return pathname === `/${siteName}/invite-only`;
}

function isSiteStatusPath(pathname: string, siteName: string) {
  return (
    pathname === `/${siteName}/unpaid` ||
    pathname === `/${siteName}/blocking` ||
    pathname === `/${siteName}/suspended` ||
    pathname === `/${siteName}/closed`
  );
}

function isMemberStatusPath(pathname: string, siteName: string) {
  return pathname === `/${siteName}/block` || pathname === `/${siteName}/ban` || pathname === `/${siteName}/kick`;
}

function startsWithAny(pathname: string, paths: string[]) {
  return paths.some((path) => pathname.startsWith(path));
}

function isCommunityManagerRestrictedPath(pathname: string, siteName: string) {
  return startsWithAny(pathname, [
    `/${siteName}/manage/team`,
    `/${siteName}/manage/design/blog`,
    `/${siteName}/manage/invite-blog`,
  ]);
}

function isBlogManagerRestrictedPath(pathname: string, siteName: string) {
  return (
    startsWithAny(pathname, [
      `/${siteName}/manage/join`,
      `/${siteName}/manage/members`,
      `/${siteName}/manage/design/community`,
    ]) || pathname.startsWith(`/${siteName}/manage/contents/posts/c/`)
  );
}

function isCommunityBoardRoleRestrictedPath(pathname: string, siteName: string) {
  return startsWithAny(pathname, [
    `/${siteName}/manage/settings`,
    `/${siteName}/manage/join`,
    `/${siteName}/manage/members`,
    `/${siteName}/manage/reports`,
    `/${siteName}/manage/design`,
    `/${siteName}/manage/payments`,
    `/${siteName}/manage/stats`,
  ]);
}

function isCommunityAssignedBoardManagerRestrictedPath(pathname: string, siteName: string, managedBoardKeys: string[]) {
  if (
    isCommunityBoardRoleRestrictedPath(pathname, siteName) ||
    pathname.startsWith(`/${siteName}/manage/contents/pages`)
  ) {
    return true;
  }

  const boardPathPrefix = `/${siteName}/manage/contents/posts/c/`;

  if (!pathname.startsWith(boardPathPrefix)) {
    return false;
  }

  const boardName = pathname.slice(boardPathPrefix.length).split('/').filter(Boolean)[0] ?? '';

  return !boardName || boardName === 'new' || !managedBoardKeys.includes(boardName);
}

function isCommunityGeneralRoleRestrictedPath(pathname: string, siteName: string) {
  return pathname.startsWith(`/${siteName}/manage/contents/posts/c/new`);
}

function isCommunityAssistantRoleRestrictedPath(pathname: string, siteName: string) {
  const segments = pathname.split('/').filter(Boolean);

  const isBoardEditPath =
    pathname.startsWith(`/${siteName}/manage/contents/posts/c/`) && Boolean(segments[5]) && segments[6] === 'edit';

  return (
    isBoardEditPath ||
    startsWithAny(pathname, [`/${siteName}/manage/contents/posts/category`]) ||
    (pathname.startsWith(`/${siteName}/manage/contents/posts/c/`) && segments[6] === 'series')
  );
}

function isBlogMemberRestrictedPath(pathname: string, siteName: string) {
  const segments = pathname.split('/').filter(Boolean);

  const isPageEditPath =
    pathname.startsWith(`/${siteName}/manage/contents/pages/`) && Boolean(segments[4]) && segments[5] === 'edit';

  return (
    isPageEditPath ||
    startsWithAny(pathname, [
      `/${siteName}/manage/design`,
      `/${siteName}/manage/invite-blog`,
      `/${siteName}/manage/join`,
      `/${siteName}/manage/members`,
      `/${siteName}/manage/payments`,
      `/${siteName}/manage/reports`,
      `/${siteName}/manage/settings`,
      `/${siteName}/manage/stats`,
      `/${siteName}/manage/team`,
      `/${siteName}/manage/contents/pages/new`,
      `/${siteName}/manage/contents/posts/c`,
      `/${siteName}/manage/contents/posts/series`,
      `/${siteName}/manage/contents/posts/category`,
    ])
  );
}

function getCommunityManageLevel(
  baseRole: string | null | undefined,
  communityRoles: CommunityManageRole[],
): CommunityManageLevel {
  if (baseRole === 'owner' || communityRoles.includes('owner')) {
    return 'owner';
  }

  if (communityRoles.includes('community-manager')) {
    return 'community-manager';
  }

  if (communityRoles.includes('board-manager')) {
    return 'board-manager';
  }

  if (communityRoles.includes('board-general-manager')) {
    return 'board-general-manager';
  }

  if (communityRoles.includes('board-assistant-manager')) {
    return 'board-assistant-manager';
  }

  return 'member';
}

function getManageRedirectPath({
  pathname,
  siteName,
  siteType,
  baseRole,
  communityRoles,
  managedBoardKeys,
}: {
  pathname: string;
  siteName: string;
  siteType: string | null | undefined;
  baseRole: string | null | undefined;
  communityRoles: CommunityManageRole[];
  managedBoardKeys: string[];
}) {
  if (baseRole === 'admin') {
    return null;
  }

  if (siteType === 'blog') {
    if ((baseRole === 'owner' || baseRole === 'manager') && isBlogManagerRestrictedPath(pathname, siteName)) {
      return `/${siteName}/manage`;
    }

    if (baseRole === 'member' && isBlogMemberRestrictedPath(pathname, siteName)) {
      return `/${siteName}`;
    }

    if (baseRole !== 'owner' && baseRole !== 'manager' && baseRole !== 'member') {
      return `/${siteName}`;
    }

    return null;
  }

  if (siteType === 'community') {
    const manageLevel = getCommunityManageLevel(baseRole, communityRoles);

    if (
      (manageLevel === 'owner' || manageLevel === 'community-manager') &&
      isCommunityManagerRestrictedPath(pathname, siteName)
    ) {
      return `/${siteName}/manage`;
    }

    if (manageLevel === 'board-manager' && isCommunityBoardRoleRestrictedPath(pathname, siteName)) {
      return `/${siteName}/manage`;
    }

    if (
      (manageLevel === 'board-general-manager' || manageLevel === 'board-assistant-manager') &&
      isCommunityAssignedBoardManagerRestrictedPath(pathname, siteName, managedBoardKeys)
    ) {
      return `/${siteName}/manage/contents/posts`;
    }

    if (
      (manageLevel === 'board-general-manager' || manageLevel === 'board-assistant-manager') &&
      isCommunityGeneralRoleRestrictedPath(pathname, siteName)
    ) {
      return `/${siteName}/manage`;
    }

    if (manageLevel === 'board-assistant-manager' && isCommunityAssistantRoleRestrictedPath(pathname, siteName)) {
      return `/${siteName}/manage`;
    }

    if (manageLevel === 'member') {
      return `/${siteName}`;
    }

    return null;
  }

  return `/${siteName}`;
}

async function fetchSessionRoute(request: NextRequest, pathname: string, query: Record<string, string>) {
  const targetUrl = new URL(pathname, request.url);

  Object.entries(query).forEach(([key, value]) => {
    targetUrl.searchParams.set(key, value);
  });

  const routeResponse = await fetch(targetUrl, {
    method: 'GET',
    headers: {
      cookie: request.headers.get('cookie') ?? '',
    },
  });

  let result: SessionRouteResult | null = null;

  try {
    result = (await routeResponse.json()) as SessionRouteResult;
  } catch {
    result = null;
  }

  return {
    response: routeResponse,
    result,
  };
}

const siteStateCache = new WeakMap<NextRequest, Map<string, Promise<RhizomeState>>>();
const memberStateCache = new WeakMap<NextRequest, Map<string, Promise<RouteState>>>();

type RouteState = {
  response: { ok: boolean; status: number };
  result: SessionRouteResult | null;
};

type RhizomeState = {
  response: { ok: boolean; status: number };
  result: RhizomeStateResult | null;
};

function getRequestCache<T>(cache: WeakMap<NextRequest, Map<string, Promise<T>>>, request: NextRequest) {
  const existing = cache.get(request);

  if (existing) {
    return existing;
  }

  const created = new Map<string, Promise<T>>();
  cache.set(request, created);

  return created;
}

function fetchRhizomeState(
  request: NextRequest,
  { siteName, customDomain }: { siteName?: string; customDomain?: string },
): Promise<RhizomeState> {
  const cache = getRequestCache(siteStateCache, request);
  const cacheKey = customDomain ? `domain:${customDomain}` : `site:${siteName ?? ''}`;
  const cached = cache.get(cacheKey);

  if (cached) {
    return cached;
  }

  const statePromise = getSiteRoutingInfo({ siteName, customDomain })
    .then((siteInfo) => ({
      response: { ok: Boolean(siteInfo), status: siteInfo ? 200 : 404 },
      result: siteInfo ? { siteInfo } : null,
    }))
    .catch(() => ({ response: { ok: false, status: 500 }, result: null }));

  cache.set(cacheKey, statePromise);

  return statePromise;
}

function fetchMemberState(
  request: NextRequest,
  userId: string | null | undefined,
  siteName: string,
): Promise<RouteState> {
  const cache = getRequestCache(memberStateCache, request);
  const cached = cache.get(siteName);

  if (cached) {
    return cached;
  }

  const statePromise = getStigmaByUserId(userId)
    .then((stigma) => getSiteMemberState(siteName, stigma))
    .then((state) => ({
      response: { ok: state.status >= 200 && state.status < 300, status: state.status },
      result: state.body as SessionRouteResult,
    }))
    .catch(() => ({ response: { ok: false, status: 500 }, result: null }));

  cache.set(siteName, statePromise);

  return statePromise;
}

function rewriteCustomDomainRequest(
  request: NextRequest,
  response: NextResponse,
  pathname: string,
  siteName: string | null,
) {
  if (!siteName) return response;

  const rewriteUrl = request.nextUrl.clone();
  rewriteUrl.pathname = pathname;
  const rewrittenResponse = NextResponse.rewrite(rewriteUrl);

  response.cookies.getAll().forEach((cookie) => rewrittenResponse.cookies.set(cookie));

  return rewrittenResponse;
}

function redirectWithPath(request: NextRequest, pathname: string) {
  const redirectUrl = request.nextUrl.clone();

  redirectUrl.pathname = pathname;
  redirectUrl.search = '';

  return NextResponse.redirect(redirectUrl);
}

function redirectToSignIn(request: NextRequest, nextPathname: string) {
  const redirectUrl = request.nextUrl.clone();

  redirectUrl.pathname = '/auth/sign-in';
  redirectUrl.search = '';
  redirectUrl.searchParams.set('next', `${nextPathname}${request.nextUrl.search}`);

  return NextResponse.redirect(redirectUrl);
}

function getShutdownRedirectPath({
  siteName,
  isSiteOwner,
  isBlocked,
}: {
  siteName: string;
  isSiteOwner: boolean;
  isBlocked: boolean | null | undefined;
}) {
  if (!isSiteOwner) {
    return `/${siteName}/suspended`;
  }

  if (isBlocked === true) {
    return `/${siteName}/blocking`;
  }

  return `/${siteName}/unpaid`;
}

function getSecondaryRedirectPath({
  pathname,
  siteName,
  siteType,
}: {
  pathname: string;
  siteName: string;
  siteType: string | null | undefined;
}) {
  const contentPostsPath = `/${siteName}/manage/contents/posts`;

  const redirects: Record<string, string> = {
    [`/${siteName}/manage/reports`]: `/${siteName}/manage/reports/boards`,
    [`/${siteName}/manage/join`]: `/${siteName}/manage/join/conditions`,
    [`/${siteName}/manage/members`]: `/${siteName}/manage/members/entirety`,
    [`/${siteName}/manage/stats`]: `/${siteName}/manage/stats/dashboard`,
    [`/${siteName}/manage/team`]: `/${siteName}/manage/team/members`,
    [`/${siteName}/manage/contents`]: contentPostsPath,
    [`/${siteName}/manage/payments/membership`]: `/${siteName}/manage/payments/subscriptions`,
    [`/${siteName}/manage/payments`]: `/${siteName}/manage/payments/donation`,
    [`/${siteName}/manage/settings`]: `/${siteName}/manage/settings/general`,
  };

  if (pathname === `/${siteName}/p`) {
    return siteType === 'community' ? `/${siteName}/board` : `/${siteName}`;
  }

  if (pathname === `/${siteName}/info-blog` && siteType === 'community') {
    return `/${siteName}`;
  }

  if (pathname === `/${siteName}/manage/design`) {
    return siteType === 'community'
      ? `/${siteName}/manage/design/community/home`
      : `/${siteName}/manage/design/blog/fonts`;
  }

  return redirects[pathname] ?? null;
}

export async function proxy(request: NextRequest) {
  let pathname = request.nextUrl.pathname;

  if (pathname === '/broken-image.jpg') {
    return new NextResponse(null, { status: 404 });
  }

  if (
    pathname.startsWith('/_next/') ||
    pathname === '/favicon.ico' ||
    pathname.startsWith('/favicon/') ||
    pathname === '/dummy.webp' ||
    pathname === '/together.webp' ||
    pathname === '/velhub_branding.pdf' ||
    pathname === '/velhub_partnership.pdf' ||
    pathname === '/velhub_streamer.pdf' ||
    pathname === '/velhub_membership.pdf'
  ) {
    return NextResponse.next();
  }

  const country = getClientLocation(request.headers).country;

  if (country && BLOCKED_COUNTRIES.has(country)) {
    if (pathname.startsWith('/api')) {
      return NextResponse.json(
        { error: '접근 권한이 없습니다' },
        { status: 403, headers: { 'Cache-Control': 'no-store, max-age=0' } },
      );
    }

    const forbiddenUrl = request.nextUrl.clone();
    forbiddenUrl.pathname = '/forbidden';
    forbiddenUrl.search = '';

    return NextResponse.rewrite(forbiddenUrl, {
      status: 403,
      headers: { 'Cache-Control': 'no-store, max-age=0' },
    });
  }

  const isReadRequest = ['GET', 'HEAD', 'OPTIONS'].includes(request.method);
  const needsAuthHealthCheck = !isReadRequest || pathname === '/auth/sign-in';
  const authHealth = needsAuthHealthCheck ? await getSupabaseAuthHealth() : null;

  if (authHealth && isSupabaseAuthOutage(authHealth) && !isReadRequest && pathname !== '/api/auth/health') {
    return NextResponse.json(
      { error: '현재 인증 서버 장애로 읽기만 가능합니다.' },
      { status: 503, headers: { 'Cache-Control': 'no-store, max-age=0' } },
    );
  }

  const { response, sessionClaims } = await updateSession(request);

  let customDomainSiteName: string | null = null;

  const hostname = getRequestHostname(request);
  const canResolveCustomDomain =
    isCustomDomainHostname(hostname) &&
    !pathname.startsWith('/api') &&
    !pathname.startsWith('/_next') &&
    !pathname.startsWith('/favicon') &&
    !pathname.startsWith('/broken-image.jpg') &&
    !pathname.startsWith('/dummy.webp') &&
    !pathname.startsWith('/together.webp') &&
    !pathname.startsWith('/velhub_branding.pdf') &&
    !pathname.startsWith('/velhub_partnership.pdf') &&
    !pathname.startsWith('/velhub_streamer.pdf') &&
    !pathname.startsWith('/velhub_membership.pdf');

  if (canResolveCustomDomain) {
    const customDomainState = await fetchRhizomeState(request, { customDomain: hostname });
    const siteKey = normalizeText(customDomainState.result?.siteInfo?.site_key).toLowerCase();

    if (
      customDomainState.response.ok &&
      customDomainState.result?.siteInfo?.has_owner_domain_feature === true &&
      siteKey
    ) {
      customDomainSiteName = siteKey;
      pathname = `/${siteKey}${pathname === '/' ? '' : pathname}`;
    }
  }
  const isLoggedIn = Boolean(sessionClaims?.userId);
  const isAal1 = sessionClaims?.authenticationLevel === 'aal1';
  const hasTotp = sessionClaims?.hasTotp === true;

  if (authHealth && isSupabaseAuthOutage(authHealth) && pathname === '/auth/sign-in') {
    return redirectWithPath(request, '/auth/health');
  }

  if (pathname === '/auth/sign-in' || pathname === '/auth/sign-up' || pathname === '/auth') {
    if (isLoggedIn && !(pathname === '/auth/sign-in' && request.nextUrl.searchParams.has('profile'))) {
      return redirectWithPath(request, '/');
    }
  }

  if (pathname === '/auth/verify-2fa') {
    return redirectWithPath(request, '/');
  }

  if (pathname === '/auth/social-sign-up' && !isLoggedIn) {
    return redirectWithPath(request, '/auth/sign-in');
  }

  if (
    isLoggedIn &&
    !pathname.startsWith('/api') &&
    !pathname.startsWith('/_next') &&
    !pathname.startsWith('/favicon.ico') &&
    !pathname.startsWith('/broken-image.jpg') &&
    !pathname.startsWith('/dummy.webp') &&
    !pathname.startsWith('/together.webp') &&
    !pathname.startsWith('/velhub_branding.pdf') &&
    !pathname.startsWith('/velhub_partnership.pdf') &&
    !pathname.startsWith('/velhub_streamer.pdf') &&
    !pathname.startsWith('/velhub_membership.pdf') &&
    !pathname.startsWith('/favicon') &&
    pathname !== '/auth/callback' &&
    pathname !== '/auth/social-sign-up'
  ) {
    const needsSocialSignUp = await getNeedsSocialSignUp(sessionClaims?.userId ?? '').catch(() => false);

    if (needsSocialSignUp) {
      return redirectWithPath(request, '/auth/social-sign-up');
    }
  }

  if (isLoggedIn && isAal1 && hasTotp) {
    if (pathname.startsWith('/api') && !pathname.startsWith('/api/auth')) {
      return new NextResponse(
        JSON.stringify({
          error: '2FA verification required',
        }),
        {
          status: 403,
          headers: {
            'Content-Type': 'application/json',
          },
        },
      );
    }

    return response;
  }

  if (isLoggedIn && !SECURITY_CHECK_EXEMPT_API_PATHS.includes(pathname)) {
    const isApiRequest = pathname.startsWith('/api');
    const isSettingsApi = isApiRequest && isSettingsApiRequest(pathname, request.method);
    let securityState: SecurityState | null = null;

    try {
      securityState =
        isApiRequest && isReadRequest
          ? await getReadSecurityState(sessionClaims, isSettingsApi)
          : await getSecurityState(sessionClaims, request.headers);
    } catch (error) {
      console.error('[proxy] security state error', error);
    }

    if (securityState?.revoked) {
      return signOutRevokedRequest(request, isApiRequest);
    }

    if (
      isApiRequest &&
      !isReadRequest &&
      !SIGN_IN_FLOW_API_PATHS.includes(pathname) &&
      securityState?.needsAccessCheck
    ) {
      return securityJsonResponse(403, '본인 확인 후 다시 시도해 주세요.', SECURITY_CHECK_REQUIRED_CODE);
    }

    if (isSettingsApi && !securityState?.isSettingsVerified) {
      return securityJsonResponse(403, '본인 확인 후 다시 시도해 주세요.', SETTINGS_CHECK_REQUIRED_CODE);
    }
  }

  if (pathname.startsWith('/user/settings')) {
    if (!isLoggedIn) {
      return redirectWithPath(request, '/auth/sign-in');
    }

    const membershipCheck = await fetchSessionRoute(request, '/api/session/membership', {});
    if (!membershipCheck.response.ok || !membershipCheck.result?.ok) {
      return redirectWithPath(request, '/hub');
    }

    return response;
  }

  if (pathname.startsWith('/creator/settings')) {
    if (!isLoggedIn) {
      return redirectWithPath(request, '/auth/sign-in');
    }

    const authorCheck = await fetchSessionRoute(request, '/api/session/author', {});
    if (!authorCheck.response.ok || !authorCheck.result?.ok) {
      return redirectWithPath(request, '/');
    }

    return response;
  }

  if (pathname === '/user') {
    if (!isLoggedIn) return redirectWithPath(request, '/auth/sign-in');

    const status = await fetchSessionRoute(request, '/api/session/library-status', {});
    if (!status.response.ok || !status.result?.ok) return redirectWithPath(request, '/');

    if (!status.result.hasAffettoMyPosts) return redirectWithPath(request, '/');
    if (!status.result.handleName) return redirectWithPath(request, '/user/settings');
    return redirectWithPath(request, `/user/${status.result.handleName}`);
  }

  if (
    pathname.startsWith('/settings') ||
    pathname.startsWith('/new') ||
    pathname.startsWith('/hub') ||
    pathname.startsWith('/creator') ||
    pathname.startsWith('/memberships') ||
    pathname.startsWith('/user') ||
    pathname.startsWith('/concierge/contact/inquiries') ||
    pathname.startsWith('/concierge/inquiries') ||
    pathname.startsWith('/concierge/rights/inquery') ||
    pathname.startsWith('/concierge/help/inquery') ||
    pathname.startsWith('/concierge/reports')
  ) {
    if (!isLoggedIn) {
      return redirectWithPath(request, '/auth/sign-in');
    }

    return response;
  }

  if (isPrivateBoardPath(pathname) && !isLoggedIn) {
    return redirectToSignIn(request, pathname);
  }

  if (isSitePath(pathname)) {
    const siteName = getSiteNameFromPath(pathname).trim().toLowerCase();
    const rhizomeState = await fetchRhizomeState(request, { siteName });

    if (rhizomeState.response.ok && rhizomeState.result?.siteInfo?.is_closed === true) {
      const closedPath = `/${siteName}/closed`;

      if (pathname !== closedPath) {
        return redirectWithPath(request, closedPath);
      }

      return rewriteCustomDomainRequest(request, response, pathname, customDomainSiteName);
    }

    if (rhizomeState.response.ok && rhizomeState.result?.siteInfo?.is_membership_suspended === true) {
      const suspendedPath = `/${siteName}/suspended`;

      if (pathname !== suspendedPath) {
        return redirectWithPath(request, suspendedPath);
      }

      return rewriteCustomDomainRequest(request, response, pathname, customDomainSiteName);
    }

    const siteInfo = rhizomeState.result?.siteInfo;
    const isEmptyCategoryPath = pathname === `/${siteName}/c` && siteInfo?.has_categories === false;
    const isEmptySeriesPath = pathname === `/${siteName}/s` && siteInfo?.has_series === false;

    if (rhizomeState.response.ok && (isEmptyCategoryPath || isEmptySeriesPath)) {
      return redirectWithPath(request, customDomainSiteName ? '/' : `/${siteName}`);
    }

    if (isInvitePath(pathname)) {
      return rewriteCustomDomainRequest(request, response, pathname, customDomainSiteName);
    }

    const member = isLoggedIn
      ? await fetchMemberState(request, sessionClaims?.userId, siteName)
      : { response: { status: 401, ok: false }, result: null };

    const isRejoin = member.result?.isRejoin === true;

    if (siteName) {
      if (rhizomeState.response.ok && rhizomeState.result?.siteInfo) {
        if (
          rhizomeState.result.siteInfo.visibility_type === 'private' &&
          !isSiteStatusPath(pathname, siteName) &&
          !isMemberStatusPath(pathname, siteName) &&
          !isRejoin
        ) {
          if (isInviteOnlyPath(pathname, siteName)) {
            return rewriteCustomDomainRequest(request, response, pathname, customDomainSiteName);
          }

          if (!isLoggedIn) {
            return redirectWithPath(request, `/${siteName}/invite-only`);
          }

          const member = await fetchMemberState(request, sessionClaims?.userId, siteName);

          if (member.response.ok && member.result?.ok) {
            return rewriteCustomDomainRequest(request, response, pathname, customDomainSiteName);
          }

          const header = await fetchSessionRoute(request, '/api/header/site', {
            siteName,
          });

          const inviteHref = header.result?.inviteHref ?? null;

          if (header.response.ok && header.result?.invite && inviteHref) {
            return redirectWithPath(request, inviteHref);
          }

          return redirectWithPath(request, `/${siteName}/invite-only`);
        }

        const isStatusPath = isSiteStatusPath(pathname, siteName);

        if (rhizomeState.result.siteInfo.is_shutdown !== true) {
          if (isStatusPath) {
            return redirectWithPath(request, `/${siteName}`);
          }
        } else {
          let isSiteOwner = false;

          if (isLoggedIn) {
            const staff = await fetchSessionRoute(request, '/api/session/staff', { siteName });

            isSiteOwner = staff.response.ok && (staff.result?.role === 'owner' || staff.result?.role === 'admin');
          }

          if (!(
            isSiteOwner &&
            (rhizomeState.result.siteInfo.is_blocked === null || rhizomeState.result.siteInfo.is_blocked === false) &&
            isManagePath(pathname)
          )) {
            const redirectPath = getShutdownRedirectPath({
              siteName,
              isSiteOwner,
              isBlocked: rhizomeState.result.siteInfo.is_blocked,
            });

            if (pathname !== redirectPath) {
              return redirectWithPath(request, redirectPath);
            }

            return rewriteCustomDomainRequest(request, response, pathname, customDomainSiteName);
          }
        }
      }
      const isMemberStatus = isMemberStatusPath(pathname, siteName);

      if (isLoggedIn) {
        const member = await fetchMemberState(request, sessionClaims?.userId, siteName);

        const memberRedirectTo = member.result?.redirectTo ?? null;

        const hasMemberStatusRedirect =
          memberRedirectTo === `/${siteName}/block` ||
          memberRedirectTo === `/${siteName}/ban` ||
          memberRedirectTo === `/${siteName}/kick`;

        const shouldAllowRejoin = isRejoinPath(pathname) && isRejoin;

        if (hasMemberStatusRedirect && !shouldAllowRejoin) {
          if (pathname !== memberRedirectTo) {
            return redirectWithPath(request, memberRedirectTo);
          }

          return rewriteCustomDomainRequest(request, response, pathname, customDomainSiteName);
        }

        if (isMemberStatus) {
          return redirectWithPath(request, `/${siteName}`);
        }
      } else if (isMemberStatus) {
        return redirectWithPath(request, '/auth/sign-in');
      }
    }
  }

  if (isManagePath(pathname)) {
    if (!isLoggedIn) {
      return redirectWithPath(request, '/auth/sign-in');
    }

    const siteName = getSiteNameFromPath(pathname).trim().toLowerCase();

    if (!siteName) {
      return redirectWithPath(request, '/');
    }

    const member = await fetchMemberState(request, sessionClaims?.userId, siteName);

    if (member.response.status === 401) {
      return redirectWithPath(request, '/auth/sign-in');
    }

    if (!member.response.ok || !member.result?.ok) {
      return redirectWithPath(request, `/${siteName}`);
    }

    const redirectPath = getManageRedirectPath({
      pathname,
      siteName,
      siteType: member.result.siteType,
      baseRole: member.result.role,
      communityRoles: member.result.communityRoles ?? [],
      managedBoardKeys: member.result.managedBoardKeys ?? [],
    });

    if (redirectPath && pathname !== redirectPath) {
      return redirectWithPath(request, redirectPath);
    }

    if (isBlogCommunityManagePath(pathname, siteName)) {
      const rhizomeState = await fetchRhizomeState(request, { siteName });
      const siteInfo = rhizomeState.result?.siteInfo;
      if (siteInfo?.site_type !== 'blog' || siteInfo.blog_type === 'team') {
        return redirectWithPath(request, `/${siteName}/manage`);
      }
    }
  }

  if (isJoinPath(pathname) || isRejoinPath(pathname)) {
    const siteName = getSiteNameFromPath(pathname).trim().toLowerCase();

    if (!siteName) {
      return redirectWithPath(request, '/');
    }

    const rhizomeState = await fetchRhizomeState(request, { siteName });

    if (!rhizomeState.response.ok || !rhizomeState.result?.siteInfo) {
      return redirectWithPath(request, '/');
    }

    if (rhizomeState.result.siteInfo.site_type !== 'community') {
      return redirectWithPath(request, `/${siteName}`);
    }

    if (isJoinPath(pathname)) {
      if (
        isJoinClosed(
          rhizomeState.result.siteInfo.join_accept_status,
          rhizomeState.result.siteInfo.join_accept_start_day,
          rhizomeState.result.siteInfo.join_accept_end_day,
        )
      ) {
        return redirectWithPath(request, `/${siteName}`);
      }
    }

    if (!isLoggedIn) {
      return redirectWithPath(request, '/auth/sign-in');
    }

    const member = await fetchMemberState(request, sessionClaims?.userId, siteName);

    if (member.response.status === 401) {
      return redirectWithPath(request, '/auth/sign-in');
    }

    const isRejoin = member.result?.isRejoin === true;

    if (isRejoinPath(pathname)) {
      if (!isRejoin) {
        return redirectWithPath(request, `/${siteName}`);
      }

      return rewriteCustomDomainRequest(request, response, pathname, customDomainSiteName);
    }

    if (isRejoin) {
      return redirectWithPath(request, `/${siteName}/rejoin`);
    }

    if (member.response.ok) {
      return redirectWithPath(request, `/${siteName}`);
    }

    return rewriteCustomDomainRequest(request, response, pathname, customDomainSiteName);
  }

  if (isSitePath(pathname)) {
    const siteName = getSiteNameFromPath(pathname).trim().toLowerCase();

    if (siteName) {
      const rhizomeState = await fetchRhizomeState(request, { siteName });
      const siteInfo = rhizomeState.result?.siteInfo;
      if (
        isBlogCommunityPath(pathname, siteName) &&
        (siteInfo?.site_type !== 'blog' || siteInfo.blog_type === 'team' || siteInfo.is_blog_community_enabled !== true)
      ) {
        return redirectWithPath(request, `/${siteName}`);
      }
      if (isBlogCommunityPath(pathname, siteName)) {
        const communityAccess = await fetchSessionRoute(request, `/api/site/${siteName}/community-on-blog`, {
          summary: '1',
        });
        if (!communityAccess.response.ok || communityAccess.result?.feature?.canUse !== true) {
          return redirectWithPath(request, `/${siteName}`);
        }
      }
      const redirectPath = getSecondaryRedirectPath({
        pathname,
        siteName,
        siteType: siteInfo?.site_type,
      });

      if (rhizomeState.response.ok && redirectPath && pathname !== redirectPath) {
        return redirectWithPath(request, redirectPath);
      }
    }
  }

  return rewriteCustomDomainRequest(request, response, pathname, customDomainSiteName);
}
