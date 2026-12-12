'use client';

import { useState } from 'react';
import CloseRoundedIcon from '@mui/icons-material/CloseRounded';
import ErrorOutlineRoundedIcon from '@mui/icons-material/ErrorOutlineRounded';
import {
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  Drawer,
  Tooltip,
  Typography,
  useMediaQuery,
  useTheme,
} from '@mui/material';
import { LoadingIndicator } from '@/components/LoadingIndicator';

export type ProfileLinkOffer = {
  token: string | null;
  maskedEmail: string;
  userName: string;
  isFull: boolean;
};

type Props = {
  offer: ProfileLinkOffer | null;
  onClose: () => void;
  onLinked: () => void;
  onRetry: () => void;
};

const RESTRICTED_MESSAGE =
  '연동하지 않으면 이 계정에서는 결제, 후원, 작가 신청, 커뮤니티 개설 및 가입을 이용할 수 없습니다.';

export default function ProfileLinkOfferDialog({ offer, onClose, onLinked, onRetry }: Props) {
  const theme = useTheme();
  const isMobile = useMediaQuery(theme.breakpoints.down('lg'));
  const [isDeclined, setIsDeclined] = useState(false);
  const [isLinking, setIsLinking] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');
  const [isExpired, setIsExpired] = useState(false);

  const open = Boolean(offer);
  const isOfferStep = Boolean(offer && !offer.isFull && !isDeclined && !isExpired);

  function resetState() {
    setIsDeclined(false);
    setIsExpired(false);
    setErrorMessage('');
  }

  function handleClose() {
    if (isLinking) return;
    resetState();
    onClose();
  }

  function handleRetry() {
    resetState();
    onRetry();
  }

  async function handleLink() {
    if (!offer?.token || isLinking) return;

    setIsLinking(true);
    setErrorMessage('');

    try {
      const response = await fetch('/api/account/profiles/link', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({ token: offer.token }),
      });
      const data = (await response.json().catch(() => null)) as { message?: string; code?: string } | null;

      if (data?.code === 'LINK_OFFER_EXPIRED') {
        setIsExpired(true);
        return;
      }

      if (!response.ok) {
        throw new Error(data?.message || '계정을 연동하지 못했습니다.');
      }

      onLinked();
    } catch (error) {
      setErrorMessage(error instanceof Error ? error.message : '계정을 연동하지 못했습니다.');
    } finally {
      setIsLinking(false);
    }
  }

  const title = isExpired ? '연동 요청 만료' : isOfferStep ? '본인인증한 계정 확인' : '계정 연동';
  const content = offer ? (
    isExpired ? (
      <>
        <Typography variant="body2">연동 요청 시간이 지나 연동하지 못했습니다.</Typography>
        <Typography variant="body2">본인인증을 다시 진행하면 계정 연동을 이어서 할 수 있습니다.</Typography>
      </>
    ) : isOfferStep ? (
      <>
        <Typography variant="subtitle2">같은 명의로 본인인증한 계정이 있습니다.</Typography>
        <Typography variant="body2">이 계정과 연동하시겠어요?</Typography>
        <div className="paper" style={{ marginTop: '0.5rem', marginBottom: '0.5rem', gap: '0.5rem' }}>
          <Typography variant="subtitle2">{offer.userName}</Typography>
          <Typography variant="body2">({offer.maskedEmail})</Typography>
        </div>
        <Typography variant="body2">연동하면 지금 계정에서도 같은 본인인증을 사용합니다.</Typography>
        <Typography variant="body2">연동은 탈퇴하기 전까지 해제할 수 없습니다.</Typography>
        <Typography variant="body2">{RESTRICTED_MESSAGE}</Typography>
        {errorMessage ? (
          <p className="alert error">
            <ErrorOutlineRoundedIcon />
            <span>{errorMessage}</span>
          </p>
        ) : null}
      </>
    ) : offer.isFull ? (
      <>
        <Typography variant="body2">
          {offer.userName}({offer.maskedEmail}) 계정에 이미 5개의 계정이 연동되어 있어 더 연동할 수 없습니다.
        </Typography>
        <Typography variant="body2">
          이 계정에서는 결제, 후원, 작가 신청, 커뮤니티 개설 및 가입을 이용할 수 없습니다.
        </Typography>
      </>
    ) : (
      <Typography variant="body2">{RESTRICTED_MESSAGE}</Typography>
    )
  ) : null;

  const actions = isExpired ? (
    <>
      <button type="button" className="cancel-button" onClick={handleClose}>
        연동 취소
      </button>
      <button type="button" onClick={handleRetry}>
        본인인증 재진행
      </button>
    </>
  ) : isOfferStep ? (
    <>
      <button type="button" className="cancel-button" onClick={() => setIsDeclined(true)} disabled={isLinking}>
        연동하지 않기
      </button>
      <button type="button" onClick={() => void handleLink()} disabled={isLinking}>
        {isLinking ? <LoadingIndicator size={20} /> : null}
        {isLinking ? '연동 중' : '연동하기'}
      </button>
    </>
  ) : (
    <button type="button" onClick={handleClose}>
      확인
    </button>
  );

  if (isMobile) {
    return (
      <Drawer
        anchor="bottom"
        open={open}
        onClose={handleClose}
        className="VhiDrawer-bottom VhiDrawer-bottom-service"
        slotProps={{ paper: { 'aria-labelledby': 'components-modals-profile-link-offer-drawer-title' } }}
      >
        <h2 id="components-modals-profile-link-offer-drawer-title">{title}</h2>
        <Tooltip title="닫기">
          <button type="button" className="close-button" onClick={handleClose}>
            <CloseRoundedIcon />
          </button>
        </Tooltip>
        <div className="VhiDrawer-bottom-content">{content}</div>
        <div className="drawer-dialog-actions">{actions}</div>
      </Drawer>
    );
  }

  return (
    <Dialog open={open} onClose={handleClose} fullWidth maxWidth="xs" className="vh-dialog vh-alert-dialog">
      <DialogTitle>{title}</DialogTitle>
      <Tooltip title="닫기">
        <button type="button" className="close-button" onClick={handleClose}>
          <CloseRoundedIcon />
        </button>
      </Tooltip>
      <DialogContent>{content}</DialogContent>
      <DialogActions>{actions}</DialogActions>
    </Dialog>
  );
}
