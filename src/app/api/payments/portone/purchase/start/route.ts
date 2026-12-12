import { NextRequest } from 'next/server';
import { getSupabaseAdmin } from '@/lib/clients/supabase';
import { isAtLeast14 } from '@/lib/identity/age';
import { getChorogonBirthDate } from '@/lib/identity/chorogon';
import { getPaymentCustomerName, getPaymentCustomerPhone, getPaymentCustomerRealName } from '@/lib/payments/customer';
import { enforceMinorPaymentControl } from '@/lib/payments/minorPaymentControl';
import { createPaymentOrderNo } from '@/lib/payments/orderNo';
import { createPaymentOrder } from '@/lib/payments/paymentOrder';
import { createPortOnePaymentKey, getPortOneKpnGeneralChannelKey, getPortOneStoreId } from '@/lib/payments/portone';
import {
  PAYMENT_STATUS,
  PAYMENT_TARGET_TYPE,
  PAYMENT_TYPE,
  SUBSCRIPTION_STATUS,
  SUBSCRIPTION_TYPE,
} from '@/lib/payments/types';
import verifySession from '@/lib/session/verifySession';
import { normalizeText } from '@/lib/utils';

type SupabaseAdminClient = ReturnType<typeof getSupabaseAdmin>;

type PostPurchaseStartBody = {
  siteName?: string;
  boardName?: string;
  contentId?: string;
  successUrl?: string;
  failUrl?: string;
  guardianIdentityVerificationId?: string;
};

type SiteRow = {
  id: string;
  site_key: string;
  site_label: string;
  site_type: string;
  is_shutdown: boolean;
};

type BoardRow = {
  id: string;
  board_key: string;
  board_label: string;
  board_type: string;
};

type PostRow = {
  id: string;
  slug: number;
  subject: string;
  site_id: string;
  board_id: string;
  user_id: string;
  series_id: string;
  published_status: string;
  is_closed: boolean;
};

type SeriesRow = {
  id: string;
  is_subscription: boolean | null;
};

type SubscriptionSettingRow = {
  id: string;
  price: number;
  is_enabled: boolean;
};

type ExistingPaymentRow = {
  id: string;
};

function isNumericSlug(value: string) {
  return /^\d+$/.test(value);
}

function getPostPurchasePrice(seriesSubscriptionPrice: number) {
  return Math.floor((seriesSubscriptionPrice * 27) / 100 / 1000) * 1000;
}

function getSafeRedirectUrl(request: NextRequest, url: string | undefined) {
  if (!url) {
    throw new Error('이동할 주소가 없습니다.');
  }

  const parsedUrl = new URL(url, request.nextUrl.origin);

  if (parsedUrl.origin !== request.nextUrl.origin) {
    throw new Error('이동할 주소가 올바르지 않습니다.');
  }

  return parsedUrl;
}

async function hasActiveSubscription({
  supabaseAdmin,
  stigmaId,
  targetType,
  targetId,
  subscriptionType,
}: {
  supabaseAdmin: SupabaseAdminClient;
  stigmaId: string;
  targetType: string;
  targetId: string;
  subscriptionType: string;
}) {
  const subscriptionResult = await supabaseAdmin
    .from('subscriptions')
    .select('id')
    .eq('subscriber_user_id', stigmaId)
    .eq('target_type', targetType)
    .eq('target_id', targetId)
    .eq('subscription_type', subscriptionType)
    .in('status', [SUBSCRIPTION_STATUS.TRIALING, SUBSCRIPTION_STATUS.ACTIVE, SUBSCRIPTION_STATUS.PAST_DUE])
    .is('expired_at', null)
    .order('created_at', { ascending: false })
    .limit(1);

  if (subscriptionResult.error) {
    throw new Error('구독 상태를 확인하지 못했습니다.');
  }

  return (subscriptionResult.data ?? []).length > 0;
}

async function getPurchaseTarget({
  siteName,
  boardName,
  contentId,
}: {
  siteName: string;
  boardName: string;
  contentId: string;
}) {
  const supabaseAdmin = getSupabaseAdmin();

  const siteResult = await supabaseAdmin
    .from('rhizomes')
    .select('id, site_key, site_label, site_type, is_shutdown')
    .eq('site_key', siteName)
    .maybeSingle();

  if (siteResult.error) {
    throw new Error('사이트 정보를 불러오지 못했습니다.');
  }

  if (!siteResult.data) {
    throw new Error('사이트 정보를 찾을 수 없습니다.');
  }

  const site = siteResult.data as SiteRow;

  if (site.is_shutdown) {
    throw new Error('현재 구매할 수 없는 사이트입니다.');
  }

  const boardResult = await supabaseAdmin
    .from('boards')
    .select('id, board_key, board_label, board_type')
    .eq('site_id', site.id)
    .eq('board_key', boardName)
    .maybeSingle();

  if (boardResult.error) {
    throw new Error('게시판 정보를 불러오지 못했습니다.');
  }

  if (!boardResult.data) {
    throw new Error('게시판 정보를 찾을 수 없습니다.');
  }

  const board = boardResult.data as BoardRow;

  if (site.site_type === 'community' && !['basic', 'gallery'].includes(board.board_type)) {
    throw new Error('일반 또는 갤러리 게시판의 연재 글만 구매할 수 있습니다.');
  }

  if (!contentId || !isNumericSlug(contentId)) {
    throw new Error('contentId가 유효하지 않습니다.');
  }

  const postResult = await supabaseAdmin
    .from('posts')
    .select('id, slug, subject, site_id, board_id, user_id, series_id, published_status, is_closed')
    .eq('site_id', site.id)
    .eq('board_id', board.id)
    .eq('slug', contentId)
    .maybeSingle();

  if (postResult.error) {
    throw new Error('글 정보를 불러오지 못했습니다.');
  }

  if (!postResult.data) {
    throw new Error('글 정보를 찾을 수 없습니다.');
  }

  const post = postResult.data as PostRow;

  if (post.published_status !== 'published') {
    throw new Error('공개된 글만 구매할 수 있습니다.');
  }

  if (post.is_closed) {
    throw new Error('현재 구매할 수 없는 글입니다.');
  }

  if (!post.series_id) {
    throw new Error('연재 글만 구매할 수 있습니다.');
  }

  const seriesResult = await supabaseAdmin
    .from('board_series')
    .select('id, is_subscription')
    .eq('site_id', site.id)
    .eq('board_id', board.id)
    .eq('id', post.series_id)
    .maybeSingle();

  if (seriesResult.error) {
    throw new Error('연재 정보를 확인하지 못했습니다.');
  }

  if (!seriesResult.data) {
    throw new Error('연재 정보를 찾을 수 없습니다.');
  }

  const series = seriesResult.data as SeriesRow;

  if (series.is_subscription !== true) {
    throw new Error('구독 설정된 연재 글만 구매할 수 있습니다.');
  }

  const subscriptionSettingResult = await supabaseAdmin
    .from('subscription_settings')
    .select('id, price, is_enabled')
    .eq('target_type', PAYMENT_TARGET_TYPE.SERIES)
    .eq('target_id', post.series_id)
    .eq('subscription_type', SUBSCRIPTION_TYPE.SUBSCRIPTION_SERIES)
    .maybeSingle();

  if (subscriptionSettingResult.error) {
    throw new Error('연재 구독 설정을 확인하지 못했습니다.');
  }

  if (!subscriptionSettingResult.data) {
    throw new Error('연재 구독 설정을 찾을 수 없습니다.');
  }

  const subscriptionSetting = subscriptionSettingResult.data as SubscriptionSettingRow;

  if (!subscriptionSetting.is_enabled) {
    throw new Error('구독이 켜진 연재 글만 구매할 수 있습니다.');
  }

  const postPurchasePrice = getPostPurchasePrice(subscriptionSetting.price);

  if (postPurchasePrice < 1000) {
    throw new Error('포스팅 구매 금액이 1,000원 미만입니다.');
  }

  return {
    site,
    board,
    post,
    postPurchasePrice,
  };
}

export async function POST(request: NextRequest) {
  try {
    const session = await verifySession({ siteId: null });

    if (!session.authUserId || !session.stigmaId) {
      return Response.json({ error: '로그인이 필요합니다.' }, { status: 401 });
    }

    const [paymentEmail, paymentPhone, customerName] = await Promise.all([
      getPaymentCustomerName(session.authUserId),
      getPaymentCustomerPhone(session.authUserId),
      getPaymentCustomerRealName(session.authUserId),
    ]);

    if (!paymentEmail || !paymentPhone || !customerName) {
      return Response.json(
        {
          paymentCustomerRequired: true,
          paymentEmailRequired: !paymentEmail,
          paymentPhoneRequired: !paymentPhone,
        },
        { status: 400 },
      );
    }

    const body = (await request.json()) as PostPurchaseStartBody;
    const minorControl = await enforceMinorPaymentControl(session.stigmaId, body.guardianIdentityVerificationId);
    if (minorControl.error)
      return Response.json({ error: minorControl.error, guardianAuthRequired: true }, { status: 403 });
    const siteName = normalizeText(body.siteName).toLowerCase();
    const boardName = normalizeText(body.boardName).toLowerCase();
    const contentId = normalizeText(body.contentId);

    if (!siteName) {
      return Response.json({ error: 'siteName이 유효하지 않습니다.' }, { status: 400 });
    }

    if (!boardName) {
      return Response.json({ error: 'boardName이 유효하지 않습니다.' }, { status: 400 });
    }

    if (!contentId) {
      return Response.json({ error: 'contentId가 유효하지 않습니다.' }, { status: 400 });
    }

    const { site, board, post, postPurchasePrice } = await getPurchaseTarget({
      siteName,
      boardName,
      contentId,
    });

    const supabaseAdmin = getSupabaseAdmin();

    const identityResult = await supabaseAdmin
      .from('profile_identities')
      .select('birth_date, birth_date_dummy')
      .eq('user_id', session.stigmaId)
      .maybeSingle();

    if (identityResult.error) {
      return Response.json({ error: '본인인증 정보를 확인하지 못했습니다.' }, { status: 500 });
    }

    if (!isAtLeast14(getChorogonBirthDate(identityResult.data))) {
      return Response.json({ error: '결제/구매는 데브허브 정책상 만 14세 이상부터 가능해요. 😭' }, { status: 403 });
    }

    const hasSeriesSubscription = await hasActiveSubscription({
      supabaseAdmin,
      stigmaId: session.stigmaId,
      targetType: PAYMENT_TARGET_TYPE.SERIES,
      targetId: post.series_id,
      subscriptionType: SUBSCRIPTION_TYPE.SUBSCRIPTION_SERIES,
    });

    if (hasSeriesSubscription) {
      return Response.json({
        ok: true,
        alreadyPurchased: true,
      });
    }

    const existingPurchaseResult = await supabaseAdmin
      .from('payments')
      .select('id')
      .eq('buyer_user_id', session.stigmaId)
      .eq('payment_type', PAYMENT_TYPE.PURCHASE_POST)
      .eq('target_type', PAYMENT_TARGET_TYPE.POST)
      .eq('target_id', post.id)
      .eq('status', PAYMENT_STATUS.PAID)
      .order('created_at', { ascending: false })
      .limit(1);

    if (existingPurchaseResult.error) {
      console.error(existingPurchaseResult.error);

      return Response.json({ error: '구매 내역을 확인하지 못했습니다.' }, { status: 500 });
    }

    const existingPurchase = (existingPurchaseResult.data ?? [])[0] as ExistingPaymentRow | undefined;

    if (existingPurchase) {
      return Response.json({
        ok: true,
        alreadyPurchased: true,
        paymentId: existingPurchase.id,
      });
    }

    const orderNo = createPaymentOrderNo('PURCHASE_POST');
    const paymentId = createPortOnePaymentKey(orderNo);
    await createPaymentOrder(supabaseAdmin, {
      payment_key: paymentId,
      order_no: orderNo,
      buyer_user_id: session.stigmaId,
      payment_type: PAYMENT_TYPE.PURCHASE_POST,
      target_type: PAYMENT_TARGET_TYPE.POST,
      target_id: post.id,
      site_id: site.id,
      board_id: board.id,
      series_id: post.series_id,
      post_id: post.id,
      amount: postPurchasePrice,
      currency: 'KRW',
    });
    const successUrl = getSafeRedirectUrl(request, body.successUrl);
    const failUrl = getSafeRedirectUrl(request, body.failUrl);

    successUrl.searchParams.set('paymentType', PAYMENT_TYPE.PURCHASE_POST);
    successUrl.searchParams.set('targetType', PAYMENT_TARGET_TYPE.POST);
    successUrl.searchParams.set('siteId', site.id);
    successUrl.searchParams.set('boardId', board.id);
    successUrl.searchParams.set('seriesId', post.series_id);
    successUrl.searchParams.set('postId', post.id);
    successUrl.searchParams.set('boardName', board.board_key);
    successUrl.searchParams.set('contentId', String(post.slug));
    successUrl.searchParams.set('orderNo', orderNo);
    successUrl.searchParams.set('paymentId', paymentId);
    successUrl.searchParams.set('amount', String(postPurchasePrice));
    if (minorControl.guardianIdentityVerificationId)
      successUrl.searchParams.set('guardianIdentityVerificationId', minorControl.guardianIdentityVerificationId);

    failUrl.searchParams.set('paymentType', PAYMENT_TYPE.PURCHASE_POST);
    failUrl.searchParams.set('targetType', PAYMENT_TARGET_TYPE.POST);
    failUrl.searchParams.set('siteId', site.id);
    failUrl.searchParams.set('boardId', board.id);
    failUrl.searchParams.set('seriesId', post.series_id);
    failUrl.searchParams.set('postId', post.id);
    failUrl.searchParams.set('boardName', board.board_key);
    failUrl.searchParams.set('contentId', String(post.slug));
    failUrl.searchParams.set('orderNo', orderNo);
    failUrl.searchParams.set('paymentId', paymentId);
    failUrl.searchParams.set('amount', String(postPurchasePrice));

    return Response.json({
      storeId: getPortOneStoreId(),
      channelKey: getPortOneKpnGeneralChannelKey(),
      orderNo,
      paymentId,
      orderName: `${post.subject} 구매`,
      amount: postPurchasePrice,
      customerEmail: paymentEmail,
      customerPhone: paymentPhone,
      customerName,
      redirectUrl: successUrl.toString(),
      failUrl: failUrl.toString(),
    });
  } catch (unknownError) {
    if (unknownError instanceof Error) {
      return Response.json({ error: unknownError.message || '포스팅 구매를 시작하지 못했습니다.' }, { status: 500 });
    }

    return Response.json({ error: '포스팅 구매를 시작하지 못했습니다.' }, { status: 500 });
  }
}
