'use client';

import { useState } from 'react';
import { usePathname, useSearchParams } from 'next/navigation';
import ErrorOutlineRoundedIcon from '@mui/icons-material/ErrorOutlineRounded';
import InfoOutlineRoundedIcon from '@mui/icons-material/InfoOutlineRounded';
import { Dialog, DialogActions, DialogContent, DialogTitle, Drawer, useMediaQuery, useTheme } from '@mui/material';
import {
  isPaymentResultKind,
  PAYMENT_MESSAGE_PARAM,
  PAYMENT_RESULT_PARAM,
  removePaymentResultParams,
} from '@/lib/payments/paymentResult';

export default function PaymentResultPopup() {
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const theme = useTheme();
  const isMobile = useMediaQuery(theme.breakpoints.down('lg'));
  const [closedSearch, setClosedSearch] = useState('');
  const search = searchParams.toString();
  const kind = searchParams.get(PAYMENT_RESULT_PARAM);

  if (!isPaymentResultKind(kind)) {
    return null;
  }

  const isSuccess = kind === 'success';
  const title = isSuccess ? '결제 성공' : '결제 실패';
  const message =
    searchParams.get(PAYMENT_MESSAGE_PARAM) || (isSuccess ? '결제가 완료되었습니다.' : '결제를 완료하지 못했습니다.');
  const isOpen = closedSearch !== search;

  function handleClose() {
    setClosedSearch(search);
  }

  function handleExited() {
    window.history.replaceState(null, '', removePaymentResultParams(`${pathname}?${search}`));
  }

  const messageContent = (
    <p className={`alert ${isSuccess ? 'popup-info' : 'popup-error'}`}>
      {isSuccess ? <InfoOutlineRoundedIcon /> : <ErrorOutlineRoundedIcon />}
      <span>{message}</span>
    </p>
  );

  return isMobile ? (
    <Drawer
      anchor="bottom"
      open={isOpen}
      onClose={handleClose}
      className="VhiDrawer-bottom VhiDrawer-bottom-service"
      slotProps={{
        paper: { role: 'alertdialog', 'aria-labelledby': 'payment-result-drawer-title' },
        transition: { onExited: handleExited },
      }}
    >
      <h2 id="payment-result-drawer-title">{title}</h2>
      <div className="VhiDrawer-bottom-content">{messageContent}</div>
      <div className="drawer-dialog-actions">
        <button type="button" onClick={handleClose}>
          확인
        </button>
      </div>
    </Drawer>
  ) : (
    <Dialog
      open={isOpen}
      onClose={handleClose}
      fullWidth
      maxWidth="xs"
      className="vh-dialog vh-alert-dialog"
      aria-labelledby="payment-result-dialog-title"
      slotProps={{ paper: { role: 'alertdialog' }, transition: { onExited: handleExited } }}
    >
      <DialogTitle id="payment-result-dialog-title">{title}</DialogTitle>
      <DialogContent>{messageContent}</DialogContent>
      <DialogActions>
        <button type="button" onClick={handleClose}>
          확인
        </button>
      </DialogActions>
    </Dialog>
  );
}
