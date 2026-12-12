'use client';

import { useEffect, useRef, useState } from 'react';
import CloseRoundedIcon from '@mui/icons-material/CloseRounded';
import SellOutlinedIcon from '@mui/icons-material/SellOutlined';
import {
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
import PortOne from '@portone/browser-sdk/v2';
import { requestGuardianIdentityVerification } from '@/lib/identity/requestGuardianVerification';
import { withPaymentReturnPath } from '@/lib/payments/paymentResult';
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

type PostPurchaseStartResponse = {
  ok?: boolean;
  alreadyPurchased?: boolean;
  storeId?: string;
  channelKey?: string;
  paymentId?: string;
  orderNo?: string;
  orderName?: string;
  amount?: number;
  redirectUrl?: string;
  failUrl?: string;
  error?: string;
  guardianAuthRequired?: boolean;
  paymentCustomerRequired?: boolean;
  paymentEmailRequired?: boolean;
  paymentPhoneRequired?: boolean;
  customerEmail?: string;
  customerPhone?: string;
  customerName?: string;
};

type Props = {
  siteName: string;
  boardName: string;
  contentId: string;
  price: number;
  buttonText?: string;
  buttonClassName?: string;
  hideButtonIcon?: boolean;
  popup?: boolean;
  disabled?: boolean;
  redirectUrl?: string;
  failUrl?: string;
  successUrl?: string;
  onProcessingChange?: (isProcessing: boolean) => void;
  onMenuItemChange?: (menuItem: ReportMenuItem | null) => void;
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

function getSuccessUrl({ siteName, boardName, contentId, successUrl }: Props) {
  if (successUrl) {
    return successUrl;
  }

  return `/${siteName}/${boardName}/${contentId}/purchase/success`;
}

function getFailUrl({ siteName, boardName, contentId, failUrl }: Props) {
  if (failUrl) {
    return failUrl;
  }

  return `/${siteName}/${boardName}/${contentId}/purchase/fail`;
}

export default function PostPurchaseButton(props: Props) {
  const siteInitialData = useSiteInitialData();
  const identityStatus = siteInitialData?.identityStatus as IdentityStatusResponse | null;
  const {
    siteName,
    boardName,
    contentId,
    price,
    buttonText,
    buttonClassName,
    hideButtonIcon = false,
    popup,
    disabled = false,
    onProcessingChange,
    onMenuItemChange,
  } = props;

  const [errorMessage, setErrorMessage] = useState('');
  const [errorTitle, setErrorTitle] = useState<string | null>(null);
  const [isProcessing, setIsProcessing] = useState(false);
  const [isConfirmOpen, setIsConfirmOpen] = useState(false);
  const hasIdentity = Boolean(identityStatus?.exists);
  const isMinor = Boolean(
    identityStatus?.exists && identityStatus.identity && !isAdult(identityStatus.identity.birth_date),
  );
  const isUnder14Age = Boolean(
    identityStatus?.exists && identityStatus.identity && isUnder14(identityStatus.identity.birth_date),
  );
  const [isIdentityDialogOpen, setIsIdentityDialogOpen] = useState(false);
  const [isPaymentCustomerDialogOpen, setIsPaymentCustomerDialogOpen] = useState(false);
  const [needsPaymentEmail, setNeedsPaymentEmail] = useState(true);
  const [needsPaymentPhone, setNeedsPaymentPhone] = useState(true);
  const purchaseAvailable = siteInitialData?.purchaseAvailable ?? false;
  const [minorControlMode, setMinorControlMode] = useState<MinorPaymentControlResult['mode']>(null);

  const theme = useTheme();
  const isMobile = useMediaQuery(theme.breakpoints.down('lg'));
  const minorPaymentControl = useMinorPaymentControl({
    onResolved: handleMinorPaymentControl,
    onError: setErrorMessage,
  });
  const purchaseButtonLabel = minorControlMode === 'guardian_auth_required' ? '부모님 인증하고 소장' : '포스팅 소장';
  const triggerButtonLabel = buttonText ?? purchaseButtonLabel;
  const isTriggerVisible = purchaseAvailable && !isUnder14Age;
  const isTriggerDisabled = disabled || isProcessing || minorPaymentControl.isChecking;
  const accessGate = useSiteAccessGate(siteName);
  const menuItemActionReference = useRef(() => {});

  function handleStartPayment() {
    if (!accessGate.check()) return;
    minorPaymentControl.check();
  }

  useEffect(() => {
    menuItemActionReference.current = handleStartPayment;
  });

  useEffect(() => {
    if (!onMenuItemChange) {
      return;
    }

    onMenuItemChange(
      isTriggerVisible
        ? {
            label: triggerButtonLabel,
            icon: <SellOutlinedIcon fontSize="small" />,
            disabled: isTriggerDisabled,
            onClick: () => menuItemActionReference.current(),
          }
        : null,
    );
  }, [onMenuItemChange, isTriggerVisible, triggerButtonLabel, isTriggerDisabled]);

  useEffect(() => {
    return () => onMenuItemChange?.(null);
  }, [onMenuItemChange]);

  function updateProcessing(nextIsProcessing: boolean) {
    setIsProcessing(nextIsProcessing);
    onProcessingChange?.(nextIsProcessing);
  }

  function handleOpenConfirm() {
    if (!hasIdentity) {
      setIsIdentityDialogOpen(true);
      return;
    }
    setErrorMessage('');
    setErrorTitle(null);
    setIsConfirmOpen(true);
  }

  async function handleMinorPaymentControl(result: MinorPaymentControlResult) {
    setMinorControlMode(result.mode);

    if (result.isBlocked) {
      setErrorTitle('포스팅 구매');
      setErrorMessage('이 계정은 만 19세가 될 때까지 결제 · 구매 · 후원을 이용할 수 없습니다.');
      return;
    }

    if (popup) {
      await handlePurchase();
      return;
    }

    handleOpenConfirm();
  }

  function handleCloseConfirm() {
    if (isProcessing) {
      return;
    }

    setIsConfirmOpen(false);
  }

  function handleCloseIdentityDialog() {
    setIsIdentityDialogOpen(false);
  }

  function handleIdentityVerified() {
    handleCloseIdentityDialog();
    window.requestAnimationFrame(() => window.location.reload());
  }

  async function handlePurchase(guardianIdentityVerificationId?: string) {
    try {
      setErrorMessage('');
      setErrorTitle(null);

      updateProcessing(true);

      const response = await fetch('/api/payments/portone/purchase/start', {
        method: 'POST',
        credentials: 'include',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          siteName,
          boardName,
          contentId,
          successUrl: withPaymentReturnPath(getSuccessUrl(props)),
          failUrl: withPaymentReturnPath(getFailUrl(props)),
          guardianIdentityVerificationId,
        }),
      });

      const result = (await response.json().catch(() => null)) as PostPurchaseStartResponse | null;

      if (!response.ok) {
        if (result?.paymentCustomerRequired) {
          updateProcessing(false);
          setIsConfirmOpen(false);
          setNeedsPaymentEmail(Boolean(result.paymentEmailRequired));
          setNeedsPaymentPhone(Boolean(result.paymentPhoneRequired));
          setIsPaymentCustomerDialogOpen(true);
          return;
        }
        if (result?.guardianAuthRequired && !guardianIdentityVerificationId) {
          updateProcessing(false);
          await handlePurchase(await requestGuardianIdentityVerification());
          return;
        }
        setErrorTitle(response.status < 500 ? '포스팅 구매' : null);
        throw new Error(result?.error ?? '포스팅 구매를 시작하지 못했습니다.');
      }

      if (result?.alreadyPurchased) {
        window.location.reload();
        return;
      }

      if (
        !result?.storeId ||
        !result.channelKey ||
        !result.paymentId ||
        !result.orderName ||
        !result.amount ||
        !result.customerEmail ||
        !result.customerPhone ||
        !result.customerName ||
        !result.redirectUrl
      ) {
        setErrorTitle(null);
        throw new Error('포스팅 구매 결제 정보가 올바르지 않습니다.');
      }

      await PortOne.requestPayment({
        storeId: result.storeId,
        channelKey: result.channelKey,
        paymentId: result.paymentId,
        orderName: result.orderName,
        totalAmount: result.amount,
        currency: 'CURRENCY_KRW',
        payMethod: 'CARD',
        customer: {
          fullName: result.customerName,
          email: result.customerEmail,
          phoneNumber: result.customerPhone,
        },
        redirectUrl: result.redirectUrl,
        forceRedirect: true,
      });
    } catch (unknownError) {
      if (unknownError instanceof Error) {
        setErrorMessage(unknownError.message || '포스팅 구매를 시작하지 못했습니다.');
      } else {
        setErrorMessage('포스팅 구매를 시작하지 못했습니다.');
      }

      updateProcessing(false);
    }
  }

  function renderPurchaseConsent() {
    return (
      <div style={{ marginTop: 20 }}>
        <PaymentTerms type="purchase" disabled={isProcessing} />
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
      </div>
    );
  }

  if (!purchaseAvailable) {
    return;
  }

  if (isUnder14Age) {
    return null;
  }

  const triggerButtonClassName = buttonClassName ?? styles.button;
  const purchaseQuestion = `포스팅을 ${price.toLocaleString('ko-KR')} 원에 소장하시겠어요?`;

  return (
    <>
      <PaymentEmailDialog
        open={isPaymentCustomerDialogOpen}
        onClose={() => setIsPaymentCustomerDialogOpen(false)}
        requireEmail={needsPaymentEmail}
        requirePhone={needsPaymentPhone}
        onSaved={() => void handlePurchase()}
      />
      {popup ? (
        <>
          {renderPurchaseConsent()}
          <Stack gap={1.5}>
            <button
              type="button"
              className="button medium submit"
              onClick={handleStartPayment}
              disabled={isTriggerDisabled}
            >
              {isProcessing || minorPaymentControl.isChecking ? <LoadingIndicator size={20} /> : null}
              <strong>{purchaseButtonLabel}</strong>
            </button>
          </Stack>
        </>
      ) : onMenuItemChange ? null : (
        <button
          type="button"
          className={triggerButtonClassName}
          onClick={handleStartPayment}
          disabled={isTriggerDisabled}
        >
          {isProcessing || minorPaymentControl.isChecking ? <LoadingIndicator size={20} /> : null}
          {hideButtonIcon ? null : <SellOutlinedIcon />}
          <strong>{triggerButtonLabel}</strong>
        </button>
      )}

      {isMobile ? (
        <Drawer
          anchor="bottom"
          open={isConfirmOpen}
          onClose={handleCloseConfirm}
          className="VhiDrawer-bottom"
          slotProps={{ paper: { 'aria-labelledby': 'components-buttons-post-purchase-button-drawer-title' } }}
        >
          <h2 id="components-buttons-post-purchase-button-drawer-title">포스팅 소장</h2>
          <button type="button" className="close-button" onClick={handleCloseConfirm} disabled={isProcessing}>
            <CloseRoundedIcon />
          </button>

          <div className="VhiDrawer-bottom-content">
            <form
              id="mobile-post-purchase-form"
              onSubmit={(event) => {
                event.preventDefault();
                void handlePurchase();
              }}
            >
              <Stack>
                <Typography variant="body2">{purchaseQuestion}</Typography>
                {renderPurchaseConsent()}
              </Stack>
            </form>
          </div>
          <div className="drawer-dialog-actions">
            <button type="button" className="button medium cancel" onClick={handleCloseConfirm} disabled={isProcessing}>
              취소
            </button>
            <button
              type="submit"
              form="mobile-post-purchase-form"
              className="button medium submit"
              disabled={disabled || isProcessing}
            >
              {isProcessing ? <LoadingIndicator size={20} /> : null}
              {minorControlMode === 'guardian_auth_required' ? '부모님 인증하고 결제' : '결제하기'}
            </button>
          </div>
        </Drawer>
      ) : (
        <Dialog
          open={isConfirmOpen}
          onClose={handleCloseConfirm}
          maxWidth="xs"
          aria-labelledby="post-purchase-dialog-title"
          className="VhiDialog"
        >
          <DialogTitle id="post-purchase-dialog-title">포스팅 소장</DialogTitle>
          <button type="button" className="close-button" onClick={handleCloseConfirm} disabled={isProcessing}>
            <CloseRoundedIcon />
          </button>

          <DialogContent>
            <form
              id="desktop-post-purchase-form"
              onSubmit={(event) => {
                event.preventDefault();
                void handlePurchase();
              }}
            >
              <Stack>
                <Typography variant="body2">{purchaseQuestion}</Typography>
                {renderPurchaseConsent()}
              </Stack>
            </form>
          </DialogContent>

          <DialogActions>
            <button type="button" className="button medium close" onClick={handleCloseConfirm} disabled={isProcessing}>
              취소
            </button>
            <button
              type="submit"
              form="desktop-post-purchase-form"
              className="button medium submit"
              disabled={disabled || isProcessing}
            >
              {isProcessing ? <LoadingIndicator size={20} /> : null}
              {minorControlMode === 'guardian_auth_required' ? '부모님 인증하고 결제' : '결제하기'}
            </button>
          </DialogActions>
        </Dialog>
      )}

      <FormErrorDialog
        open={Boolean(errorMessage)}
        title={errorTitle}
        messages={errorMessage ? [errorMessage] : []}
        onClose={() => setErrorMessage('')}
      />
      {isMobile ? (
        <Drawer
          anchor="bottom"
          open={isIdentityDialogOpen}
          onClose={handleCloseIdentityDialog}
          className="VhiDrawer-bottom VhiDrawer-bottom-service"
          slotProps={{ paper: { 'aria-labelledby': 'components-buttons-post-purchase-button-drawer-title-2' } }}
        >
          <h2 id="components-buttons-post-purchase-button-drawer-title-2">본인인증 필요</h2>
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
