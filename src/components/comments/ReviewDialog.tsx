'use client';

import { useState } from 'react';
import CloseRoundedIcon from '@mui/icons-material/CloseRounded';
import ErrorOutlineRoundedIcon from '@mui/icons-material/ErrorOutlineRounded';
import InfoOutlineRoundedIcon from '@mui/icons-material/InfoOutlineRounded';
import {
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  Drawer,
  Rating,
  Stack,
  TextField,
  Tooltip,
  useMediaQuery,
  useTheme,
} from '@mui/material';
import { LoadingIndicator } from '@/components/LoadingIndicator';

type Props = {
  open: boolean;
  siteName: string;
  boardName: string;
  contentId: string;
  onClose: () => void;
  onCreated: () => void;
};

const MAX_REVIEW_CONTENT_LENGTH = 1000;
const RATING_LABELS = ['', '별로예요', '아쉬워요', '보통이에요', '좋아요', '최고예요'];

export default function ReviewDialog({ open, siteName, boardName, contentId, onClose, onCreated }: Props) {
  const theme = useTheme();
  const isMobile = useMediaQuery(theme.breakpoints.down('lg'));
  const [rating, setRating] = useState<number | null>(null);
  const [hoverRating, setHoverRating] = useState(-1);
  const [content, setContent] = useState('');
  const [errorMessage, setErrorMessage] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const canSubmit = Boolean(rating && rating >= 1) && content.trim().length > 0 && !isSubmitting;

  function handleClose() {
    if (isSubmitting) return;

    setErrorMessage('');
    onClose();
  }

  async function submitReview() {
    if (!rating || rating < 1) {
      setErrorMessage('별점을 1개 이상 선택해 주세요.');
      return;
    }

    if (!content.trim()) {
      setErrorMessage('리뷰 내용을 입력해 주세요.');
      return;
    }

    setIsSubmitting(true);
    setErrorMessage('');

    try {
      const response = await fetch(
        `/api/boards/${encodeURIComponent(boardName)}/${encodeURIComponent(contentId)}/reviews`,
        {
          method: 'POST',
          credentials: 'include',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ siteName, rating, content }),
        },
      );
      const result = (await response.json().catch(() => null)) as { ok?: boolean; error?: string } | null;

      if (!response.ok || !result?.ok) {
        setErrorMessage(result?.error ?? '리뷰를 저장하지 못했습니다.');
        return;
      }

      setRating(null);
      setHoverRating(-1);
      setContent('');
      onCreated();
    } catch {
      setErrorMessage('리뷰를 저장하지 못했습니다.');
    } finally {
      setIsSubmitting(false);
    }
  }

  const body = (
    <Stack gap={1.5}>
      <p className="alert info">
        <InfoOutlineRoundedIcon />
        <span>
          리뷰는 글 작성자와 운영진이 이 글에 대한 평가를 확인하는 용도로만 쓰이며 다른 분들에게는 공개되지 않습니다.
          누가 남긴 리뷰인지는 누구에게도 공개되지 않고, 남긴 뒤에는 고치거나 지울 수 없습니다.
        </span>
      </p>
      <Stack alignItems="center" gap={0.5} sx={{ py: 1 }}>
        <Rating
          value={rating}
          onChange={(_event, value) => setRating(value)}
          onChangeActive={(_event, value) => setHoverRating(value)}
          disabled={isSubmitting}
          aria-label="별점"
          sx={{ fontSize: '2.5rem' }}
        />
        <span aria-live="polite" style={{ minHeight: '1.5em', fontWeight: 600 }}>
          {RATING_LABELS[hoverRating > 0 ? hoverRating : (rating ?? 0)] || '별을 눌러 평가해 주세요.'}
        </span>
      </Stack>
      <TextField
        fullWidth
        multiline
        minRows={4}
        size="small"
        placeholder="리뷰를 남겨 주세요."
        value={content}
        onChange={(event) => setContent(Array.from(event.target.value).slice(0, MAX_REVIEW_CONTENT_LENGTH).join(''))}
        disabled={isSubmitting}
      />
      {errorMessage ? (
        <p className="alert error" role="alert">
          <ErrorOutlineRoundedIcon />
          <span>{errorMessage}</span>
        </p>
      ) : null}
    </Stack>
  );

  const closeButton = (
    <Tooltip title="닫기">
      <button type="button" className="close-button" onClick={handleClose}>
        <CloseRoundedIcon />
      </button>
    </Tooltip>
  );

  const submitButton = (
    <button type="button" onClick={() => void submitReview()} disabled={!canSubmit}>
      {isSubmitting ? <LoadingIndicator size={20} /> : null}
      등록
    </button>
  );

  if (isMobile) {
    return (
      <Drawer
        anchor="bottom"
        open={open}
        onClose={handleClose}
        className="VhiDrawer-bottom VhiDrawer-bottom-service"
        slotProps={{ paper: { 'aria-labelledby': 'components-comments-review-dialog-drawer-title' } }}
      >
        <h2 id="components-comments-review-dialog-drawer-title">리뷰쓰기</h2>
        {closeButton}
        <div className="VhiDrawer-bottom-content">{body}</div>
        <div className="drawer-dialog-actions">
          <button type="button" className="cancel-button" onClick={handleClose}>
            취소
          </button>
          {submitButton}
        </div>
      </Drawer>
    );
  }

  return (
    <Dialog
      open={open}
      onClose={handleClose}
      fullWidth
      maxWidth="xs"
      className="vh-dialog vh-alert-dialog"
      aria-labelledby="components-comments-review-dialog-title"
    >
      <DialogTitle id="components-comments-review-dialog-title">리뷰쓰기</DialogTitle>
      {closeButton}
      <DialogContent>{body}</DialogContent>
      <DialogActions>
        <button type="button" className="cancel-button" onClick={handleClose}>
          취소
        </button>
        {submitButton}
      </DialogActions>
    </Dialog>
  );
}
