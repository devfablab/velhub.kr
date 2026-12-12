'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import CloseRoundedIcon from '@mui/icons-material/CloseRounded';
import {
  Dialog,
  DialogActions,
  DialogContent,
  DialogContentText,
  DialogTitle,
  Drawer,
  Tooltip,
  useMediaQuery,
  useTheme,
} from '@mui/material';
import { useSiteHeader } from '@/app/(site)/[siteName]/SiteHeaderContext';

type AccessType = 'login' | 'join' | 'pending';

export function useSiteAccessGate(siteName: string) {
  const siteHeader = useSiteHeader();
  const router = useRouter();
  const theme = useTheme();
  const isMobile = useMediaQuery(theme.breakpoints.down('lg'));
  const [accessType, setAccessType] = useState<AccessType | null>(null);

  function getAccessType(): AccessType | null {
    if (!siteHeader?.isLoggedIn) return 'login';
    if (siteHeader.siteType !== 'community') return null;
    if (!siteHeader.join) return 'join';
    if (siteHeader.isApproval === false) return 'pending';
    return null;
  }

  function check() {
    const nextAccessType = getAccessType();
    setAccessType(nextAccessType);
    return nextAccessType === null;
  }

  function handleClose() {
    setAccessType(null);
  }

  const dialogContent =
    accessType === 'login'
      ? {
          title: '로그인 필요',
          content: '로그인이 필요한 서비스입니다.',
          cancelLabel: '취소',
          confirmLabel: '로그인',
          onConfirm: () => router.push('/auth/sign-in'),
        }
      : accessType === 'join'
        ? {
            title: '커뮤니티 가입 필요',
            content: '커뮤니티 가입 후 이용할 수 있습니다.',
            cancelLabel: '취소',
            confirmLabel: '가입하기',
            onConfirm: () =>
              router.push(siteHeader?.invite && siteHeader.inviteHref ? siteHeader.inviteHref : `/${siteName}/join`),
          }
        : {
            title: '가입 승인 대기 중',
            content: '가입 신청이 완료되었지만 아직 승인되지 않았습니다.\n운영자 승인 후 이용할 수 있습니다.',
            cancelLabel: null,
            confirmLabel: '확인',
            onConfirm: handleClose,
          };

  const isOpen = accessType !== null;

  const dialog = isMobile ? (
    <Drawer
      anchor="bottom"
      open={isOpen}
      onClose={handleClose}
      className="VhiDrawer-bottom VhiDrawer-bottom-service"
      slotProps={{ paper: { 'aria-labelledby': 'components-modals-site-access-dialog-drawer-title' } }}
    >
      <h2 id="components-modals-site-access-dialog-drawer-title">{dialogContent.title}</h2>
      <Tooltip title={`${dialogContent.title} 닫기`}>
        <button type="button" className="close-button" onClick={handleClose}>
          <CloseRoundedIcon />
        </button>
      </Tooltip>
      <div className="VhiDrawer-bottom-content">
        <p style={{ whiteSpace: 'pre-wrap', overflowWrap: 'anywhere' }}>{dialogContent.content}</p>
      </div>
      <div className="drawer-dialog-actions">
        {dialogContent.cancelLabel ? (
          <button type="button" onClick={handleClose} className="cancel-button">
            {dialogContent.cancelLabel}
          </button>
        ) : null}
        <button type="button" onClick={dialogContent.onConfirm}>
          {dialogContent.confirmLabel}
        </button>
      </div>
    </Drawer>
  ) : (
    <Dialog open={isOpen} onClose={handleClose} maxWidth="xs" className="vh-dialog vh-alert-dialog">
      <DialogTitle>{dialogContent.title}</DialogTitle>
      <Tooltip title={`${dialogContent.title} 닫기`}>
        <button type="button" className="close-button" onClick={handleClose}>
          <CloseRoundedIcon />
        </button>
      </Tooltip>
      <DialogContent>
        <DialogContentText sx={{ whiteSpace: 'pre-wrap', overflowWrap: 'anywhere' }}>
          {dialogContent.content}
        </DialogContentText>
      </DialogContent>
      <DialogActions>
        {dialogContent.cancelLabel ? (
          <button type="button" className="cancel-button" onClick={handleClose}>
            {dialogContent.cancelLabel}
          </button>
        ) : null}
        <button type="button" onClick={dialogContent.onConfirm}>
          {dialogContent.confirmLabel}
        </button>
      </DialogActions>
    </Dialog>
  );

  return { check, dialog };
}
