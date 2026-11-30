'use client';

import { type MouseEvent, type ReactNode, type SyntheticEvent, useState } from 'react';
import CloseRoundedIcon from '@mui/icons-material/CloseRounded';
import ErrorOutlineRoundedIcon from '@mui/icons-material/ErrorOutlineRounded';
import ExpandMoreRoundedIcon from '@mui/icons-material/ExpandMoreRounded';
import MoreHorizIcon from '@mui/icons-material/MoreHoriz';
import ReportOutlinedIcon from '@mui/icons-material/ReportOutlined';
import {
  Accordion,
  AccordionDetails,
  AccordionSummary,
  Checkbox,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  Drawer,
  FormControlLabel,
  IconButton,
  ListItemIcon,
  ListItemText,
  Menu,
  MenuItem,
  Typography,
  useMediaQuery,
  useTheme,
  Tooltip,
} from '@mui/material';
import {
  type GuidelineReportCategory,
  guidelineReportItemsByTargetType,
  type ReportTargetType,
} from '@/lib/reports/guidelines';
import FormErrorDialog from '@/components/FormErrorDialog';
import { LoadingIndicator } from '@/components/LoadingIndicator';
import styles from '@/app/reports.module.sass';

export type ReportMenuItem = {
  label: string;
  icon: ReactNode;
  disabled?: boolean;
  onClick: () => void;
};

type ReportButtonProps = {
  targetType: ReportTargetType;
  reportItemsTargetType?: ReportTargetType;
  siteName: string;
  boardName?: string | null;
  contentId?: string | number | null;
  commentId?: string | number | null;
  triggerLabel?: string;
  menuLabel?: string;
  menuItems?: ReportMenuItem[];
};

type ReportResponse = {
  ok?: boolean;
  error?: string;
};

function getStringParamValue(value: string | number | null | undefined) {
  if (typeof value === 'number' && Number.isFinite(value)) {
    return String(value);
  }

  if (typeof value === 'string') {
    return value.trim();
  }

  return '';
}

export default function ReportButton({
  targetType,
  reportItemsTargetType,
  siteName,
  boardName = null,
  contentId = null,
  commentId = null,
  triggerLabel,
  menuLabel,
  menuItems = [],
}: ReportButtonProps) {
  const [menuAnchorElement, setMenuAnchorElement] = useState<HTMLElement | null>(null);
  const [open, setOpen] = useState(false);
  const [expandedCategory, setExpandedCategory] = useState<GuidelineReportCategory | false>(false);
  const [selectedCategory, setSelectedCategory] = useState<GuidelineReportCategory | ''>('');
  const [submitting, setSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');
  const [completed, setCompleted] = useState(false);

  const theme = useTheme();
  const isMobile = useMediaQuery(theme.breakpoints.down('lg'));

  const menuOpen = Boolean(menuAnchorElement);
  const guidelineReportItems = guidelineReportItemsByTargetType[reportItemsTargetType ?? targetType];
  const selectedItem = guidelineReportItems.find((item) => item.value === selectedCategory) ?? null;

  function handleMenuOpen(mouseEvent: MouseEvent<HTMLButtonElement>) {
    setMenuAnchorElement(mouseEvent.currentTarget);
  }

  function handleMenuClose() {
    setMenuAnchorElement(null);
  }

  function handleOpen() {
    setMenuAnchorElement(null);
    setOpen(true);
    setErrorMessage('');
    setCompleted(false);
  }

  function handleClose() {
    if (submitting) {
      return;
    }

    setOpen(false);
    setExpandedCategory(false);
    setSelectedCategory('');
    setErrorMessage('');
    setCompleted(false);
  }

  function handleAccordionChange(reportCategory: GuidelineReportCategory) {
    return function handleAccordionChangeEvent(syntheticEvent: SyntheticEvent, expanded: boolean) {
      setExpandedCategory(expanded ? reportCategory : false);
    };
  }

  function handleCheck(reportCategory: GuidelineReportCategory) {
    setSelectedCategory((currentCategory) => (currentCategory === reportCategory ? '' : reportCategory));
    setErrorMessage('');
  }

  function openReportWindow() {
    if (!selectedItem?.report) {
      return;
    }

    const params = new URLSearchParams();

    params.set('reportCategory', selectedItem.report.category);
    params.set('targetType', targetType);
    params.set('siteName', siteName);

    if (selectedItem.report.kind === 'legal') {
      params.set('legalType', selectedItem.report.legalType);
    }

    const boardNameValue = getStringParamValue(boardName);
    const contentIdValue = getStringParamValue(contentId);
    const commentIdValue = getStringParamValue(commentId);

    if (boardNameValue) {
      params.set('boardName', boardNameValue);
    }

    if (contentIdValue) {
      params.set('contentId', contentIdValue);
    }

    if (commentIdValue) {
      params.set('commentId', commentIdValue);
    }

    const pathname = selectedItem.report.kind === 'rights' ? '/concierge/rights/inquery' : '/concierge/help/inquery';

    const reportWindow = window.open(
      `${pathname}?${params.toString()}`,
      `velhub-report-${Date.now()}`,
      [
        'popup=yes',
        'width=960',
        'height=760',
        'left=80',
        'top=80',
        'resizable=yes',
        'scrollbars=yes',
        'toolbar=no',
        'menubar=no',
        'location=no',
        'status=no',
      ].join(','),
    );

    if (!reportWindow) {
      setErrorMessage('새 창을 열지 못했습니다. 브라우저의 팝업 차단 설정을 확인해 주세요.');
      return;
    }

    handleClose();
  }

  async function handleSubmit() {
    if (!selectedCategory || !selectedItem) {
      setErrorMessage('신고 사유를 선택해 주세요.');
      return;
    }

    if (selectedItem.report) {
      openReportWindow();
      return;
    }

    setSubmitting(true);
    setErrorMessage('');

    try {
      const response = await fetch('/api/reports/new', {
        method: 'POST',
        credentials: 'include',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          targetType,
          siteName,
          boardName,
          contentId,
          commentId,
          reportCategory: selectedCategory,
        }),
      });

      const result = (await response.json().catch(() => ({
        error: '신고 처리 중 응답을 확인하지 못했습니다.',
      }))) as ReportResponse;

      if (!response.ok || result.error) {
        setErrorMessage(result.error ?? '신고를 접수하지 못했습니다.');
        return;
      }

      setCompleted(true);
    } catch {
      setErrorMessage('네트워크 연결을 확인한 뒤 다시 시도해주세요.');
    } finally {
      setSubmitting(false);
    }
  }

  function renderReportItems() {
    return (
      <div className={`paper ${styles.Accordion}`}>
        {guidelineReportItems.map((item) => (
          <Accordion
            key={item.value}
            expanded={expandedCategory === item.value}
            onChange={handleAccordionChange(item.value)}
          >
            <AccordionSummary expandIcon={<ExpandMoreRoundedIcon />}>
              <Typography variant="subtitle2">{item.title}</Typography>
            </AccordionSummary>
            <AccordionDetails>
              <ul className={styles.reports}>
                {item.descriptions.map((description) => (
                  <li key={description}>{description}</li>
                ))}
              </ul>
              <FormControlLabel
                control={
                  <Checkbox checked={selectedCategory === item.value} onChange={() => handleCheck(item.value)} />
                }
                label="이 내용으로 신고합니다"
              />
            </AccordionDetails>
          </Accordion>
        ))}
      </div>
    );
  }

  function renderContent(formId: string) {
    if (completed) {
      return <Typography variant="subtitle2">신고가 접수되었습니다.</Typography>;
    }

    return (
      <form
        id={formId}
        onSubmit={(event) => {
          event.preventDefault();
          void handleSubmit();
        }}
      >
        {errorMessage ? (
          <p className="alert error" role="alert">
            <ErrorOutlineRoundedIcon />
            <span>{errorMessage}</span>
          </p>
        ) : null}

        {renderReportItems()}
      </form>
    );
  }

  function renderSubmitButton() {
    if (completed) {
      return null;
    }

    return (
      <button
        type="submit"
        form={isMobile ? 'mobile-report-form' : 'desktop-report-form'}
        className={isMobile ? 'button medium submit' : undefined}
        disabled={submitting || !selectedCategory}
      >
        {submitting ? <LoadingIndicator size={20} /> : null}
        신고 접수
      </button>
    );
  }

  return (
    <>
      {triggerLabel ? (
        <button type="button" className="button medium" onClick={handleOpen}>
          <ReportOutlinedIcon />
          <span>{triggerLabel}</span>
        </button>
      ) : (
        <>
          <Tooltip title={menuItems.length ? '부가 메뉴 열기' : '신고 메뉴 열기'}>
            <IconButton type="button" aria-haspopup="menu" onClick={handleMenuOpen}>
              <MoreHorizIcon />
            </IconButton>
          </Tooltip>

          <Menu anchorEl={menuAnchorElement} open={menuOpen} onClose={handleMenuClose}>
            {menuItems.map((menuItem) => (
              <MenuItem
                key={menuItem.label}
                dense
                disabled={menuItem.disabled}
                onClick={() => {
                  handleMenuClose();
                  menuItem.onClick();
                }}
              >
                <ListItemIcon>{menuItem.icon}</ListItemIcon>
                <ListItemText>{menuItem.label}</ListItemText>
              </MenuItem>
            ))}
            <MenuItem dense onClick={handleOpen}>
              <ListItemIcon>
                <ReportOutlinedIcon fontSize="small" />
              </ListItemIcon>
              <ListItemText>
                {menuLabel ??
                  `${
                    targetType === 'board'
                      ? '게시판'
                      : targetType === 'comment'
                        ? '댓글'
                        : targetType === 'post'
                          ? '게시물'
                          : targetType === 'site'
                            ? '사이트'
                            : ''
                  } 신고하기`}
              </ListItemText>
            </MenuItem>
          </Menu>
        </>
      )}

      {isMobile ? (
        <Drawer
          anchor="bottom"
          open={open}
          onClose={handleClose}
          className="VhiDrawer-bottom VhiDrawer-bottom-service"
          slotProps={{ paper: { 'aria-labelledby': 'components-buttons-report-button-drawer-title' } }}
        >
          <h2 id="components-buttons-report-button-drawer-title">신고하기</h2>
          <Tooltip title="닫기">
            <button type="button" className="close-button" onClick={handleClose}>
              <CloseRoundedIcon />
            </button>
          </Tooltip>

          <div className="VhiDrawer-bottom-content">{renderContent('mobile-report-form')}</div>
          <div className="drawer-dialog-actions">
            <button type="button" className="cancel-button" onClick={handleClose} disabled={submitting}>
              {completed ? '닫기' : '취소'}
            </button>
            {renderSubmitButton()}
          </div>
        </Drawer>
      ) : (
        <Dialog open={open} onClose={handleClose} fullWidth maxWidth="sm" className="vh-dialog vh-alert-dialog">
          <DialogTitle>신고하기</DialogTitle>
          <Tooltip title="닫기">
            <button type="button" className="close-button" onClick={handleClose}>
              <CloseRoundedIcon />
            </button>
          </Tooltip>

          <DialogContent>{renderContent('desktop-report-form')}</DialogContent>

          <DialogActions>
            <button className="cancel-button" type="button" onClick={handleClose} disabled={submitting}>
              {completed ? '닫기' : '취소'}
            </button>
            {renderSubmitButton()}
          </DialogActions>
        </Dialog>
      )}
      <FormErrorDialog
        open={Boolean(errorMessage)}
        title={null}
        messages={errorMessage ? [errorMessage] : []}
        onClose={() => setErrorMessage('')}
      />
    </>
  );
}
