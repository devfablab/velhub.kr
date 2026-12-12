import { getSupabaseAdmin } from '@/lib/clients/supabase';
import { encrypt } from '@/lib/encryption/encrypt';
import { isAtLeast14 } from '@/lib/identity/age';
import { getChorogonBirthDate } from '@/lib/identity/chorogon';
import { schedulePaymentCompletionEmails } from '@/lib/notifications/paymentCompletionEmail';
import { createNextMonthlyBillingPeriod, getBillingAnchorDay } from '@/lib/payments/billingPeriod';
import { createCustomerKey, getPaymentCustomerName, getPaymentCustomerPhone } from '@/lib/payments/customer';
import { enforceMinorPaymentControl } from '@/lib/payments/minorPaymentControl';
import { createPaymentOrderNo } from '@/lib/payments/orderNo';
import {
  assertPortOnePaidPayment,
  createPortOnePaymentKey,
  getCurrentPortOneProvider,
  getPortOneKpnSubscriptionChannelKey,
  getPortOnePaidAmount,
  getPortOnePaidAt,
  getPortOnePayment,
  getPortOnePaymentFromResponse,
  getPortOnePaymentMethod,
  getPortOnePaymentTransactionNo,
  getPortOneStoreId,
  requestPortOneBillingPayment,
} from '@/lib/payments/portone';
import { createOwnerPaymentSplits } from '@/lib/payments/splits';
import {
  PAYMENT_METHOD,
  PAYMENT_STATUS,
  PAYMENT_TARGET_TYPE,
  PAYMENT_TYPE,
  REFUND_POLICY,
  SUBSCRIPTION_STATUS,
  SUBSCRIPTION_TYPE,
} from '@/lib/payments/types';
import verifySession from '@/lib/session/verifySession';
import { normalizeText } from '@/lib/utils';

type SupabaseAdminClient = ReturnType<typeof getSupabaseAdmin>;
type SubscriptionTargetType = 'series' | 'site';

type SubscriptionStartBody = {
  siteName?: string;
  boardName?: string;
  targetType?: string;
  seriesName?: string | null;
  orderName?: string;
  successUrl?: string;
  failUrl?: string;
  guardianIdentityVerificationId?: string;
};

type SiteRow = {
  id: string;
  site_key: string;
  site_label: string | null;
  owner_id: string;
  site_type: string;
};

type OwnerStigmaRow = {
  id: string;
  user_id: string;
};

type BoardRow = {
  id: string;
  board_key: string;
  board_label: string | null;
  board_type: string;
};

type SeriesRow = {
  id: string;
  series_key: string;
  series_label: string | null;
  is_subscription: boolean | null;
};

type SubscriptionSettingRow = {
  price: number;
  is_enabled: boolean;
};

type BillingMethodRow = {
  id: string;
  customer_key: string;
  billing_key: string;
};

type PortOneBillingPaymentResult = {
  paymentKey: string;
  orderId: string;
  orderName: string;
  method: string;
  totalAmount: number;
  status: string;
  approvedAt: string;
  currency?: string;
  transactionId?: string | null;
  rawData?: unknown;
};

type RecoverablePaymentRow = {
  id: string;
  amount: number;
  approved_at: string;
};

type SubscriptionTarget = {
  targetId: string;
  targetLabel: string | null;
  boardId: string | null;
  seriesId: string | null;
  isSubscriptionTarget: boolean;
};

async function requestPortOneBillingPaymentCompat({
  billingKey,
  customerKey,
  amount,
  orderId,
  orderName,
  customerName,
  customerPhone,
}: {
  billingKey: string;
  customerKey: string;
  amount: number;
  orderId: string;
  orderName: string;
  customerName: string;
  customerPhone: string;
}) {
  const paymentKey = createPortOnePaymentKey(orderId);

  await requestPortOneBillingPayment({
    paymentId: paymentKey,
    billingKey,
    customerId: customerKey,
    customerName,
    customerEmail: customerName,
    customerPhoneNumber: customerPhone,
    amount,
    orderName,
  });

  const paymentResponse = await getPortOnePayment(paymentKey);
  const payment = getPortOnePaymentFromResponse(paymentResponse);

  assertPortOnePaidPayment(payment);

  return {
    paymentKey,
    orderId,
    orderName: payment.orderName ?? orderName,
    method: getPortOnePaymentMethod(payment),
    totalAmount: getPortOnePaidAmount(payment) || amount,
    status: payment.status,
    approvedAt: getPortOnePaidAt(payment),
    currency: payment.amount?.currency ?? 'KRW',
    transactionId: getPortOnePaymentTransactionNo(payment),
    rawData: payment,
  };
}

function createSubscriptionOrderNo(targetType: SubscriptionTargetType) {
  return createPaymentOrderNo(targetType === 'site' ? 'SUBSCRIPTION_SITE' : 'SUBSCRIPTION_SERIES');
}

function getTargetType(value: string): SubscriptionTargetType | null {
  if (value === 'series' || value === 'site') {
    return value;
  }

  return null;
}

function getSubscriptionType(targetType: SubscriptionTargetType) {
  if (targetType === 'site') {
    return SUBSCRIPTION_TYPE.SUBSCRIPTION_SITE;
  }

  return SUBSCRIPTION_TYPE.SUBSCRIPTION_SERIES;
}

function getPaymentType(targetType: SubscriptionTargetType) {
  if (targetType === 'site') {
    return PAYMENT_TYPE.SUBSCRIPTION_SITE;
  }

  return PAYMENT_TYPE.SUBSCRIPTION_SERIES;
}

function getPaymentTargetType(targetType: SubscriptionTargetType) {
  if (targetType === 'site') {
    return PAYMENT_TARGET_TYPE.SITE;
  }

  return PAYMENT_TARGET_TYPE.SERIES;
}

function getSafeRedirectUrl(request: Request, url: string | undefined) {
  if (!url) {
    throw new Error('이동할 주소가 없습니다.');
  }

  const requestUrl = new URL(request.url);
  const parsedUrl = new URL(url, requestUrl.origin);

  if (parsedUrl.origin !== requestUrl.origin) {
    throw new Error('이동할 주소가 올바르지 않습니다.');
  }

  return parsedUrl;
}

function getRefundableUntil(startedAt: Date) {
  const refundableUntil = new Date(startedAt);

  refundableUntil.setDate(refundableUntil.getDate() + 7);

  return refundableUntil;
}

async function getSiteByName({ supabaseAdmin, siteName }: { supabaseAdmin: SupabaseAdminClient; siteName: string }) {
  const siteResult = await supabaseAdmin
    .from('rhizomes')
    .select('id, site_key, site_label, owner_id, site_type')
    .eq('site_key', siteName)
    .maybeSingle();

  if (siteResult.error) {
    throw new Error('사이트 정보를 확인하지 못했습니다.');
  }

  if (!siteResult.data) {
    throw new Error('사이트 정보를 찾을 수 없습니다.');
  }

  return siteResult.data as SiteRow;
}

async function getSubscriptionTarget({
  supabaseAdmin,
  siteId,
  siteType,
  boardName,
  targetType,
  seriesName,
}: {
  supabaseAdmin: SupabaseAdminClient;
  siteId: string;
  siteType: string;
  boardName: string;
  targetType: SubscriptionTargetType;
  seriesName: string;
}): Promise<SubscriptionTarget> {
  if (targetType === 'site') {
    const blogResult = await supabaseAdmin.from('blogs').select('blog_type').eq('site_id', siteId).maybeSingle();

    if (blogResult.error) {
      throw new Error('블로그 유형을 확인하지 못했습니다.');
    }

    if (blogResult.data?.blog_type === 'team') {
      throw new Error('팀 블로그는 블로그 구독을 운영할 수 없습니다.');
    }

    const siteResult = await supabaseAdmin.from('rhizomes').select('id, site_label').eq('id', siteId).maybeSingle();

    if (siteResult.error) {
      throw new Error('블로그 정보를 확인하지 못했습니다.');
    }

    if (!siteResult.data) {
      throw new Error('블로그 정보를 찾을 수 없습니다.');
    }

    return {
      targetId: siteId,
      targetLabel: siteResult.data.site_label,
      boardId: null,
      seriesId: null,
      isSubscriptionTarget: true,
    };
  }

  const boardResult = await supabaseAdmin
    .from('boards')
    .select('id, board_key, board_label, board_type')
    .eq('site_id', siteId)
    .eq('board_key', boardName)
    .maybeSingle();

  if (boardResult.error) {
    throw new Error('게시판 정보를 확인하지 못했습니다.');
  }

  if (!boardResult.data) {
    throw new Error('게시판 정보를 찾을 수 없습니다.');
  }

  const board = boardResult.data as BoardRow;

  if (siteType === 'community' && !['basic', 'gallery'].includes(board.board_type)) {
    throw new Error('일반 또는 갤러리 게시판의 연재만 구독할 수 있습니다.');
  }

  if (!seriesName) {
    throw new Error('seriesName이 유효하지 않습니다.');
  }

  const seriesResult = await supabaseAdmin
    .from('board_series')
    .select('id, series_key, series_label, is_subscription')
    .eq('site_id', siteId)
    .eq('board_id', board.id)
    .eq('series_key', seriesName)
    .maybeSingle();

  if (seriesResult.error) {
    throw new Error('연재 정보를 확인하지 못했습니다.');
  }

  if (!seriesResult.data) {
    throw new Error('연재 정보를 찾을 수 없습니다.');
  }

  const series = seriesResult.data as SeriesRow;

  return {
    targetId: series.id,
    targetLabel: series.series_label,
    boardId: board.id,
    seriesId: series.id,
    isSubscriptionTarget: series.is_subscription === true,
  };
}

async function getSubscriptionSetting({
  supabaseAdmin,
  paymentTargetType,
  targetId,
  subscriptionType,
}: {
  supabaseAdmin: SupabaseAdminClient;
  paymentTargetType: string;
  targetId: string;
  subscriptionType: string;
}) {
  const settingResult = await supabaseAdmin
    .from('subscription_settings')
    .select('price, is_enabled')
    .eq('target_type', paymentTargetType)
    .eq('target_id', targetId)
    .eq('subscription_type', subscriptionType)
    .maybeSingle();

  if (settingResult.error) {
    throw new Error('구독 설정을 확인하지 못했습니다.');
  }

  if (!settingResult.data) {
    throw new Error('구독 설정을 찾을 수 없습니다.');
  }

  const setting = settingResult.data as SubscriptionSettingRow;

  if (!setting.is_enabled) {
    throw new Error('구독이 활성화되어 있지 않습니다.');
  }

  return setting;
}

async function getOwnerStigma({ supabaseAdmin, ownerId }: { supabaseAdmin: SupabaseAdminClient; ownerId: string }) {
  const ownerStigmaResult = await supabaseAdmin.from('stigmas').select('id, user_id').eq('id', ownerId).maybeSingle();

  if (ownerStigmaResult.error) {
    throw new Error('사이트 운영자 정보를 확인하지 못했습니다.');
  }

  if (!ownerStigmaResult.data) {
    throw new Error('사이트 운영자 정보를 찾을 수 없습니다.');
  }

  return ownerStigmaResult.data as OwnerStigmaRow;
}

async function createRecurringSubscriptionForPayment({
  supabaseAdmin,
  paymentId,
  approvedAt,
  subscriberId,
  subscriptionType,
  paymentTargetType,
  targetId,
  ownerStigmaId,
  siteId,
  price,
  billingMethod,
}: {
  supabaseAdmin: SupabaseAdminClient;
  paymentId: string;
  approvedAt: string;
  subscriberId: string;
  subscriptionType: string;
  paymentTargetType: string;
  targetId: string;
  ownerStigmaId: string;
  siteId: string;
  price: number;
  billingMethod: BillingMethodRow;
}) {
  const approvedDate = new Date(approvedAt);
  const billingAnchorDay = getBillingAnchorDay(approvedDate);
  const billingPeriod = createNextMonthlyBillingPeriod({
    currentPeriodEnd: approvedDate,
    billingAnchorDay,
  });
  const subscriptionInsertResult = await supabaseAdmin
    .from('subscriptions')
    .insert({
      subscriber_user_id: subscriberId,
      subscription_type: subscriptionType,
      target_type: paymentTargetType,
      target_id: targetId,
      owner_user_id: ownerStigmaId,
      price,
      status: SUBSCRIPTION_STATUS.ACTIVE,
      billing_key: encrypt(billingMethod.billing_key),
      customer_key: billingMethod.customer_key,
      last_payment_id: paymentId,
      trial_started_at: null,
      trial_ends_at: null,
      current_period_start: billingPeriod.currentPeriodStart,
      current_period_end: billingPeriod.currentPeriodEnd,
      next_billing_at: billingPeriod.nextBillingAt,
      billing_anchor_day: billingAnchorDay,
      previous_billing_method_id: billingMethod.id,
    })
    .select('id')
    .single();

  if (subscriptionInsertResult.error) {
    console.error(subscriptionInsertResult.error);
    throw new Error('구독 정보를 저장하지 못했습니다.');
  }

  const paymentUpdateResult = await supabaseAdmin
    .from('payments')
    .update({
      subscription_id: subscriptionInsertResult.data.id,
    })
    .eq('id', paymentId);

  if (paymentUpdateResult.error) {
    console.error(paymentUpdateResult.error);
    throw new Error('결제 구독 정보를 갱신하지 못했습니다.');
  }

  await createOwnerPaymentSplits({
    supabaseAdmin,
    paymentId,
    siteId,
    siteOwnerStigmaId: ownerStigmaId,
    amount: price,
  });

  return subscriptionInsertResult.data.id;
}

async function hasActiveSubscription({
  supabaseAdmin,
  stigmaId,
  subscriptionType,
  paymentTargetType,
  targetId,
}: {
  supabaseAdmin: SupabaseAdminClient;
  stigmaId: string;
  subscriptionType: string;
  paymentTargetType: string;
  targetId: string;
}) {
  const existingActiveSubscriptionResult = await supabaseAdmin
    .from('subscriptions')
    .select('id')
    .eq('subscriber_user_id', stigmaId)
    .eq('subscription_type', subscriptionType)
    .eq('target_type', paymentTargetType)
    .eq('target_id', targetId)
    .in('status', [SUBSCRIPTION_STATUS.TRIALING, SUBSCRIPTION_STATUS.ACTIVE, SUBSCRIPTION_STATUS.PAST_DUE])
    .is('expired_at', null)
    .order('created_at', { ascending: false })
    .limit(1);

  if (existingActiveSubscriptionResult.error) {
    throw new Error('기존 구독 상태를 확인하지 못했습니다.');
  }

  return (existingActiveSubscriptionResult.data ?? []).length > 0;
}

export async function POST(request: Request) {
  try {
    const body = (await request.json()) as SubscriptionStartBody;
    const siteName = normalizeText(body.siteName).toLowerCase();
    const boardName = normalizeText(body.boardName).toLowerCase();
    const targetType = getTargetType(normalizeText(body.targetType));
    const seriesName = normalizeText(body.seriesName).toLowerCase();

    if (!siteName) {
      return Response.json({ error: 'siteName이 유효하지 않습니다.' }, { status: 400 });
    }

    if (!targetType) {
      return Response.json({ error: 'targetType이 유효하지 않습니다.' }, { status: 400 });
    }

    if (targetType !== 'site' && !boardName) {
      return Response.json({ error: 'boardName이 유효하지 않습니다.' }, { status: 400 });
    }

    const successUrl = getSafeRedirectUrl(request, body.successUrl);
    const failUrl = getSafeRedirectUrl(request, body.failUrl);
    const supabaseAdmin = getSupabaseAdmin();
    const site = await getSiteByName({
      supabaseAdmin,
      siteName,
    });
    const session = await verifySession({
      siteId: site.id,
    });

    if (!session.authUserId || !session.stigmaId) {
      return Response.json({ error: '로그인이 필요합니다.' }, { status: 401 });
    }
    const minorControl = await enforceMinorPaymentControl(session.stigmaId, body.guardianIdentityVerificationId);
    if (minorControl.error)
      return Response.json({ error: minorControl.error, guardianAuthRequired: true }, { status: 403 });

    const subscriptionTarget = await getSubscriptionTarget({
      supabaseAdmin,
      siteId: site.id,
      siteType: site.site_type,
      boardName,
      targetType,
      seriesName,
    });

    if (!subscriptionTarget.isSubscriptionTarget) {
      return Response.json({ error: '구독 가능한 대상이 아닙니다.' }, { status: 400 });
    }

    const subscriptionType = getSubscriptionType(targetType);
    const paymentType = getPaymentType(targetType);
    const paymentTargetType = getPaymentTargetType(targetType);
    const setting = await getSubscriptionSetting({
      supabaseAdmin,
      paymentTargetType,
      targetId: subscriptionTarget.targetId,
      subscriptionType,
    });
    const hasSubscription = await hasActiveSubscription({
      supabaseAdmin,
      stigmaId: session.stigmaId ?? '',
      subscriptionType,
      paymentTargetType,
      targetId: subscriptionTarget.targetId,
    });

    if (hasSubscription) {
      return Response.json({ error: '이미 구독 중입니다.' }, { status: 400 });
    }

    const ownerStigma = await getOwnerStigma({
      supabaseAdmin,
      ownerId: site.owner_id,
    });
    const customerKey = createCustomerKey(session.authUserId);
    const customerName = await getPaymentCustomerName(session.authUserId);
    const customerPhone = await getPaymentCustomerPhone(session.authUserId);

    if (!customerName) {
      return Response.json({ paymentEmailRequired: true });
    }

    if (!customerPhone) {
      return Response.json({ error: '본인인증된 휴대전화 번호를 확인하지 못했습니다.' }, { status: 400 });
    }

    const orderNo = createSubscriptionOrderNo(targetType);
    const orderName =
      normalizeText(body.orderName) ||
      `${subscriptionTarget.targetLabel ?? (targetType === 'series' ? '연재' : '게시판')} 구독`;
    const billingMethodResult = await supabaseAdmin
      .from('subscription_billing_methods')
      .select('id, customer_key, billing_key')
      .eq('user_id', session.stigmaId ?? '')
      .eq('provider', getCurrentPortOneProvider())
      .eq('is_default', true)
      .order('created_at', { ascending: false })
      .limit(1);

    if (billingMethodResult.error) {
      console.error(billingMethodResult.error);

      return Response.json({ error: '등록된 결제수단을 확인하지 못했습니다.' }, { status: 500 });
    }

    const billingMethods = (billingMethodResult.data ?? []) as BillingMethodRow[];
    const billingMethod = billingMethods[0] ?? null;

    successUrl.searchParams.set('siteName', siteName);
    successUrl.searchParams.set('boardName', boardName);
    successUrl.searchParams.set('targetType', targetType);
    successUrl.searchParams.set('orderNo', orderNo);
    successUrl.searchParams.set('paymentType', paymentType);
    if (minorControl.guardianIdentityVerificationId)
      successUrl.searchParams.set('guardianIdentityVerificationId', minorControl.guardianIdentityVerificationId);
    failUrl.searchParams.set('siteName', siteName);
    failUrl.searchParams.set('boardName', boardName);
    failUrl.searchParams.set('targetType', targetType);
    failUrl.searchParams.set('orderNo', orderNo);
    failUrl.searchParams.set('paymentType', paymentType);

    if (targetType === 'series') {
      successUrl.searchParams.set('seriesName', seriesName);
      failUrl.searchParams.set('seriesName', seriesName);
    }

    const chorogonsResult = await supabaseAdmin
      .from('profile_identities')
      .select('birth_date, birth_date_dummy')
      .eq('user_id', session.stigmaId ?? '')
      .maybeSingle();

    const birthDate = getChorogonBirthDate(chorogonsResult.data);

    if (!isAtLeast14(birthDate)) {
      return Response.json({ error: '결제/구매는 데브허브 정책상 만 14세 이상부터 가능해요. 😭' }, { status: 403 });
    }

    if (!billingMethod) {
      successUrl.searchParams.set('customerKey', customerKey);

      return Response.json({
        mode: 'billing_auth',
        storeId: getPortOneStoreId(),
        channelKey: getPortOneKpnSubscriptionChannelKey(),
        customerKey,
        customerName,
        customerPhone,
        orderNo,
        paymentId: createPortOnePaymentKey(orderNo),
        orderName,
        amount: setting.price,
        successUrl: successUrl.toString(),
        failUrl: failUrl.toString(),
      });
    }

    const recoverablePaymentResult = await supabaseAdmin
      .from('payments')
      .select('id, amount, approved_at')
      .eq('buyer_user_id', session.stigmaId)
      .eq('payment_type', paymentType)
      .eq('target_type', paymentTargetType)
      .eq('target_id', subscriptionTarget.targetId)
      .eq('status', PAYMENT_STATUS.PAID)
      .is('subscription_id', null)
      .order('approved_at', { ascending: false })
      .limit(1);

    if (recoverablePaymentResult.error) {
      console.error(recoverablePaymentResult.error);
      return Response.json({ error: '기존 결제 상태를 확인하지 못했습니다.' }, { status: 500 });
    }

    const recoverablePayment = ((recoverablePaymentResult.data ?? [])[0] as RecoverablePaymentRow | undefined) ?? null;

    if (recoverablePayment && recoverablePayment.amount === setting.price) {
      const recoveredSubscriptionId = await createRecurringSubscriptionForPayment({
        supabaseAdmin,
        paymentId: recoverablePayment.id,
        approvedAt: recoverablePayment.approved_at,
        subscriberId: session.stigmaId,
        subscriptionType,
        paymentTargetType,
        targetId: subscriptionTarget.targetId,
        ownerStigmaId: ownerStigma.id,
        siteId: site.id,
        price: setting.price,
        billingMethod,
      });

      return Response.json({
        mode: 'direct_billing',
        ok: true,
        subscriptionId: recoveredSubscriptionId,
        paymentId: recoverablePayment.id,
      });
    }

    const portOnePaymentResult = (await requestPortOneBillingPaymentCompat({
      billingKey: billingMethod.billing_key,
      customerKey: billingMethod.customer_key,
      amount: setting.price,
      orderId: orderNo,
      orderName,
      customerName,
      customerPhone,
    })) as PortOneBillingPaymentResult;
    const now = new Date();
    const refundableUntil = getRefundableUntil(now);
    const paymentInsertResult = await supabaseAdmin
      .from('payments')
      .insert({
        provider: getCurrentPortOneProvider(),
        payment_key: portOnePaymentResult.paymentKey,
        tx_no: null,
        transaction_no: portOnePaymentResult.transactionId ?? null,
        order_no: orderNo,
        buyer_user_id: session.stigmaId,
        amount: setting.price,
        refunded_amount: 0,
        currency: 'KRW',
        status: PAYMENT_STATUS.PAID,
        payment_method: PAYMENT_METHOD.CARD,
        payment_type: paymentType,
        target_type: paymentTargetType,
        target_id: subscriptionTarget.targetId,
        post_payment: null,
        subscription_id: null,
        failure_code: null,
        failure_message: null,
        failure_stage: null,
        refund_policy: REFUND_POLICY.SEVEN_DAYS,
        refundable_until: refundableUntil.toISOString(),
        approved_at: portOnePaymentResult.approvedAt,
        refunded_at: null,
        raw_data: portOnePaymentResult.rawData ?? portOnePaymentResult,
        guardian_identity_verified: Boolean(minorControl.guardianIdentityVerificationId),
        guardian_identity_verified_at: minorControl.guardianIdentityVerificationId ? now.toISOString() : null,
        guardian_identity_verification_id: minorControl.guardianIdentityVerificationId,
      })
      .select('id')
      .single();

    if (paymentInsertResult.error) {
      console.error(paymentInsertResult.error);

      return Response.json({ error: '결제 정보를 저장하지 못했습니다.' }, { status: 500 });
    }

    const subscriptionId = await createRecurringSubscriptionForPayment({
      supabaseAdmin,
      paymentId: paymentInsertResult.data.id,
      approvedAt: portOnePaymentResult.approvedAt,
      subscriberId: session.stigmaId,
      subscriptionType,
      paymentTargetType,
      targetId: subscriptionTarget.targetId,
      ownerStigmaId: ownerStigma.id,
      siteId: site.id,
      price: setting.price,
      billingMethod,
    });

    schedulePaymentCompletionEmails({
      buyerStigmaId: session.stigmaId,
      itemName: orderName,
      amount: setting.price,
      orderNo,
      paidAt: portOnePaymentResult.approvedAt,
    });

    return Response.json({
      mode: 'direct_billing',
      ok: true,
      subscriptionId,
      paymentId: paymentInsertResult.data.id,
    });
  } catch (unknownError) {
    console.error('[subscription start error]', unknownError);

    return Response.json({ error: '구독을 시작하지 못했습니다.' }, { status: 500 });
  }
}
