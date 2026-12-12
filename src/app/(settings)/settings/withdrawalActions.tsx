'use client';

import { useEffect, useState } from 'react';
import ErrorOutlineRoundedIcon from '@mui/icons-material/ErrorOutlineRounded';
import ExpandMoreIcon from '@mui/icons-material/ExpandMore';
import {
  Accordion,
  AccordionDetails,
  AccordionSummary,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  Drawer,
  Grid,
  MenuItem,
  Stack,
  TextField,
  Typography,
  useMediaQuery,
  useTheme,
} from '@mui/material';
import { logoutCurrentProfile } from '@/lib/auth/profileSwitch';
import { LoadingIndicator } from '@/components/LoadingIndicator';
import { SelectCheckAdornment } from '@/components/SelectWithCheck';
import styles from '@/app/settings.module.sass';

type WithdrawalResponse = {
  ok?: boolean;
  error?: string;
};

type SuccessorCandidate = {
  stigmaId: string;
  userName: string;
  maskedEmail: string;
};

export default function WithdrawalActions() {
  const theme = useTheme();
  const isMobile = useMediaQuery(theme.breakpoints.down('lg'));
  const [isExpanded, setIsExpanded] = useState(false);
  const [successorCandidates, setSuccessorCandidates] = useState<SuccessorCandidate[]>([]);
  const [successorId, setSuccessorId] = useState('');
  const [isConfirmOpen, setIsConfirmOpen] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');

  const needsSuccessor = successorCandidates.length > 0;

  useEffect(() => {
    let isCancelled = false;

    fetch('/api/account/withdrawal', { credentials: 'include' })
      .then((response) => (response.ok ? response.json() : null))
      .then((data: { successorCandidates?: SuccessorCandidate[] } | null) => {
        if (!isCancelled) setSuccessorCandidates(data?.successorCandidates ?? []);
      })
      .catch(() => null);

    return () => {
      isCancelled = true;
    };
  }, []);

  function handleCloseConfirm() {
    if (isSubmitting) {
      return;
    }

    setIsConfirmOpen(false);
  }

  async function handleSubmit() {
    if (isSubmitting || (needsSuccessor && !successorId)) {
      return;
    }

    try {
      setErrorMessage('');
      setIsSubmitting(true);

      const response = await fetch('/api/account/withdrawal', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({ successorId: needsSuccessor ? successorId : null }),
      });
      const result = (await response.json()) as WithdrawalResponse;

      if (!response.ok) {
        throw new Error(result.error || '탈퇴 신청에 실패했습니다.');
      }

      await logoutCurrentProfile('/');
    } catch (unknownError) {
      if (unknownError instanceof Error) {
        setErrorMessage(unknownError.message || '탈퇴 신청에 실패했습니다.');
      } else {
        setErrorMessage('탈퇴 신청에 실패했습니다.');
      }
      setIsConfirmOpen(false);
      setIsSubmitting(false);
    }
  }

  const successorSelect = needsSuccessor ? (
    <Stack gap={1} sx={{ marginTop: 2 }}>
      <Typography id="settings-withdrawal-successor-label" variant="subtitle2">
        새 대표 프로필
      </Typography>
      <TextField
        select
        fullWidth
        size="small"
        value={successorId}
        slotProps={{
          select: { labelId: 'settings-withdrawal-successor-label', displayEmpty: true },
          input: { startAdornment: <SelectCheckAdornment /> },
        }}
        onChange={(event) => setSuccessorId(event.target.value)}
      >
        <MenuItem value="" disabled>
          새 대표 프로필 선택
        </MenuItem>
        {successorCandidates.map((profile) => (
          <MenuItem key={profile.stigmaId} value={profile.stigmaId}>
            {profile.userName} ({profile.maskedEmail})
          </MenuItem>
        ))}
      </TextField>
    </Stack>
  ) : null;

  return (
    <Grid size={12} className={styles.grid}>
      <Accordion
        expanded={isExpanded}
        onChange={(_event, expanded) => setIsExpanded(expanded)}
        disableGutters
        variant="outlined"
        className={`paper ${styles.paper}`}
      >
        <AccordionSummary expandIcon={<ExpandMoreIcon />}>
          <Typography variant="subtitle2" component="strong">
            데브허브 탈퇴
          </Typography>
        </AccordionSummary>
        <AccordionDetails>
          <Stack gap={2}>
            <Typography variant="body2">탈퇴 신청 후 30일 내에 취소할 수 있습니다.</Typography>
            <Typography variant="body2">
              탈퇴 신청과 함께 구독과 멤버십의 다음 결제가 취소되며, 탈퇴 신청을 취소해도 자동 복구되지 않습니다.
            </Typography>
            <Typography variant="body2">
              탈퇴가 확정되면 작성한 글과 댓글은 남고, 작성자는 &apos;탈퇴한 유저&apos;로 표시됩니다.
            </Typography>
            {needsSuccessor ? (
              <>
                <Typography variant="body2">
                  지금 프로필은 연결된 프로필들의 대표 프로필입니다. 탈퇴를 신청할 때 연결된 프로필 중에서 새 대표
                  프로필을 골라야 합니다.
                </Typography>
                <Typography variant="body2">
                  탈퇴가 확정되면 본인인증 정보가 새 대표 프로필로 옮겨지고, 연결된 프로필들은 새 대표 프로필의
                  본인인증을 함께 사용합니다. 지금 프로필로 구입한 멤버십은 연결된 프로필에서 더 이상 사용할 수
                  없습니다. 탈퇴 신청을 취소하면 대표 프로필은 그대로 유지됩니다.
                </Typography>
              </>
            ) : null}
            <Stack direction="row" justifyContent="flex-end">
              <button type="button" className="button small danger" onClick={() => setIsConfirmOpen(true)}>
                탈퇴 신청
              </button>
            </Stack>
            {errorMessage ? (
              <p className="alert error" role="alert">
                <ErrorOutlineRoundedIcon />
                <span>{errorMessage}</span>
              </p>
            ) : null}
          </Stack>
        </AccordionDetails>
      </Accordion>

      {isMobile ? (
        <Drawer
          anchor="bottom"
          open={isConfirmOpen}
          onClose={handleCloseConfirm}
          className="VhiDrawer-bottom VhiDrawer-bottom-service"
          slotProps={{ paper: { 'aria-labelledby': 'settings-withdrawal-actions-drawer-title' } }}
        >
          <h2 id="settings-withdrawal-actions-drawer-title">데브허브 탈퇴</h2>
          <form
            id="mobile-withdrawal-form"
            className="VhiDrawer-bottom-content"
            onSubmit={(event) => {
              event.preventDefault();
              void handleSubmit();
            }}
          >
            <Typography variant="body2">탈퇴를 신청하시겠어요?</Typography>
            {successorSelect}
          </form>
          <div className="drawer-dialog-actions">
            <button type="button" className="cancel-button" onClick={handleCloseConfirm} disabled={isSubmitting}>
              취소
            </button>
            <button
              type="submit"
              form="mobile-withdrawal-form"
              className="danger-button"
              disabled={isSubmitting || (needsSuccessor && !successorId)}
            >
              {isSubmitting ? <LoadingIndicator size={20} /> : null}
              탈퇴 신청
            </button>
          </div>
        </Drawer>
      ) : (
        <Dialog
          open={isConfirmOpen}
          onClose={handleCloseConfirm}
          fullWidth
          maxWidth="xs"
          className="vh-dialog vh-alert-dialog"
        >
          <DialogTitle>데브허브 탈퇴</DialogTitle>
          <DialogContent>
            <form
              id="desktop-withdrawal-form"
              onSubmit={(event) => {
                event.preventDefault();
                void handleSubmit();
              }}
            >
              <Typography variant="body2">탈퇴를 신청하시겠어요?</Typography>
              {successorSelect}
            </form>
          </DialogContent>
          <DialogActions>
            <button type="button" className="cancel-button" onClick={handleCloseConfirm} disabled={isSubmitting}>
              취소
            </button>
            <button
              type="submit"
              form="desktop-withdrawal-form"
              className="danger-button"
              disabled={isSubmitting || (needsSuccessor && !successorId)}
            >
              {isSubmitting ? <LoadingIndicator size={20} /> : null}
              탈퇴 신청
            </button>
          </DialogActions>
        </Dialog>
      )}
    </Grid>
  );
}
