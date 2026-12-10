/* eslint-disable react-hooks/set-state-in-effect */
'use client';

import { type JSX, useEffect, useMemo, useState } from 'react';
import { useParams, useRouter } from 'next/navigation';
import CheckRoundedIcon from '@mui/icons-material/CheckRounded';
import InfoOutlineRoundedIcon from '@mui/icons-material/InfoOutlineRounded';
import WarningAmberRoundedIcon from '@mui/icons-material/WarningAmberRounded';
import {
  FormControl,
  FormControlLabel,
  InputAdornment,
  MenuItem,
  Radio,
  RadioGroup,
  Stack,
  TextField,
  Typography,
  useMediaQuery,
  useTheme,
} from '@mui/material';
import { runInputAdornmentAction } from '@/lib/runInputAdornmentAction';
import { normalizeText } from '@/lib/utils';
import Anchor from '@/components/Anchor';
import { IOSSwitch } from '@/components/customUI/CustomizedSwitches';
import FormErrorDialog from '@/components/FormErrorDialog';
import { LoadingIndicator } from '@/components/LoadingIndicator';
import PopupMessage from '@/components/PopupMessage';
import Container from '../../../../menu';
import styles from '@/app/manage.module.sass';

type FormSubmitEvent = Parameters<NonNullable<JSX.IntrinsicElements['form']['onSubmit']>>[0];
type InputChangeEvent = Parameters<NonNullable<JSX.IntrinsicElements['input']['onChange']>>[0];

type CreateBoardResponse = {
  ok?: boolean;
  boardName?: string;
  error?: string;
};

export type BoardsResponse = {
  boards?: Array<{
    id: string;
    board_key: string;
    board_label: string;
    board_type: string;
  }>;
  limit?: {
    maxBoardCount: number;
    currentBoardCount: number;
    canCreateBoard: boolean;
  };
  error?: string;
};

type BoardLabelCheckResponse = {
  ok?: boolean;
  boardLabel?: string;
  error?: string;
};

type PostType = 'none' | 'prefix' | 'series';
type BoardType = 'basic' | 'gallery' | 'youtube' | 'feed';
type MarkdownStatus = 'markdown_default' | 'markdown_on' | 'markdown_off';
type WritePermission = 'member' | 'manager';

const POST_PER_PAGE_OPTIONS = [5, 10, 15, 20, 25, 30, 35, 40, 45, 50];

const MARKDOWN_STATUS_OPTIONS: { value: MarkdownStatus; label: string }[] = [
  { value: 'markdown_off', label: '마크다운 사용안함' },
  { value: 'markdown_on', label: '마크다운 사용가능' },
  { value: 'markdown_default', label: '마크다운 전용' },
];

const WRITE_PERMISSION_OPTIONS: { value: WritePermission; label: string }[] = [
  { value: 'member', label: '일반 멤버 가능' },
  { value: 'manager', label: '매니저 전용' },
];

function normalizeBoardKey(rawValue: string) {
  return rawValue
    .trim()
    .toLowerCase()
    .replace(/_/g, '-')
    .replace(/\s+/g, '-')
    .replace(/-+/g, '-')
    .replace(/^-+/g, '')
    .replace(/-+$/g, '');
}

function normalizeBoardKeyInput(rawValue: string) {
  return rawValue
    .trimStart()
    .toLowerCase()
    .replace(/_/g, '-')
    .replace(/\s+/g, '-')
    .replace(/-+/g, '-')
    .replace(/^-+/g, '');
}

function hasInvalidBoardKeyCharacters(value: string) {
  return /[^a-z0-9-]/.test(value);
}

export default function Opt({
  initialData,
  initialError,
}: {
  initialData: BoardsResponse | null;
  initialError: string;
}) {
  const router = useRouter();
  const params = useParams();
  const siteName = normalizeText(params.siteName);

  const theme = useTheme();
  const isNotMobile = useMediaQuery(theme.breakpoints.up('lg'));
  const isMobile = !isNotMobile;

  const [boardLabel, setBoardLabel] = useState('');
  const [boardKey, setBoardKey] = useState('');
  const [boardType, setBoardType] = useState<BoardType>('basic');
  const [postPerPage, setPostPerPage] = useState(5);
  const [markdownStatus, setMarkdownStatus] = useState<MarkdownStatus>('markdown_off');
  const [writePermission, setWritePermission] = useState<WritePermission>('member');
  const [isManagerOnly, setIsManagerOnly] = useState(false);
  const [postType, setPostType] = useState<PostType>('none');
  const [isChecking, setIsChecking] = useState(false);
  const [isChecked, setIsChecked] = useState(false);
  const [isAvailable, setIsAvailable] = useState(false);
  const [checkedBoardKey, setCheckedBoardKey] = useState('');
  const [isCheckingBoardLabel, setIsCheckingBoardLabel] = useState(false);
  const [checkedBoardLabel, setCheckedBoardLabel] = useState('');
  const [isBoardLabelAvailable, setIsBoardLabelAvailable] = useState(false);
  const [boardLabelCheckMessage, setBoardLabelCheckMessage] = useState('');
  const [errorMessage, setErrorMessage] = useState(initialError);
  const [isErrorDialogOpen, setIsErrorDialogOpen] = useState(Boolean(initialError));
  const [successMessage, setSuccessMessage] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [baseUrl, setBaseUrl] = useState('');
  const [maxBoardCount] = useState(initialData?.limit?.maxBoardCount ?? 0);
  const [currentBoardCount] = useState(initialData?.limit?.currentBoardCount ?? 0);
  const [canCreateBoard] = useState(initialData?.limit?.canCreateBoard ?? false);

  const boardLabelError = errorMessage.includes('게시판 이름');
  const boardKeyError = errorMessage.includes('게시판 식별자');

  function showError(message: string) {
    setErrorMessage(message);
    setIsErrorDialogOpen(true);
  }

  useEffect(() => {
    if (errorMessage) {
      setIsErrorDialogOpen(true);
    }
  }, [errorMessage]);

  const canUsePostType = useMemo(() => {
    return !isManagerOnly && (boardType === 'basic' || boardType === 'gallery');
  }, [boardType, isManagerOnly]);

  function resetBoardLabelCheck() {
    setCheckedBoardLabel('');
    setIsBoardLabelAvailable(false);
    setBoardLabelCheckMessage('');
  }

  function handleBoardLabelChange(event: InputChangeEvent) {
    setBoardLabel(event.currentTarget.value);
    setErrorMessage('');
    setSuccessMessage('');
    resetBoardLabelCheck();
  }

  function handleBoardKeyChange(event: InputChangeEvent) {
    const normalizedValue = normalizeBoardKeyInput(event.currentTarget.value);

    setBoardKey(normalizedValue);
    setIsChecked(false);
    setIsAvailable(false);
    setCheckedBoardKey('');
    setSuccessMessage('');
  }

  function handleBoardTypeChange(event: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) {
    const nextBoardType = event.target.value as BoardType;

    setBoardType(nextBoardType);

    if (!['basic', 'gallery'].includes(nextBoardType) || (nextBoardType === 'gallery' && postType === 'prefix')) {
      setPostType('none');
    }
  }

  function handlePostPerPageChange(event: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) {
    setPostPerPage(Number(event.target.value));
  }

  function handleMarkdownStatusChange(event: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) {
    setMarkdownStatus(event.target.value as MarkdownStatus);
  }

  function handleWritePermissionChange(event: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) {
    setWritePermission(event.target.value as WritePermission);
  }

  function handleManagerOnlyChange(event: React.ChangeEvent<HTMLInputElement>) {
    const nextIsManagerOnly = event.target.checked;
    setIsManagerOnly(nextIsManagerOnly);

    if (nextIsManagerOnly) {
      setWritePermission('manager');
      setPostType('none');
    }
  }

  function handlePostTypeChange(event: React.ChangeEvent<HTMLInputElement>) {
    setPostType(event.target.value as PostType);
  }

  async function handleCheckBoardLabel() {
    const trimmedBoardLabel = boardLabel.trim();

    setErrorMessage('');
    setSuccessMessage('');
    resetBoardLabelCheck();

    if (!trimmedBoardLabel) {
      setErrorMessage('게시판 이름을 입력해주세요.');
      return;
    }

    try {
      setIsCheckingBoardLabel(true);

      const response = await fetch('/api/boards/check-label', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        credentials: 'include',
        body: JSON.stringify({
          siteName,
          boardLabel: trimmedBoardLabel,
        }),
      });

      const result = (await response.json()) as BoardLabelCheckResponse;

      if (!response.ok || !result.ok) {
        setCheckedBoardLabel(result.boardLabel ?? trimmedBoardLabel);
        setIsBoardLabelAvailable(false);
        setErrorMessage(result.error ?? '사용할 수 없는 게시판 이름입니다.');
        return;
      }

      setBoardLabel(result.boardLabel ?? trimmedBoardLabel);
      setCheckedBoardLabel(result.boardLabel ?? trimmedBoardLabel);
      setIsBoardLabelAvailable(true);
      setBoardLabelCheckMessage('사용 가능한 게시판 이름입니다.');
    } catch (unknownError) {
      if (unknownError instanceof Error) {
        setErrorMessage(unknownError.message || '게시판 이름 확인에 실패했습니다.');
      } else {
        setErrorMessage('게시판 이름 확인에 실패했습니다.');
      }
      setIsErrorDialogOpen(true);

      resetBoardLabelCheck();
    } finally {
      setIsCheckingBoardLabel(false);
    }
  }

  async function handleCheckBoardKey() {
    const normalizedBoardKey = normalizeBoardKey(boardKey);

    if (!normalizedBoardKey) {
      setErrorMessage('게시판 식별자를 입력해주세요.');
      setSuccessMessage('');
      return;
    }

    if (hasInvalidBoardKeyCharacters(normalizedBoardKey)) {
      setErrorMessage("영소문자, 하이픈('-'), 숫자만 사용 가능합니다.");
      setSuccessMessage('');
      return;
    }

    if (/^\d/.test(normalizedBoardKey)) {
      setErrorMessage('게시판 식별자는 숫자로 시작할 수 없습니다.');
      setSuccessMessage('');
      return;
    }

    if (normalizedBoardKey.length < 5 || normalizedBoardKey.length > 15) {
      setErrorMessage('게시판 식별자는 5자 이상 15자 이하여야 합니다.');
      setSuccessMessage('');
      return;
    }

    try {
      setErrorMessage('');
      setSuccessMessage('');
      setIsChecking(true);

      const response = await fetch(`/api/boards/${normalizedBoardKey}?siteName=${siteName}`, {
        method: 'GET',
        credentials: 'include',
      });

      const result = (await response.json()) as { error?: string };

      if (response.ok) {
        setIsChecked(true);
        setIsAvailable(false);
        setCheckedBoardKey(normalizedBoardKey);
        setErrorMessage('이미 존재하는 게시판 식별자입니다.');
        setSuccessMessage('');
        return;
      }

      if (response.status === 404) {
        setIsChecked(true);
        setIsAvailable(true);
        setCheckedBoardKey(normalizedBoardKey);
        setErrorMessage('');
        setSuccessMessage('사용 가능한 게시판 식별자입니다.');
        return;
      }

      throw new Error(result.error ?? '게시판 식별자 확인에 실패했습니다.');
    } catch (unknownError) {
      if (unknownError instanceof Error) {
        setErrorMessage(unknownError.message || '게시판 식별자 확인에 실패했습니다.');
      } else {
        setErrorMessage('게시판 식별자 확인에 실패했습니다.');
      }
      setSuccessMessage('');
      setIsChecked(false);
      setIsAvailable(false);
      setCheckedBoardKey('');
    } finally {
      setIsChecking(false);
    }
  }

  async function handleSubmit(event: FormSubmitEvent) {
    event.preventDefault();

    if (isSubmitting) {
      return;
    }

    const normalizedBoardLabel = boardLabel.trim();
    const normalizedBoardKey = normalizeBoardKey(boardKey);

    if (!canCreateBoard) {
      showError('더 이상 게시판을 생성할 수 없습니다.');
      setSuccessMessage('');
      return;
    }

    if (!normalizedBoardLabel) {
      showError('게시판 이름을 입력해주세요.');
      setSuccessMessage('');
      return;
    }

    if (!isBoardLabelAvailable || checkedBoardLabel !== normalizedBoardLabel) {
      showError('게시판 이름 중복 확인을 해주세요.');
      setSuccessMessage('');
      return;
    }

    if (!normalizedBoardKey) {
      showError('게시판 식별자를 입력해주세요.');
      setSuccessMessage('');
      return;
    }

    if (!isChecked || !isAvailable || checkedBoardKey !== normalizedBoardKey) {
      showError('게시판 식별자 중복 체크를 해주세요.');
      setSuccessMessage('');
      return;
    }

    try {
      setErrorMessage('');
      setSuccessMessage('');
      setIsSubmitting(true);

      const response = await fetch('/api/boards/new', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        credentials: 'include',
        body: JSON.stringify({
          siteName,
          boardKey: normalizedBoardKey,
          boardLabel: normalizedBoardLabel,
          boardType,
          isActive: true,
          markdownStatus,
          writePermission,
          isManagerOnly,
          postPerPage,
          postType: canUsePostType ? postType : 'none',
        }),
      });

      const result = (await response.json()) as CreateBoardResponse;

      if (!response.ok) {
        throw new Error(result.error ?? '게시판 개설에 실패했습니다.');
      }

      if (!result.boardName) {
        throw new Error('게시판 개설에 실패했습니다.');
      }

      router.replace(`/${siteName}/manage/contents/posts/c/${result.boardName}`);
    } catch (unknownError) {
      if (unknownError instanceof Error) {
        showError(unknownError.message || '게시판 개설에 실패했습니다.');
      } else {
        showError('게시판 개설에 실패했습니다.');
      }
      setIsSubmitting(false);
    }
  }

  useEffect(() => {
    setBaseUrl(window.location.origin);
  }, []);

  return (
    <Container pageTitle="콘텐츠 관리" pageBack={`/${siteName}/manage/contents/posts`} menu="contents">
      <div className={`container ${styles.container}`}>
        <div className={`content ${styles.content} ${styles['content-manage']} ${styles.Content}`}>
          {isMobile ? (
            <Typography variant="h6" component="h2" sx={{ p: 2 }}>
              게시판 생성
            </Typography>
          ) : null}
          <div className={`paper ${styles.paper}`}>
            <Stack component="form" gap={2.5} onSubmit={handleSubmit}>
              {!canCreateBoard ? (
                <div className={`paper paper-error ${styles.paper}`}>더 이상 게시판을 생성할 수 없습니다.</div>
              ) : (
                <>
                  {maxBoardCount > 0 ? (
                    <p className="alert info">
                      <InfoOutlineRoundedIcon />
                      <span>
                        생성된 게시판: {currentBoardCount}개 / {maxBoardCount}개
                      </span>
                    </p>
                  ) : null}

                  {errorMessage ? <div className={`paper paper-error ${styles.paper}`}>{errorMessage}</div> : null}

                  <PopupMessage
                    open={Boolean(successMessage)}
                    message={successMessage}
                    onClose={() => setSuccessMessage('')}
                  />

                  <Stack gap={1}>
                    <Typography id="manage-contents-posts-c-new-field-label" variant="subtitle2">
                      게시판 종류 *
                    </Typography>
                    <TextField
                      select
                      value={boardType}
                      onChange={handleBoardTypeChange}
                      fullWidth
                      size="small"
                      slotProps={{ select: { labelId: 'manage-contents-posts-c-new-field-label' } }}
                    >
                      <MenuItem value="basic">
                        {boardType === 'basic' ? (
                          <CheckRoundedIcon sx={{ width: 14, height: 14, marginRight: 1 }} />
                        ) : (
                          <i style={{ width: 14, height: 14, marginRight: 8 }} />
                        )}
                        일반 게시판
                      </MenuItem>
                      <MenuItem value="gallery">
                        {boardType === 'gallery' ? (
                          <CheckRoundedIcon sx={{ width: 14, height: 14, marginRight: 1 }} />
                        ) : (
                          <i style={{ width: 14, height: 14, marginRight: 8 }} />
                        )}
                        갤러리 게시판
                      </MenuItem>
                      <MenuItem value="youtube">
                        {boardType === 'youtube' ? (
                          <CheckRoundedIcon sx={{ width: 14, height: 14, marginRight: 1 }} />
                        ) : (
                          <i style={{ width: 14, height: 14, marginRight: 8 }} />
                        )}
                        유튜브 게시판
                      </MenuItem>
                      <MenuItem value="feed">
                        {boardType === 'feed' ? (
                          <CheckRoundedIcon sx={{ width: 14, height: 14, marginRight: 1 }} />
                        ) : (
                          <i style={{ width: 14, height: 14, marginRight: 8 }} />
                        )}
                        피드 게시판
                      </MenuItem>
                    </TextField>
                  </Stack>

                  <Stack gap={1}>
                    <Typography variant="subtitle2">게시판 식별자 *</Typography>
                    <TextField
                      value={boardKey}
                      onChange={handleBoardKeyChange}
                      required
                      onKeyDown={(event) =>
                        runInputAdornmentAction(event, handleCheckBoardKey, isChecking || !canCreateBoard)
                      }
                      error={boardKeyError}
                      helperText={
                        boardKeyError
                          ? errorMessage
                          : `스텝 관리화면: ${baseUrl}/${siteName}/manage/contents/posts/c/${boardKey}`
                      }
                      fullWidth
                      size="small"
                      slotProps={{
                        htmlInput: {
                          'aria-label': '게시판 식별자',
                          minLength: 5,
                          maxLength: 15,
                          pattern: '[a-z][a-z0-9-]*',
                        },
                        input: {
                          startAdornment: (
                            <InputAdornment position="start">
                              {baseUrl}/{siteName}/
                            </InputAdornment>
                          ),
                          endAdornment: (
                            <InputAdornment position="end">
                              <button
                                type="button"
                                className="button small action"
                                onClick={handleCheckBoardKey}
                                disabled={isChecking || !canCreateBoard}
                              >
                                {isChecking ? <LoadingIndicator size={20} /> : null}
                                중복 확인
                              </button>
                            </InputAdornment>
                          ),
                        },
                      }}
                    />
                  </Stack>

                  <Stack gap={1}>
                    <Typography variant="subtitle2">게시판 이름 *</Typography>
                    <TextField
                      value={boardLabel}
                      onChange={handleBoardLabelChange}
                      required
                      error={boardLabelError}
                      helperText={boardLabelError ? errorMessage : undefined}
                      onKeyDown={(event) =>
                        runInputAdornmentAction(event, handleCheckBoardLabel, isCheckingBoardLabel || !canCreateBoard)
                      }
                      fullWidth
                      size="small"
                      slotProps={{
                        htmlInput: { 'aria-label': '게시판 이름' },
                        input: {
                          endAdornment: (
                            <InputAdornment position="end">
                              <button
                                type="button"
                                className="button small action"
                                onClick={handleCheckBoardLabel}
                                disabled={isCheckingBoardLabel || !canCreateBoard}
                              >
                                {isCheckingBoardLabel ? <LoadingIndicator size={20} /> : null}
                                중복 확인
                              </button>
                            </InputAdornment>
                          ),
                        },
                      }}
                    />
                  </Stack>

                  <PopupMessage
                    open={Boolean(boardLabelCheckMessage)}
                    message={boardLabelCheckMessage}
                    onClose={() => setBoardLabelCheckMessage('')}
                  />
                  <FormErrorDialog
                    open={isErrorDialogOpen}
                    title={null}
                    messages={errorMessage ? [errorMessage] : []}
                    onClose={() => setIsErrorDialogOpen(false)}
                  />

                  <Stack gap={1}>
                    <Typography id="manage-contents-posts-c-new-field-label-2" variant="subtitle2">
                      목록 표시 개수 *
                    </Typography>
                    <TextField
                      select
                      value={postPerPage}
                      onChange={handlePostPerPageChange}
                      fullWidth
                      size="small"
                      slotProps={{ select: { labelId: 'manage-contents-posts-c-new-field-label-2' } }}
                    >
                      {POST_PER_PAGE_OPTIONS.map((count) => (
                        <MenuItem key={count} value={count}>
                          {postPerPage === count ? (
                            <CheckRoundedIcon sx={{ width: 14, height: 14, marginRight: 1 }} />
                          ) : (
                            <i style={{ width: 14, height: 14, marginRight: 8 }} />
                          )}
                          {count}개씩
                        </MenuItem>
                      ))}
                    </TextField>
                  </Stack>

                  <Stack gap={1}>
                    <Typography id="manage-contents-posts-c-new-field-label-3" variant="subtitle2">
                      마크다운 사용 여부 *
                    </Typography>
                    <TextField
                      select
                      value={markdownStatus}
                      onChange={handleMarkdownStatusChange}
                      fullWidth
                      size="small"
                      slotProps={{ select: { labelId: 'manage-contents-posts-c-new-field-label-3' } }}
                    >
                      {MARKDOWN_STATUS_OPTIONS.map((option) => (
                        <MenuItem key={option.value} value={option.value}>
                          {markdownStatus === option.value ? (
                            <CheckRoundedIcon sx={{ width: 14, height: 14, marginRight: 1 }} />
                          ) : (
                            <i style={{ width: 14, height: 14, marginRight: 8 }} />
                          )}
                          {option.label}
                        </MenuItem>
                      ))}
                    </TextField>
                  </Stack>

                  <Stack gap={0}>
                    <FormControlLabel
                      control={<IOSSwitch sx={{ m: 1 }} checked={isManagerOnly} onChange={handleManagerOnlyChange} />}
                      label="매니저 전용 게시판"
                    />
                    {isManagerOnly ? (
                      <p className="alert info">
                        <InfoOutlineRoundedIcon />
                        <span>운영자와 매니저만 게시판을 이용하실 수 있어요</span>
                      </p>
                    ) : null}
                  </Stack>
                  <Stack gap={1}>
                    <Typography id="manage-contents-posts-c-new-field-label-4" variant="subtitle2">
                      글 작성 권한 *
                    </Typography>
                    <TextField
                      select
                      value={writePermission}
                      onChange={handleWritePermissionChange}
                      disabled={isManagerOnly}
                      fullWidth
                      size="small"
                      slotProps={{ select: { labelId: 'manage-contents-posts-c-new-field-label-4' } }}
                    >
                      {WRITE_PERMISSION_OPTIONS.map((option) => (
                        <MenuItem key={option.value} value={option.value}>
                          {writePermission === option.value ? (
                            <CheckRoundedIcon sx={{ width: 14, height: 14, marginRight: 1 }} />
                          ) : (
                            <i style={{ width: 14, height: 14, marginRight: 8 }} />
                          )}
                          {option.label}
                        </MenuItem>
                      ))}
                    </TextField>
                  </Stack>

                  {canUsePostType ? (
                    <Stack gap={1}>
                      <FormControl>
                        <Typography variant="subtitle2" sx={{ mb: 1 }}>
                          {boardType === 'gallery' ? '연재 설정' : '말머리/연재 설정'}
                        </Typography>
                        <RadioGroup row value={postType} onChange={handlePostTypeChange}>
                          <FormControlLabel value="none" control={<Radio />} label="선택 안함" />
                          {boardType === 'basic' ? (
                            <FormControlLabel value="prefix" control={<Radio />} label="말머리형" />
                          ) : null}
                          <FormControlLabel value="series" control={<Radio />} label="연재형" />
                        </RadioGroup>
                      </FormControl>

                      <p className="alert warning">
                        <WarningAmberRoundedIcon />
                        <span>
                          {boardType === 'gallery' ? '연재' : '말머리/연재'} 여부는 한번 설정하면 변경하실 수 없습니다.
                          유의해 주세요.
                        </span>
                      </p>
                      <p className="alert info">
                        <InfoOutlineRoundedIcon />
                        <span>
                          {boardType === 'gallery' ? '연재' : '말머리 및 연재'} 관리는 게시판을 만든 이후에 관리하실 수
                          있습니다.
                        </span>
                      </p>
                    </Stack>
                  ) : null}

                  <Stack direction="row" gap={1.5} justifyContent="space-between">
                    {isMobile ? (
                      <div className={`${styles['button-top']} ${styles['button-back']}`}>
                        <Anchor className={`button ${styles.button}`} href={`/${siteName}/manage/contents/posts`}>
                          취소
                        </Anchor>
                      </div>
                    ) : (
                      <Anchor className="button medium cancel" href={`/${siteName}/manage/contents/posts`}>
                        취소
                      </Anchor>
                    )}
                    {isMobile ? (
                      <div className={`${styles['button-top']} ${styles['button-action']}`}>
                        <button
                          type="submit"
                          className={`button ${styles.button}`}
                          disabled={isSubmitting || !canCreateBoard}
                        >
                          {isSubmitting ? <LoadingIndicator size={20} /> : null}
                          저장
                        </button>
                      </div>
                    ) : (
                      <button type="submit" className="button medium submit" disabled={isSubmitting || !canCreateBoard}>
                        {isSubmitting ? <LoadingIndicator size={20} /> : null}
                        저장
                      </button>
                    )}
                  </Stack>
                </>
              )}
            </Stack>
          </div>
        </div>
      </div>
    </Container>
  );
}
