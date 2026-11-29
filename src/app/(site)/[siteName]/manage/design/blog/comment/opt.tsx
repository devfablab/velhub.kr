'use client';

import { useMemo, useState } from 'react';
import { useParams } from 'next/navigation';
import CheckRoundedIcon from '@mui/icons-material/CheckRounded';
import CloseRoundedIcon from '@mui/icons-material/CloseRounded';
import ErrorOutlineRoundedIcon from '@mui/icons-material/ErrorOutlineRounded';
import InfoOutlineRoundedIcon from '@mui/icons-material/InfoOutlineRounded';
import WarningAmberRoundedIcon from '@mui/icons-material/WarningAmberRounded';
import {
  FormControl,
  FormControlLabel,
  MenuItem,
  Radio,
  RadioGroup,
  Stack,
  TextField,
  Typography,
  useMediaQuery,
  useTheme,
} from '@mui/material';
import { normalizeText } from '@/lib/utils';
import FormErrorDialog from '@/components/FormErrorDialog';
import { LoadingIndicator } from '@/components/LoadingIndicator';
import PopupMessage from '@/components/PopupMessage';
import Container from '../../../menu';
import styles from '@/app/manage.module.sass';

type CommentProvider = 'none' | 'giscus' | 'disqus' | 'velhub';
type GiscusInputPosition = 'top' | 'bottom';
type GiscusFlag = '0' | '1';

type GiscusSettings = {
  repo: string;
  repoId: string;
  category: string;
  categoryId: string;
  strict: GiscusFlag;
  reactionsEnabled: GiscusFlag;
  emitMetadata: GiscusFlag;
  inputPosition: GiscusInputPosition;
};

type BlogCommentRow = {
  commentProvider: CommentProvider;
  giscusSettings: GiscusSettings;
};

export type BlogCommentResponse = {
  ok?: boolean;
  blog?: BlogCommentRow;
  error?: string;
};

const COMMENT_PROVIDER_OPTIONS: Array<{ label: string; value: CommentProvider; description: string }> = [
  {
    label: '댓글 사용 안함',
    value: 'none',
    description: '블로그 글에서 댓글 영역을 사용하지 않습니다.',
  },
  {
    label: '데브허브 댓글',
    value: 'velhub',
    description: '데브허브 유저만 댓글을 작성할 수 있습니다.',
  },
  {
    label: 'Disqus',
    value: 'disqus',
    description: 'Disqus 댓글을 사용합니다.',
  },
  {
    label: 'Giscus',
    value: 'giscus',
    description: 'GitHub Discussions 기반 댓글을 사용합니다.',
  },
];

function isCommentProvider(value: string): value is CommentProvider {
  return value === 'none' || value === 'giscus' || value === 'disqus' || value === 'velhub';
}

function isGiscusFlag(value: string): value is GiscusFlag {
  return value === '0' || value === '1';
}

function isGiscusInputPosition(value: string): value is GiscusInputPosition {
  return value === 'top' || value === 'bottom';
}

const DEFAULT_GISCUS_SETTINGS: GiscusSettings = {
  repo: '',
  repoId: '',
  category: '',
  categoryId: '',
  strict: '0',
  reactionsEnabled: '0',
  emitMetadata: '0',
  inputPosition: 'bottom',
};

const GISCUS_CATEGORY_OPTIONS = ['Announcements', 'General', 'Ideas', 'Polls', 'Q&A', 'Show and tell'];

type OptProps = { initialData: BlogCommentResponse | null; initialError: string };

export default function Opt({ initialData, initialError }: OptProps) {
  const params = useParams();
  const siteName = normalizeText(params.siteName);

  const [commentProvider, setCommentProvider] = useState<CommentProvider>(initialData?.blog?.commentProvider ?? 'none');
  const [giscusSettings, setGiscusSettings] = useState<GiscusSettings>(
    initialData?.blog?.giscusSettings ?? DEFAULT_GISCUS_SETTINGS,
  );
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState(initialError);
  const [successMessage, setSuccessMessage] = useState('');
  const [isErrorDialogOpen, setIsErrorDialogOpen] = useState(Boolean(initialError));

  const theme = useTheme();
  const isNotMobile = useMediaQuery(theme.breakpoints.up('lg'));
  const isMobile = !isNotMobile;

  const isSubmitDisabled = useMemo(() => {
    if (isSubmitting) {
      return true;
    }

    if (commentProvider !== 'giscus') {
      return false;
    }

    return (
      !giscusSettings.repo.trim() ||
      !giscusSettings.repoId.trim() ||
      !giscusSettings.category.trim() ||
      !giscusSettings.categoryId.trim() ||
      !giscusSettings.inputPosition
    );
  }, [commentProvider, giscusSettings, isSubmitting]);

  function handleChangeGiscusTextField(key: 'repo' | 'repoId' | 'category' | 'categoryId', value: string) {
    setGiscusSettings((previousValue) => ({
      ...previousValue,
      [key]: value,
    }));
    setErrorMessage('');
    setSuccessMessage('');
  }

  function handleChangeGiscusFlag(key: 'strict' | 'reactionsEnabled' | 'emitMetadata', value: string) {
    if (!isGiscusFlag(value)) {
      return;
    }

    setGiscusSettings((previousValue) => ({
      ...previousValue,
      [key]: value,
    }));
    setErrorMessage('');
    setSuccessMessage('');
  }

  function handleChangeGiscusInputPosition(value: string) {
    if (!isGiscusInputPosition(value)) {
      return;
    }

    setGiscusSettings((previousValue) => ({
      ...previousValue,
      inputPosition: value,
    }));
    setErrorMessage('');
    setSuccessMessage('');
  }

  async function handleSubmit() {
    if (isSubmitDisabled) {
      if (commentProvider === 'giscus') {
        setErrorMessage('Giscus 설정값을 모두 입력해주세요.');
        setIsErrorDialogOpen(true);
      }
      return;
    }

    try {
      setErrorMessage('');
      setSuccessMessage('');
      setIsSubmitting(true);

      const response = await fetch('/api/manage/design/blog/comments', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        credentials: 'include',
        body: JSON.stringify({
          siteName,
          commentProvider,
          giscusSettings: {
            repo: giscusSettings.repo.trim(),
            repoId: giscusSettings.repoId.trim(),
            category: giscusSettings.category.trim(),
            categoryId: giscusSettings.categoryId.trim(),
            strict: giscusSettings.strict || '0',
            reactionsEnabled: giscusSettings.reactionsEnabled || '0',
            emitMetadata: giscusSettings.emitMetadata || '0',
            inputPosition: giscusSettings.inputPosition,
          },
        }),
      });

      const result = (await response.json()) as BlogCommentResponse;

      if (!response.ok || !result.blog) {
        throw new Error(result.error ?? '댓글 설정 저장에 실패했습니다.');
      }

      setCommentProvider(result.blog.commentProvider);
      setGiscusSettings(result.blog.giscusSettings);
      setSuccessMessage('적용되었습니다.');
    } catch (unknownError) {
      if (unknownError instanceof Error) {
        setErrorMessage(unknownError.message || '댓글 설정 저장에 실패했습니다.');
      } else {
        setErrorMessage('댓글 설정 저장에 실패했습니다.');
      }
      setIsErrorDialogOpen(true);
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <Container pageTitle="블로그 디자인 설정" pageBack={`/${siteName}/manage`} menu="design">
      <div className={`container ${styles.container}`}>
        <div className={`content ${styles.content} ${styles['content-manage']}`}>
          <form
            onSubmit={(event) => {
              event.preventDefault();
              void handleSubmit();
            }}
          >
            <div className={`paper ${styles.paper}`}>
              <FormControl>
                <Typography variant="subtitle2" sx={{ mb: 1 }}>
                  댓글 방식
                </Typography>

                <RadioGroup
                  className={styles['radio-group']}
                  value={commentProvider}
                  onChange={(event) => {
                    const nextValue = event.target.value;

                    if (!isCommentProvider(nextValue)) {
                      return;
                    }

                    setCommentProvider(nextValue);
                    setErrorMessage('');
                    setSuccessMessage('');
                  }}
                >
                  {COMMENT_PROVIDER_OPTIONS.map((option) => (
                    <FormControlLabel
                      key={option.value}
                      value={option.value}
                      control={<Radio />}
                      label={
                        <Stack>
                          <Typography variant="body1">{option.label}</Typography>
                          <Typography variant="body2" color="text.secondary">
                            {option.description}
                          </Typography>
                        </Stack>
                      }
                    />
                  ))}
                </RadioGroup>
              </FormControl>

              {commentProvider === 'giscus' ? (
                <div className={`paper ${styles['paper-sub']}`} style={{ marginTop: 12 }}>
                  <Stack gap={2}>
                    <Typography variant="subtitle1">Giscus 설정</Typography>
                    <Stack>
                      <Typography variant="subtitle2" sx={{ mb: 1 }}>
                        repo
                      </Typography>
                      <TextField
                        value={giscusSettings.repo}
                        onChange={(event) => handleChangeGiscusTextField('repo', event.target.value)}
                        error={errorMessage.includes('Giscus') || errorMessage.includes('repo')}
                        helperText={
                          errorMessage.includes('Giscus') || errorMessage.includes('repo') ? errorMessage : undefined
                        }
                        fullWidth
                        size="small"
                        required
                        slotProps={{ htmlInput: { 'aria-label': 'repo' } }}
                      />
                    </Stack>
                    <Stack>
                      <Typography variant="subtitle2" sx={{ mb: 1 }}>
                        repoId
                      </Typography>
                      <TextField
                        value={giscusSettings.repoId}
                        onChange={(event) => handleChangeGiscusTextField('repoId', event.target.value)}
                        error={errorMessage.includes('Giscus') || errorMessage.includes('repoId')}
                        helperText={
                          errorMessage.includes('Giscus') || errorMessage.includes('repoId') ? errorMessage : undefined
                        }
                        fullWidth
                        size="small"
                        required
                        slotProps={{ htmlInput: { 'aria-label': 'repoId' } }}
                      />
                    </Stack>
                    <Stack>
                      <Typography id="manage-design-blog-comment-field-label" variant="subtitle2" sx={{ mb: 1 }}>
                        category
                      </Typography>
                      <TextField
                        select
                        value={giscusSettings.category}
                        onChange={(event) => handleChangeGiscusTextField('category', event.target.value)}
                        error={errorMessage.includes('Giscus') || errorMessage.includes('category')}
                        helperText={
                          errorMessage.includes('Giscus') || errorMessage.includes('category')
                            ? errorMessage
                            : undefined
                        }
                        fullWidth
                        size="small"
                        required
                        slotProps={{ select: { labelId: 'manage-design-blog-comment-field-label' } }}
                      >
                        {GISCUS_CATEGORY_OPTIONS.map((category) => (
                          <MenuItem key={category} value={category}>
                            {category}
                          </MenuItem>
                        ))}
                      </TextField>
                    </Stack>
                    <Stack>
                      <Typography variant="subtitle2" sx={{ mb: 1 }}>
                        categoryId
                      </Typography>
                      <TextField
                        value={giscusSettings.categoryId}
                        onChange={(event) => handleChangeGiscusTextField('categoryId', event.target.value)}
                        error={errorMessage.includes('Giscus') || errorMessage.includes('categoryId')}
                        helperText={
                          errorMessage.includes('Giscus') || errorMessage.includes('categoryId')
                            ? errorMessage
                            : undefined
                        }
                        fullWidth
                        size="small"
                        required
                        slotProps={{ htmlInput: { 'aria-label': 'categoryId' } }}
                      />
                    </Stack>

                    <Stack>
                      <Typography id="manage-design-blog-comment-field-label-2" variant="subtitle2" sx={{ mb: 1 }}>
                        inputPosition
                      </Typography>
                      <TextField
                        select
                        value={giscusSettings.inputPosition}
                        onChange={(event) => handleChangeGiscusInputPosition(event.target.value)}
                        fullWidth
                        size="small"
                        required
                        slotProps={{ select: { labelId: 'manage-design-blog-comment-field-label-2' } }}
                      >
                        <MenuItem value="top">
                          {giscusSettings.inputPosition === 'top' ? (
                            <CheckRoundedIcon sx={{ width: 14, height: 14, marginRight: 1 }} />
                          ) : (
                            <i style={{ width: 14, height: 14, marginRight: 8 }} />
                          )}
                          top
                        </MenuItem>
                        <MenuItem value="bottom">
                          {giscusSettings.inputPosition === 'bottom' ? (
                            <CheckRoundedIcon sx={{ width: 14, height: 14, marginRight: 1 }} />
                          ) : (
                            <i style={{ width: 14, height: 14, marginRight: 8 }} />
                          )}
                          bottom
                        </MenuItem>
                      </TextField>
                    </Stack>

                    <Stack>
                      <Typography id="manage-design-blog-comment-field-label-3" variant="subtitle2" sx={{ mb: 1 }}>
                        strict
                      </Typography>
                      <TextField
                        select
                        value={giscusSettings.strict}
                        onChange={(event) => handleChangeGiscusFlag('strict', event.target.value)}
                        fullWidth
                        size="small"
                        slotProps={{ select: { labelId: 'manage-design-blog-comment-field-label-3' } }}
                      >
                        <MenuItem value="0">
                          {giscusSettings.strict === '0' ? (
                            <CheckRoundedIcon sx={{ width: 14, height: 14, marginRight: 1 }} />
                          ) : (
                            <i style={{ width: 14, height: 14, marginRight: 8 }} />
                          )}
                          0
                        </MenuItem>
                        <MenuItem value="1">
                          {giscusSettings.strict === '1' ? (
                            <CheckRoundedIcon sx={{ width: 14, height: 14, marginRight: 1 }} />
                          ) : (
                            <i style={{ width: 14, height: 14, marginRight: 8 }} />
                          )}
                          1
                        </MenuItem>
                      </TextField>
                    </Stack>

                    <Stack>
                      <Typography id="manage-design-blog-comment-field-label-4" variant="subtitle2" sx={{ mb: 1 }}>
                        reactionsEnabled
                      </Typography>
                      <TextField
                        select
                        value={giscusSettings.reactionsEnabled}
                        onChange={(event) => handleChangeGiscusFlag('reactionsEnabled', event.target.value)}
                        fullWidth
                        size="small"
                        slotProps={{ select: { labelId: 'manage-design-blog-comment-field-label-4' } }}
                      >
                        <MenuItem value="0">
                          {giscusSettings.reactionsEnabled === '0' ? (
                            <CheckRoundedIcon sx={{ width: 14, height: 14, marginRight: 1 }} />
                          ) : (
                            <i style={{ width: 14, height: 14, marginRight: 8 }} />
                          )}
                          0
                        </MenuItem>
                        <MenuItem value="1">
                          {giscusSettings.reactionsEnabled === '1' ? (
                            <CheckRoundedIcon sx={{ width: 14, height: 14, marginRight: 1 }} />
                          ) : (
                            <i style={{ width: 14, height: 14, marginRight: 8 }} />
                          )}
                          1
                        </MenuItem>
                      </TextField>
                    </Stack>

                    <Stack>
                      <Typography id="manage-design-blog-comment-field-label-5" variant="subtitle2" sx={{ mb: 1 }}>
                        emitMetadata
                      </Typography>
                      <TextField
                        select
                        value={giscusSettings.emitMetadata}
                        onChange={(event) => handleChangeGiscusFlag('emitMetadata', event.target.value)}
                        fullWidth
                        size="small"
                        slotProps={{ select: { labelId: 'manage-design-blog-comment-field-label-5' } }}
                      >
                        <MenuItem value="0">
                          {giscusSettings.emitMetadata === '0' ? (
                            <CheckRoundedIcon sx={{ width: 14, height: 14, marginRight: 1 }} />
                          ) : (
                            <i style={{ width: 14, height: 14, marginRight: 8 }} />
                          )}
                          0
                        </MenuItem>
                        <MenuItem value="1">
                          {giscusSettings.emitMetadata === '1' ? (
                            <CheckRoundedIcon sx={{ width: 14, height: 14, marginRight: 1 }} />
                          ) : (
                            <i style={{ width: 14, height: 14, marginRight: 8 }} />
                          )}
                          1
                        </MenuItem>
                      </TextField>
                    </Stack>
                  </Stack>
                </div>
              ) : null}
              {isMobile ? (
                <div className={`${styles['button-top']} ${styles['button-action']}`}>
                  <button type="submit" className={`button ${styles.button}`} disabled={isSubmitDisabled}>
                    {isSubmitting ? <LoadingIndicator size={20} /> : null}
                    저장
                  </button>
                </div>
              ) : (
                <Stack direction="row" justifyContent="flex-end">
                  <button type="submit" className="button medium submit" disabled={isSubmitDisabled}>
                    {isSubmitting ? <LoadingIndicator size={20} /> : null}
                    적용하기
                  </button>
                </Stack>
              )}
            </div>

            <FormErrorDialog
              open={isErrorDialogOpen}
              title={errorMessage.includes('Giscus') ? 'Giscus 설정' : null}
              messages={errorMessage ? [errorMessage] : []}
              onClose={() => setIsErrorDialogOpen(false)}
            />

            {errorMessage ? <div className={`paper paper-error ${styles.paper}`}>{errorMessage}</div> : null}
            <PopupMessage
              open={Boolean(successMessage)}
              message={successMessage}
              onClose={() => setSuccessMessage('')}
            />
          </form>
        </div>
      </div>
    </Container>
  );
}
