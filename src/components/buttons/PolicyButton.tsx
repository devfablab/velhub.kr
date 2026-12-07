'use client';

import { type ReactNode, useState } from 'react';
import CloseRoundedIcon from '@mui/icons-material/CloseRounded';
import ErrorOutlineRoundedIcon from '@mui/icons-material/ErrorOutlineRounded';
import {
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  Drawer,
  Stack,
  Tooltip,
  Typography,
  useMediaQuery,
  useTheme,
} from '@mui/material';
import type { PolicyName } from '@/lib/service/policy';
import { LoadingIndicator } from '@/components/LoadingIndicator';
import EmbeddedContentHtml from '@/components/service/EmbeddedContentHtml';

type PolicyData = {
  subject: string;
  contentHtml: string | null;
  contentMarkdown: string | null;
  markdownStatus: string | null;
  isBlogBoard: boolean;
};

type PolicyResponse = Partial<PolicyData> & { error?: string };

type Props = {
  policyName: PolicyName;
  className?: string;
  children: ReactNode;
};

const policyRequests = new Map<PolicyName, Promise<PolicyData>>();

async function requestPolicy(policyName: PolicyName) {
  const response = await fetch(`/api/policies/${policyName}`);
  const result = (await response.json().catch(() => null)) as PolicyResponse | null;

  if (!response.ok || !result?.subject) {
    throw new Error(result?.error ?? '글을 불러오지 못했습니다.');
  }

  return {
    subject: result.subject,
    contentHtml: result.contentHtml ?? null,
    contentMarkdown: result.contentMarkdown ?? null,
    markdownStatus: result.markdownStatus ?? null,
    isBlogBoard: result.isBlogBoard === true,
  };
}

function loadPolicy(policyName: PolicyName) {
  const savedRequest = policyRequests.get(policyName);

  if (savedRequest) return savedRequest;

  const request = requestPolicy(policyName);

  policyRequests.set(policyName, request);
  request.catch(() => policyRequests.delete(policyName));

  return request;
}

export default function PolicyButton({ policyName, className, children }: Props) {
  const [policy, setPolicy] = useState<PolicyData | null>(null);
  const [errorMessage, setErrorMessage] = useState('');
  const [open, setOpen] = useState(false);
  const theme = useTheme();
  const isMobile = useMediaQuery(theme.breakpoints.down('lg'));
  const titleId = `policy-${policyName}-title`;

  function handlePreload() {
    void loadPolicy(policyName).catch(() => undefined);
  }

  function handleOpen() {
    setErrorMessage('');
    setOpen(true);

    loadPolicy(policyName)
      .then((loadedPolicy) => setPolicy(loadedPolicy))
      .catch((error: unknown) => setErrorMessage(error instanceof Error ? error.message : '글을 불러오지 못했습니다.'));
  }

  function handleClose() {
    setOpen(false);
  }

  const title = policy?.subject ?? '';
  const content = policy ? (
    <EmbeddedContentHtml
      contentHtml={policy.contentHtml}
      contentMarkdown={policy.contentMarkdown}
      markdownStatus={policy.markdownStatus}
      themeMode={theme.palette.mode === 'dark' ? 'dark' : 'light'}
      className="viewer"
      footnoteEnabled={policy.isBlogBoard}
    />
  ) : errorMessage ? (
    <p className="alert error">
      <ErrorOutlineRoundedIcon />
      <span>{errorMessage}</span>
    </p>
  ) : (
    <Stack direction="row" alignItems="center" justifyContent="center" gap={1} sx={{ py: 4 }}>
      <LoadingIndicator size={20} />
      <Typography variant="body2">약관을 불러오는 중입니다.</Typography>
    </Stack>
  );

  return (
    <>
      <button
        type="button"
        className={className}
        onPointerEnter={handlePreload}
        onPointerDown={handlePreload}
        onFocus={handlePreload}
        onClick={handleOpen}
      >
        {children}
      </button>
      {isMobile ? (
        <Drawer
          anchor="bottom"
          open={open}
          onClose={handleClose}
          className="VhiDrawer-bottom"
          slotProps={{ paper: { 'aria-labelledby': title ? titleId : undefined } }}
        >
          {title ? <h2 id={titleId}>{title}</h2> : null}
          <Tooltip title="닫기">
            <button type="button" className="close-button" onClick={handleClose}>
              <CloseRoundedIcon />
            </button>
          </Tooltip>
          <div className="VhiDrawer-bottom-content">{content}</div>
          <div className="drawer-dialog-actions">
            <button type="button" className="button medium submit" onClick={handleClose}>
              확인
            </button>
          </div>
        </Drawer>
      ) : (
        <Dialog open={open} onClose={handleClose} fullWidth maxWidth="md" className="VhiDialog">
          {title ? <DialogTitle>{title}</DialogTitle> : null}
          <Tooltip title="닫기">
            <button type="button" className="close-button" onClick={handleClose}>
              <CloseRoundedIcon />
            </button>
          </Tooltip>
          <DialogContent>{content}</DialogContent>
          <DialogActions>
            <button type="button" className="button medium submit" onClick={handleClose}>
              확인
            </button>
          </DialogActions>
        </Dialog>
      )}
    </>
  );
}
