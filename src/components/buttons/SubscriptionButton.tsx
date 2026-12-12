'use client';

import { useEffect, useRef, useState } from 'react';
import CloseRoundedIcon from '@mui/icons-material/CloseRounded';
import CreditCardOffOutlinedIcon from '@mui/icons-material/CreditCardOffOutlined';
import ErrorOutlineRoundedIcon from '@mui/icons-material/ErrorOutlineRounded';
import LoyaltyOutlinedIcon from '@mui/icons-material/LoyaltyOutlined';
import {
  Chip,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  Drawer,
  Stack,
  Typography,
  useMediaQuery,
  useTheme,
  Tooltip,
} from '@mui/material';
import * as PortOne from '@portone/browser-sdk/v2';
import { requestGuardianIdentityVerification } from '@/lib/identity/requestGuardianVerification';
import { openPaymentResult, withPaymentReturnPath } from '@/lib/payments/paymentResult';
import FormErrorDialog from '@/components/FormErrorDialog';
import { LoadingIndicator } from '@/components/LoadingIndicator';
import { type MinorPaymentControlResult, useMinorPaymentControl } from '../MinorPaymentControl';
import PaymentEmailDialog from '../modals/PaymentEmailDialog';
import PaymentTerms from '../modals/PaymentTerms';
import { useSiteAccessGate } from '../modals/SiteAccessDialog';
import IdentityVerificationButton from './IdentityVerificationButton';
import type { ReportMenuItem } from './MoreMenu';
import { useSiteInitialData } from '@/app/(site)/[siteName]/SiteInitialDataContext';
import styles from '@/app/board.module.sass';

type BoardInfo = {
  id: string;
  board_key: string;
  board_label: string;
};

type SelectedSeries = {
  series_key: string;
  series_label: string;
};

type SubscriptionTargetType = 'series';
export type SubscriptionStatus = 'none' | 'active' | 'scheduled_cancel' | 'canceled' | 'expired' | 'past_due';

type Props = {
  siteName: string;
  boardName: string;
  board: BoardInfo | null;
  selectedSeries: SelectedSeries;
  selectedBoard?: boolean | null;
  isEnabledByServer?: boolean;
  initialStatus?: SubscriptionStatusResponse | null;
  onStatusChange?: (subscriptionStatus: SubscriptionStatus) => void;
  onMenuItemChange?: (menuItem: ReportMenuItem | null) => void;
};

export type SubscriptionStatusResponse = {
  isEnabled?: boolean;
  price?: number | null;
  subscriptionStatus?: SubscriptionStatus;
  isRefundableCancellation?: boolean;
  refundAmount?: number;
  paymentEmail?: string | null;
  paymentPhone?: string | null;
  customerName?: string | null;
  error?: string;
};

type PortOneBillingKeyResponse = {
  billingKey?: string;
  code?: string;
  message?: string;
};

type SubscriptionStartResponse =
  | {
      mode: 'billing_auth';
      storeId: string;
      channelKey: string;
      customerKey: string;
      customerName: string;
      customerPhone: string;
      orderNo: string;
      orderName: string;
      amount: number;
      successUrl: string;
      failUrl: string;
    }
  | {
      mode: 'direct_billing';
      ok: true;
      subscriptionId: string;
      paymentId: string;
    }
  | {
      mode: 'single_payment';
      storeId: string;
      channelKey: string;
      paymentId: string;
      orderNo: string;
      orderName: string;
      amount: number;
      successUrl: string;
      failUrl: string;
    }
  | {
      error: string;
      guardianAuthRequired?: boolean;
      paymentEmailRequired?: boolean;
    };

type SubscriptionActionResponse =
  | {
      ok: true;
      mode:
        'canceled_without_payment' | 'cancel_scheduled' | 'full_refund' | 'partial_refund' | 'resume_scheduled_cancel';
      refundAmount?: number;
      retainedAmount?: number;
      usedDays?: number;
      nextBillingAt?: string;
    }
  | {
      error: string;
    };

type IdentityStatusResponse = {
  exists: boolean;
  identity: {
    purchase_available?: boolean;
    birth_date: string;
  } | null;
  error?: string;
};

function onlyDigits(value: string | null | undefined) {
  return String(value ?? '').replace(/\D/g, '');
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

function isUnder14(birthDate: string | null | undefined) {
  if (!birthDate) return false;
  const digits = onlyDigits(birthDate);
  if (digits.length !== 8) return false;

  const year = parseInt(digits.substring(0, 4), 10);
  const month = parseInt(digits.substring(4, 6), 10);
  const day = parseInt(digits.substring(6, 8), 10);

  const today = new Date();
  const birth = new Date(year, month - 1, day);

  let age = today.getFullYear() - birth.getFullYear();
  const m = today.getMonth() - birth.getMonth();

  if (m < 0 || (m === 0 && today.getDate() < birth.getDate())) {
    age--;
  }

  return age < 14;
}

function formatPrice(value: number) {
  return value.toLocaleString('ko-KR');
}

function getSubscribeButtonText({ subscriptionStatus }: { subscriptionStatus: SubscriptionStatus }) {
  if (subscriptionStatus === 'canceled' || subscriptionStatus === 'expired') {
    return '재구독하기';
  }

  return '연재 구독';
}

function getDialogTitle({ subscriptionStatus, isMinor }: { subscriptionStatus: SubscriptionStatus; isMinor: boolean }) {
  if (isMinor) return '1개월 구독권';
  if (subscriptionStatus === 'scheduled_cancel') return '연재 구독 유지하기';
  if (subscriptionStatus === 'canceled' || subscriptionStatus === 'expired') {
    return '재구독하기';
  }

  return '연재 구독';
}

function getDialogSubmitText(subscriptionStatus: SubscriptionStatus) {
  if (subscriptionStatus === 'scheduled_cancel') return '구독 유지하기';
  if (subscriptionStatus === 'canceled' || subscriptionStatus === 'expired') {
    return '재구독하기';
  }

  return '구독하기';
}

function getCancelDialogTitle(isRefundableCancellation: boolean) {
  return isRefundableCancellation ? '연재 구독 환불' : '연재 구독 취소';
}

function getCancelDialogDescription({
  isRefundableCancellation,
  refundAmount,
}: {
  isRefundableCancellation: boolean;
  refundAmount: number;
}) {
  if (isRefundableCancellation) {
    return `지금 환불하면 ${formatPrice(refundAmount)} 원이 환불되며, 구독은 즉시 종료됩니다.`;
  }

  return '지금 취소해도 현재 이용 기간은 그대로 사용할 수 있어요. 다음 결제일부터 자동 결제가 진행되지 않습니다.';
}

export default function SubscriptionButton({
  siteName,
  boardName,
  selectedSeries,
  selectedBoard,
  isEnabledByServer = false,
  initialStatus,
  onStatusChange,
  onMenuItemChange,
}: Props) {
  const siteInitialData = useSiteInitialData();
  const identityStatus = siteInitialData?.identityStatus as IdentityStatusResponse | null;
  const initialSubscriptionStatus = initialStatus?.subscriptionStatus ?? 'none';
  const hasIdentity = Boolean(identityStatus?.exists);
  const isMinor = Boolean(
    identityStatus?.exists && identityStatus.identity && !isAdult(identityStatus.identity.birth_date),
  );
  const isUnder14Age = Boolean(
    identityStatus?.exists && identityStatus.identity && isUnder14(identityStatus.identity.birth_date),
  );
  const [isIdentityDialogOpen, setIsIdentityDialogOpen] = useState(false);
  const [isPaymentEmailDialogOpen, setIsPaymentEmailDialogOpen] = useState(false);
  const [paymentEmail, setPaymentEmail] = useState('');
  const [paymentPhone, setPaymentPhone] = useState('');
  const [customerName, setCustomerName] = useState('');

  const targetType: SubscriptionTargetType = 'series';
  const targetLabel = selectedSeries.series_label;

  const [isEnabled] = useState(Boolean(initialStatus?.isEnabled));

  const [price] = useState<number | null>(initialStatus?.price ?? null);
  const [subscriptionStatus, setSubscriptionStatus] = useState<SubscriptionStatus>(initialSubscriptionStatus);
  const [isRefundableCancellation, setIsRefundableCancellation] = useState(
    Boolean(initialStatus?.isRefundableCancellation),
  );
  const [refundAmount, setRefundAmount] = useState(initialStatus?.refundAmount ?? 0);
  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const [isCancelDialogOpen, setIsCancelDialogOpen] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');
  const [errorTitle, setErrorTitle] = useState<string | null>(null);
  const [isProcessing, setIsProcessing] = useState(false);
  const purchaseAvailable = siteInitialData?.purchaseAvailable ?? false;
  const [minorControlMode, setMinorControlMode] = useState<MinorPaymentControlResult['mode']>(null);

  const theme = useTheme();
  const isMobile = useMediaQuery(theme.breakpoints.down('lg'));
  const minorPaymentControl = useMinorPaymentControl({
    onResolved: handleMinorPaymentControl,
    onError: setErrorMessage,
  });
  const accessGate = useSiteAccessGate(siteName);
  const isSubscribeAction =
    subscriptionStatus === 'none' || subscriptionStatus === 'canceled' || subscriptionStatus === 'expired';
  const isCancelAction = subscriptionStatus === 'active' || subscriptionStatus === 'past_due';
  const isTriggerVisible = (isEnabledByServer || isEnabled) && purchaseAvailable && !isUnder14Age;
  const menuItemLabel = isSubscribeAction
    ? getSubscribeButtonText({ subscriptionStatus })
    : isCancelAction
      ? isRefundableCancellation
        ? '연재 구독 환불'
        : '연재 구독 취소'
      : '연재 구독 유지하기';
  const isMenuItemDisabled = isProcessing || (!isCancelAction && minorPaymentControl.isChecking);
  const menuItemActionReference = useRef(() => {});

  useEffect(() => {
    menuItemActionReference.current = isCancelAction ? handleOpenCancelDialog : handleStartPayment;
  });

  useEffect(() => {
    if (!onMenuItemChange) {
      return;
    }

    onMenuItemChange(
      isTriggerVisible
        ? {
            label: menuItemLabel,
            icon: isSubscribeAction ? (
              <LoyaltyOutlinedIcon fontSize="small" />
            ) : (
              <CreditCardOffOutlinedIcon fontSize="small" />
            ),
            disabled: isMenuItemDisabled,
            onClick: () => menuItemActionReference.current(),
          }
        : null,
    );
  }, [onMenuItemChange, isTriggerVisible, menuItemLabel, isSubscribeAction, isMenuItemDisabled]);

  useEffect(() => {
    return () => onMenuItemChange?.(null);
  }, [onMenuItemChange]);

  useEffect(() => {
    setPaymentEmail(String(initialStatus?.paymentEmail ?? ''));
    setPaymentPhone(String(initialStatus?.paymentPhone ?? ''));
    setCustomerName(String(initialStatus?.customerName ?? ''));
    onStatusChange?.(initialSubscriptionStatus);
  }, [initialStatus, initialSubscriptionStatus, onStatusChange]);

  function handleStartPayment() {
    if (!accessGate.check()) return;
    minorPaymentControl.check();
  }

  function handleOpenDialog() {
    if (!hasIdentity) {
      setIsIdentityDialogOpen(true);
      return;
    }

    if (!paymentEmail || !paymentPhone) {
      setIsPaymentEmailDialogOpen(true);
      return;
    }

    setErrorMessage('');
    setErrorTitle(null);
    setIsDialogOpen(true);
  }

  function handleMinorPaymentControl(result: MinorPaymentControlResult) {
    setMinorControlMode(result.mode);

    if (result.isBlocked) {
      setErrorTitle('연재 구독');
      setErrorMessage('이 계정은 만 19세가 될 때까지 결제 · 구매 · 후원을 이용할 수 없습니다.');
      return;
    }

    handleOpenDialog();
  }

  function handleCloseDialog() {
    if (isProcessing) {
      return;
    }

    setIsDialogOpen(false);
  }

  function handleCloseIdentityDialog() {
    setIsIdentityDialogOpen(false);
  }

  function handleIdentityVerified() {
    handleCloseIdentityDialog();
    window.requestAnimationFrame(() => window.location.reload());
  }

  function handlePaymentEmailSaved(savedPaymentEmail: string, savedPaymentPhone: string) {
    setPaymentEmail(savedPaymentEmail);
    setPaymentPhone(savedPaymentPhone);
    setErrorMessage('');
    setErrorTitle(null);
    setIsDialogOpen(true);
  }

  function handleOpenCancelDialog() {
    setErrorMessage('');
    setErrorTitle(null);
    setIsCancelDialogOpen(true);
  }

  function handleCloseCancelDialog() {
    if (isProcessing) {
      return;
    }

    setIsCancelDialogOpen(false);
  }

  async function handleStartSubscription(guardianIdentityVerificationId?: string) {
    try {
      setErrorMessage('');
      setIsProcessing(true);

      const response = await fetch('/api/payments/portone/subscriptions/start', {
        method: 'POST',
        credentials: 'include',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          siteName,
          boardName,
          targetType,
          seriesName: selectedSeries?.series_key ?? null,
          successUrl: withPaymentReturnPath(`/${siteName}/${boardName}/subscription/success`),
          failUrl: withPaymentReturnPath(`/${siteName}/${boardName}/subscription/fail`),
          guardianIdentityVerificationId,
        }),
      });

      const result = (await response.json()) as SubscriptionStartResponse;

      if ('paymentEmailRequired' in result && result.paymentEmailRequired) {
        setIsDialogOpen(false);
        setIsPaymentEmailDialogOpen(true);
        return;
      }

      if (!response.ok) {
        if ('guardianAuthRequired' in result && result.guardianAuthRequired && !guardianIdentityVerificationId) {
          setIsProcessing(false);
          await handleStartSubscription(await requestGuardianIdentityVerification());
          return;
        }
        setErrorTitle(response.status < 500 ? '연재 구독' : null);
        throw new Error('error' in result ? result.error : '구독을 시작하지 못했습니다.');
      }

      if ('error' in result) {
        throw new Error(result.error || '구독을 시작하지 못했습니다.');
      }

      if (result.mode === 'direct_billing') {
        setSubscriptionStatus('active');
        onStatusChange?.('active');
        setIsDialogOpen(false);
        openPaymentResult('success', `앞으로 ${targetLabel} 월 ${formatPrice(price ?? 0)} 원 결제됩니다.`);
        return;
      }

      if (result.mode === 'single_payment') {
        await PortOne.requestPayment({
          storeId: result.storeId,
          channelKey: result.channelKey,
          paymentId: result.paymentId,
          orderName: result.orderName,
          totalAmount: result.amount,
          currency: 'CURRENCY_KRW',
          payMethod: 'CARD',
          customer: {
            fullName: customerName,
            email: paymentEmail,
            phoneNumber: paymentPhone,
          },
          redirectUrl: result.successUrl,
          forceRedirect: true,
        });
        return;
      }

      if (
        !result.storeId ||
        !result.channelKey ||
        !result.customerKey ||
        !result.customerName ||
        !result.customerPhone ||
        !result.orderNo ||
        !result.orderName ||
        !result.successUrl
      ) {
        throw new Error('구독 결제 정보가 올바르지 않습니다.');
      }

      const billingKeyResponse = (await PortOne.requestIssueBillingKey({
        storeId: result.storeId,
        channelKey: result.channelKey,
        billingKeyMethod: 'CARD',
        issueId: result.orderNo,
        issueName: result.orderName,
        displayAmount: result.amount,
        currency: 'KRW',
        offerPeriod: { interval: '1m' },
        customer: {
          customerId: result.customerKey,
          fullName: result.customerName,
          email: result.customerName,
          phoneNumber: result.customerPhone,
        },
        redirectUrl: result.successUrl,
      })) as PortOneBillingKeyResponse | undefined;

      if (!billingKeyResponse) {
        throw new Error('구독 결제수단 등록 응답이 없습니다.');
      }

      if (billingKeyResponse.code) {
        openPaymentResult('fail', billingKeyResponse.message || '구독 결제수단 등록에 실패했습니다.');
        return;
      }

      if (!billingKeyResponse.billingKey) {
        throw new Error('billingKey가 발급되지 않았습니다.');
      }

      const successResponse = await fetch('/api/payments/portone/subscriptions/success', {
        method: 'POST',
        credentials: 'include',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          billingKey: billingKeyResponse.billingKey,
          customerKey: result.customerKey,
          orderNo: result.orderNo,
          siteName,
          boardName,
          targetType,
          seriesName: selectedSeries?.series_key ?? null,
        }),
      });

      const successResult = (await successResponse.json()) as SubscriptionActionResponse;

      if (!successResponse.ok) {
        openPaymentResult('fail', 'error' in successResult ? successResult.error : '구독을 완료하지 못했습니다.');
        return;
      }

      setSubscriptionStatus('active');
      onStatusChange?.('active');
      setIsDialogOpen(false);
      openPaymentResult('success', `앞으로 ${targetLabel} 월 ${formatPrice(price ?? 0)} 원 결제됩니다.`);
    } catch (unknownError) {
      if (unknownError instanceof Error) {
        setErrorMessage(unknownError.message || '결제에 실패했습니다. 카드 한도 확인 및 유효기간 등을 확인하세요.');
      } else {
        setErrorMessage('결제에 실패했습니다. 카드 한도 확인 및 유효기간 등을 확인하세요.');
      }
    } finally {
      setIsProcessing(false);
    }
  }

  async function handleCancelSubscription() {
    try {
      setErrorMessage('');
      setIsProcessing(true);

      const response = await fetch('/api/payments/portone/subscriptions/cancel', {
        method: 'POST',
        credentials: 'include',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          siteName,
          boardName,
          targetType,
          seriesName: selectedSeries?.series_key ?? null,
        }),
      });

      const result = (await response.json()) as SubscriptionActionResponse;

      if (!response.ok) {
        setErrorTitle(response.status < 500 ? '연재 구독' : null);
        throw new Error('error' in result ? result.error : '구독을 취소하지 못했습니다.');
      }

      if ('error' in result) {
        throw new Error(result.error || '구독을 취소하지 못했습니다.');
      }

      if (result.mode === 'cancel_scheduled') {
        setSubscriptionStatus('scheduled_cancel');
        onStatusChange?.('scheduled_cancel');
      } else {
        setSubscriptionStatus('canceled');
        setIsRefundableCancellation(false);
        setRefundAmount(0);
        onStatusChange?.('canceled');
      }

      setIsCancelDialogOpen(false);
      window.location.reload();
    } catch (unknownError) {
      if (unknownError instanceof Error) {
        setErrorMessage(unknownError.message || '구독을 취소하지 못했습니다.');
      } else {
        setErrorMessage('구독을 취소하지 못했습니다.');
      }
    } finally {
      setIsProcessing(false);
    }
  }

  async function handleResumeSubscription() {
    try {
      setErrorMessage('');
      setIsProcessing(true);

      const response = await fetch('/api/payments/portone/subscriptions/resume', {
        method: 'POST',
        credentials: 'include',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          siteName,
          boardName,
          targetType,
          seriesName: selectedSeries?.series_key ?? null,
        }),
      });

      const result = (await response.json()) as SubscriptionActionResponse;

      if (!response.ok) {
        setErrorTitle(response.status < 500 ? '연재 구독' : null);
        throw new Error('error' in result ? result.error : '구독 취소를 철회하지 못했습니다.');
      }

      if ('error' in result) {
        throw new Error(result.error || '구독 취소를 철회하지 못했습니다.');
      }

      setSubscriptionStatus('active');
      onStatusChange?.('active');
      setIsDialogOpen(false);
      window.location.reload();
    } catch (unknownError) {
      if (unknownError instanceof Error) {
        setErrorMessage(unknownError.message || '구독 취소를 철회하지 못했습니다.');
      } else {
        setErrorMessage('구독 취소를 철회하지 못했습니다.');
      }
    } finally {
      setIsProcessing(false);
    }
  }

  if (!isEnabledByServer && !isEnabled) {
    return null;
  }

  if (!purchaseAvailable) {
    return;
  }

  if (isUnder14Age) {
    return null;
  }

  const isResumingScheduledSubscription = subscriptionStatus === 'scheduled_cancel';

  return (
    <>
      <PaymentEmailDialog
        open={isPaymentEmailDialogOpen}
        onClose={() => setIsPaymentEmailDialogOpen(false)}
        requireEmail={!paymentEmail}
        requirePhone={!paymentPhone}
        onSaved={handlePaymentEmailSaved}
      />

      {onMenuItemChange ? null : (
        <>
          {isSubscribeAction ? (
            <button
              type="button"
              className={selectedBoard ? 'button small action' : styles.button}
              onClick={handleStartPayment}
              disabled={isProcessing || minorPaymentControl.isChecking}
            >
              {isProcessing || minorPaymentControl.isChecking ? <LoadingIndicator size={20} /> : null}
              {selectedBoard ? null : <LoyaltyOutlinedIcon />}
              <strong>{getSubscribeButtonText({ subscriptionStatus })}</strong>
            </button>
          ) : null}

          {isCancelAction ? (
            <button
              type="button"
              className={selectedBoard ? 'button small action' : styles.button}
              onClick={handleOpenCancelDialog}
              disabled={isProcessing}
            >
              {selectedBoard ? null : <CreditCardOffOutlinedIcon />}
              <strong>{isRefundableCancellation ? '연재 구독 환불' : '연재 구독 취소'}</strong>
            </button>
          ) : null}

          {subscriptionStatus === 'scheduled_cancel' ? (
            <button
              type="button"
              className={selectedBoard ? 'button small action' : styles.button}
              onClick={handleStartPayment}
              disabled={isProcessing || minorPaymentControl.isChecking}
            >
              {isProcessing || minorPaymentControl.isChecking ? <LoadingIndicator size={20} /> : null}
              {selectedBoard ? null : <CreditCardOffOutlinedIcon />}
              <strong>연재 구독 유지하기</strong>
            </button>
          ) : null}
        </>
      )}

      {errorMessage ? (
        <FormErrorDialog
          open={Boolean(errorMessage)}
          title={errorTitle}
          messages={[errorMessage]}
          onClose={() => {
            setErrorMessage('');
            setErrorTitle(null);
          }}
        />
      ) : null}

      {isMobile ? (
        <Drawer
          anchor="bottom"
          open={isDialogOpen}
          onClose={handleCloseDialog}
          className="VhiDrawer-bottom"
          slotProps={{ paper: { 'aria-labelledby': 'components-buttons-subscription-button-drawer-title' } }}
        >
          <h2 id="components-buttons-subscription-button-drawer-title">
            {getDialogTitle({ subscriptionStatus, isMinor })}
          </h2>
          <Tooltip title="닫기">
            <button type="button" className="close-button" onClick={handleCloseDialog} disabled={isProcessing}>
              <CloseRoundedIcon />
            </button>
          </Tooltip>
          <div className="VhiDrawer-bottom-content">
            <form
              id="mobile-subscription-form"
              onSubmit={(event) => {
                event.preventDefault();
                void (isResumingScheduledSubscription ? handleResumeSubscription() : handleStartSubscription());
              }}
            >
              {isResumingScheduledSubscription ? (
                <Stack gap={1}>
                  <Typography variant="subtitle2">구독 취소를 철회할까요?</Typography>
                  <Typography variant="body2">현재 이용 기간은 그대로 이용할 수 있습니다.</Typography>
                  <Typography variant="body2">
                    다음 결제일에 월 {formatPrice(price ?? 0)} 원이 자동 결제되며, 이후에도 매월 자동 결제됩니다.
                  </Typography>
                </Stack>
              ) : (
                <>
                  <Stack direction="row" alignItems="center" gap={1}>
                    <Typography variant="body2">
                      {targetLabel}을 {isMinor ? '단건' : '월'} {formatPrice(price ?? 0)} 원에 구독하시겠어요?
                    </Typography>
                    {isMinor && <Chip label="1개월 구독권" color="primary" size="small" />}
                  </Stack>
                  <PaymentTerms type="subscription" disabled={isProcessing} />
                  {minorControlMode === 'guardian_auth_required' && (
                    <p className="alert warning" style={{ marginTop: '8px' }}>
                      <span>
                        결제 방침에 따라 <strong>법정대리인(부모님)의 본인인증</strong>이 필요합니다.
                      </span>
                    </p>
                  )}
                  {isMinor && minorControlMode !== 'guardian_auth_required' && (
                    <p className="alert warning" style={{ marginTop: '8px' }}>
                      <span>법정대리인 동의 없이 진행된 미성년자의 결제는 취소될 수 있습니다.</span>
                    </p>
                  )}
                </>
              )}
              {errorMessage ? (
                <p className="alert error" role="alert">
                  <ErrorOutlineRoundedIcon />
                  <span>{errorMessage}</span>
                </p>
              ) : null}
            </form>
          </div>
          <div className="drawer-dialog-actions">
            <button type="button" className="button medium cancel" onClick={handleCloseDialog} disabled={isProcessing}>
              취소
            </button>
            <button
              type="submit"
              form="mobile-subscription-form"
              className="button medium submit"
              disabled={isProcessing}
            >
              {isProcessing ? <LoadingIndicator size={20} /> : null}
              {getDialogSubmitText(subscriptionStatus)}
            </button>
          </div>
        </Drawer>
      ) : (
        <Dialog
          open={isDialogOpen}
          onClose={handleCloseDialog}
          maxWidth="xs"
          aria-labelledby="subscription-dialog-title"
          className="VhiDialog"
        >
          <DialogTitle id="subscription-dialog-title">{getDialogTitle({ subscriptionStatus, isMinor })}</DialogTitle>
          <Tooltip title="닫기">
            <button type="button" className="close-button" onClick={handleCloseDialog} disabled={isProcessing}>
              <CloseRoundedIcon />
            </button>
          </Tooltip>
          <DialogContent>
            <form
              id="desktop-subscription-form"
              onSubmit={(event) => {
                event.preventDefault();
                void (isResumingScheduledSubscription ? handleResumeSubscription() : handleStartSubscription());
              }}
            >
              {isResumingScheduledSubscription ? (
                <Stack gap={1}>
                  <Typography variant="subtitle2">구독 취소를 철회할까요?</Typography>
                  <Typography variant="body2">현재 이용 기간은 그대로 이용할 수 있습니다.</Typography>
                  <Typography variant="body2">
                    다음 결제일에 월 {formatPrice(price ?? 0)} 원이 자동 결제되며, 이후에도 매월 자동 결제됩니다.
                  </Typography>
                </Stack>
              ) : (
                <>
                  <Stack direction="row" alignItems="center" gap={1} mb={2}>
                    <Typography variant="body2">
                      {targetLabel}을 {isMinor ? '단건' : '월'} {formatPrice(price ?? 0)} 원에 구독하시겠어요?
                    </Typography>
                    {isMinor && <Chip label="1개월 구독권" color="primary" size="small" />}
                  </Stack>
                  <PaymentTerms type="subscription" disabled={isProcessing} />
                  {minorControlMode === 'guardian_auth_required' && (
                    <p className="alert warning" style={{ marginTop: '8px' }}>
                      <span>
                        결제 방침에 따라 <strong>법정대리인(부모님)의 본인인증</strong>이 필요합니다.
                      </span>
                    </p>
                  )}
                  {isMinor && minorControlMode !== 'guardian_auth_required' && (
                    <p className="alert warning" style={{ marginTop: '8px' }}>
                      <span>법정대리인 동의 없이 진행된 미성년자의 결제는 취소될 수 있습니다.</span>
                    </p>
                  )}
                </>
              )}
              {errorMessage ? (
                <p className="alert error" role="alert">
                  <ErrorOutlineRoundedIcon />
                  <span>{errorMessage}</span>
                </p>
              ) : null}
            </form>
          </DialogContent>
          <DialogActions>
            <button type="button" className="button medium close" onClick={handleCloseDialog} disabled={isProcessing}>
              취소
            </button>
            <button
              type="submit"
              form="desktop-subscription-form"
              className="button medium submit"
              disabled={isProcessing}
            >
              {isProcessing ? <LoadingIndicator size={20} /> : null}
              {getDialogSubmitText(subscriptionStatus)}
            </button>
          </DialogActions>
        </Dialog>
      )}

      {isMobile ? (
        <Drawer
          anchor="bottom"
          open={isCancelDialogOpen}
          onClose={handleCloseCancelDialog}
          className="VhiDrawer-bottom"
          slotProps={{ paper: { 'aria-labelledby': 'components-buttons-subscription-button-drawer-title-2' } }}
        >
          <h2 id="components-buttons-subscription-button-drawer-title-2">
            {getCancelDialogTitle(isRefundableCancellation)}
          </h2>
          <Tooltip title="닫기">
            <button type="button" className="close-button" onClick={handleCloseCancelDialog} disabled={isProcessing}>
              <CloseRoundedIcon />
            </button>
          </Tooltip>
          <div className="VhiDrawer-bottom-content">
            <form
              id="mobile-subscription-cancel-form"
              onSubmit={(event) => {
                event.preventDefault();
                void handleCancelSubscription();
              }}
            >
              <Stack>
                <Typography variant="subtitle2">
                  {isRefundableCancellation
                    ? `${targetLabel} 구독을 환불하시겠어요?`
                    : `${targetLabel} 구독을 취소하시겠어요?`}
                </Typography>
                <Typography variant="body2">
                  {getCancelDialogDescription({ isRefundableCancellation, refundAmount })}
                </Typography>
                {errorMessage ? (
                  <p className="alert error" role="alert">
                    <ErrorOutlineRoundedIcon />
                    <span>{errorMessage}</span>
                  </p>
                ) : null}
              </Stack>
            </form>
          </div>
          <div className="drawer-dialog-actions">
            <button
              type="button"
              className="button medium cancel"
              onClick={handleCloseCancelDialog}
              disabled={isProcessing}
            >
              아니요
            </button>
            <button
              type="submit"
              form="mobile-subscription-cancel-form"
              className="button medium danger"
              disabled={isProcessing}
            >
              {isProcessing ? <LoadingIndicator size={20} /> : null}
              {isRefundableCancellation ? '환불하기' : '구독 취소'}
            </button>
          </div>
        </Drawer>
      ) : (
        <Dialog
          open={isCancelDialogOpen}
          onClose={handleCloseCancelDialog}
          maxWidth="xs"
          aria-labelledby="subscription-cancel-dialog-title"
          className="VhiDialog"
        >
          <DialogTitle id="subscription-cancel-dialog-title">
            {getCancelDialogTitle(isRefundableCancellation)}
          </DialogTitle>
          <Tooltip title="닫기">
            <button type="button" className="close-button" onClick={handleCloseCancelDialog} disabled={isProcessing}>
              <CloseRoundedIcon />
            </button>
          </Tooltip>
          <DialogContent>
            <form
              id="desktop-subscription-cancel-form"
              onSubmit={(event) => {
                event.preventDefault();
                void handleCancelSubscription();
              }}
            >
              <Stack>
                <Typography variant="subtitle2">
                  {isRefundableCancellation
                    ? `${targetLabel} 구독을 환불하시겠어요?`
                    : `${targetLabel} 구독을 취소하시겠어요?`}
                </Typography>
                <Typography variant="body2">
                  {getCancelDialogDescription({ isRefundableCancellation, refundAmount })}
                </Typography>
                {errorMessage ? (
                  <p className="alert error" role="alert">
                    <ErrorOutlineRoundedIcon />
                    <span>{errorMessage}</span>
                  </p>
                ) : null}
              </Stack>
            </form>
          </DialogContent>
          <DialogActions>
            <button
              type="button"
              className="button medium close"
              onClick={handleCloseCancelDialog}
              disabled={isProcessing}
            >
              아니요
            </button>
            <button
              type="submit"
              form="desktop-subscription-cancel-form"
              className="button medium danger"
              disabled={isProcessing}
            >
              {isProcessing ? <LoadingIndicator size={20} /> : null}
              {isRefundableCancellation ? '환불하기' : '구독 취소'}
            </button>
          </DialogActions>
        </Dialog>
      )}
      {isMobile ? (
        <Drawer
          anchor="bottom"
          open={isIdentityDialogOpen}
          onClose={handleCloseIdentityDialog}
          className="VhiDrawer-bottom VhiDrawer-bottom-service"
          slotProps={{ paper: { 'aria-labelledby': 'components-buttons-subscription-button-drawer-title-3' } }}
        >
          <h2 id="components-buttons-subscription-button-drawer-title-3">본인인증 필요</h2>
          <Tooltip title="닫기">
            <button type="button" className="close-button" onClick={handleCloseIdentityDialog}>
              <CloseRoundedIcon />
            </button>
          </Tooltip>

          <div className="VhiDrawer-bottom-content">
            <Stack gap={1}>
              <Typography variant="subtitle2">결제를 하기 위해서는 본인인증을 하셔야 합니다.</Typography>
              <IdentityVerificationButton onVerified={handleIdentityVerified} />
            </Stack>
          </div>
          <div className="drawer-dialog-actions">
            <button type="button" onClick={handleCloseIdentityDialog}>
              닫기
            </button>
          </div>
        </Drawer>
      ) : (
        <Dialog
          open={isIdentityDialogOpen}
          onClose={handleCloseIdentityDialog}
          fullWidth
          maxWidth="xs"
          className="vh-dialog vh-alert-dialog"
        >
          <DialogTitle>본인인증 필요</DialogTitle>
          <Tooltip title="닫기">
            <button type="button" className="close-button" onClick={handleCloseIdentityDialog}>
              <CloseRoundedIcon />
            </button>
          </Tooltip>
          <DialogContent dividers>
            <Stack gap={1}>
              <Typography variant="subtitle2">결제를 하기 위해서는 본인인증을 하셔야 합니다.</Typography>
              <IdentityVerificationButton onVerified={handleIdentityVerified} />
            </Stack>
          </DialogContent>
          <DialogActions>
            <button type="button" onClick={handleCloseIdentityDialog}>
              닫기
            </button>
          </DialogActions>
        </Dialog>
      )}
      {accessGate.dialog}
    </>
  );
}
