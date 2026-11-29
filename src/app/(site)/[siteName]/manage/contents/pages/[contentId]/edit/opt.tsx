/* eslint-disable react-hooks/set-state-in-effect */
'use client';

import { type JSX, useEffect, useMemo, useRef, useState } from 'react';
import { useParams, useRouter } from 'next/navigation';
import ErrorOutlineRoundedIcon from '@mui/icons-material/ErrorOutlineRounded';
import InfoOutlineRoundedIcon from '@mui/icons-material/InfoOutlineRounded';
import {
  Box,
  FormControlLabel,
  InputAdornment,
  Stack,
  styled,
  TextField,
  Typography,
  useMediaQuery,
  useTheme,
} from '@mui/material';
import { runInputAdornmentAction } from '@/lib/runInputAdornmentAction';
import { normalizeText } from '@/lib/utils';
import Anchor from '@/components/Anchor';
import { IOSSwitch } from '@/components/customUI/CustomizedSwitches';
import ToastEditor from '@/components/editor/ToastEditor';
import FormErrorDialog from '@/components/FormErrorDialog';
import { LoadingIndicator } from '@/components/LoadingIndicator';
import ScreenState from '@/components/service/ScreenState';
import Container from '../../../../menu';
import styles from '@/app/manage.module.sass';

type InputChangeEvent = Parameters<NonNullable<JSX.IntrinsicElements['input']['onChange']>>[0];
type FormSubmitEvent = Parameters<NonNullable<JSX.IntrinsicElements['form']['onSubmit']>>[0];

type UploadResponse = {
  ok?: boolean;
  path?: string;
  url?: string;
  width?: number | null;
  height?: number | null;
  error?: string;
};

type EditorBlobImage = {
  id: string;
  file: File;
  previewUrl: string;
};

const MAX_EDITOR_IMAGE_FILE_SIZE = 1024 * 1024;
const ACCEPTED_IMAGE_TYPES = ['image/png', 'image/jpeg', 'image/webp'];

type ContentRow = {
  id: string;
  slug: string;
  subject: string;
  summary: string | null;
  content_html: string;
  content_markdown: string | null;
  created_at: string;
  edited_at: string;
  og_image: string | null;
  og_image_url: string | null;
  attachment_slug: string | null;
  attachment_origin: string | null;
  sort_order: number;
  user_id: string;
  site_id: string;
  board_id: string;
  author_name: string;
  is_comment: boolean;
};

export type StatusResponse = {
  boardName: string | null;
  error?: string;
};

export type ContentResponse = {
  content?: ContentRow;
  error?: string;
};

const VisuallyHiddenInput = styled('input')({
  clip: 'rect(0 0 0 0)',
  clipPath: 'inset(50%)',
  height: 1,
  overflow: 'hidden',
  position: 'absolute',
  bottom: 0,
  left: 0,
  whiteSpace: 'nowrap',
  width: 1,
});

function normalizeSlug(rawValue: string) {
  return rawValue
    .trim()
    .toLowerCase()
    .replace(/_/g, '-')
    .replace(/\s+/g, '-')
    .replace(/-+/g, '-')
    .replace(/^-+/g, '')
    .replace(/-+$/g, '');
}

function normalizeBoardName(rawValue: string | null) {
  return rawValue?.trim().toLowerCase() ?? '';
}

function hasEditorContent(html: string) {
  return (
    html
      .replace(/<[^>]*>/g, '')
      .replace(/&nbsp;/g, ' ')
      .trim().length > 0 || /<img\b/i.test(html)
  );
}

function loadImageFromFile(file: File) {
  return new Promise<HTMLImageElement>((resolve, reject) => {
    const imageUrl = URL.createObjectURL(file);
    const image = new Image();

    image.onload = () => {
      URL.revokeObjectURL(imageUrl);
      resolve(image);
    };

    image.onerror = () => {
      URL.revokeObjectURL(imageUrl);
      reject(new Error('이미지를 불러오지 못했습니다.'));
    };

    image.src = imageUrl;
  });
}

function canvasToWebpBlob(canvas: HTMLCanvasElement, quality: number) {
  return new Promise<Blob>((resolve, reject) => {
    canvas.toBlob(
      (blob) => {
        if (!blob) {
          reject(new Error('이미지 변환에 실패했습니다.'));
          return;
        }

        resolve(blob);
      },
      'image/webp',
      quality,
    );
  });
}

async function convertImageToWebpFile(file: File, errorMessage = '이미지는 1MB 이하로 등록해주세요.') {
  const image = await loadImageFromFile(file);
  const canvas = document.createElement('canvas');
  const context = canvas.getContext('2d');

  if (!context) {
    throw new Error('이미지 변환에 실패했습니다.');
  }

  canvas.width = image.naturalWidth;
  canvas.height = image.naturalHeight;
  context.drawImage(image, 0, 0);

  const qualitySteps = [0.92, 0.86, 0.8, 0.74, 0.68, 0.62, 0.56, 0.5];
  let convertedBlob: Blob | null = null;

  for (const quality of qualitySteps) {
    const nextBlob = await canvasToWebpBlob(canvas, quality);

    if (nextBlob.size <= MAX_EDITOR_IMAGE_FILE_SIZE) {
      convertedBlob = nextBlob;
      break;
    }

    convertedBlob = nextBlob;
  }

  if (!convertedBlob || convertedBlob.size > MAX_EDITOR_IMAGE_FILE_SIZE) {
    throw new Error(errorMessage);
  }

  const filename = `${file.name.replace(/\.[^.]+$/, '') || `image-${Date.now()}`}.webp`;

  return new File([convertedBlob], filename, {
    type: 'image/webp',
  });
}

export default function Opt({
  initialStatus,
  initialContent,
  initialError,
}: {
  initialStatus: StatusResponse | null;
  initialContent: ContentResponse | null;
  initialError?: string | null;
}) {
  const router = useRouter();
  const params = useParams();
  const siteName = normalizeText(params.siteName);
  const contentId = normalizeText(params.contentId);

  const theme = useTheme();
  const isNotMobile = useMediaQuery(theme.breakpoints.up('lg'));
  const isMobile = !isNotMobile;
  const fileInputReference = useRef<HTMLInputElement | null>(null);
  const editorBlobImagesReference = useRef<EditorBlobImage[]>([]);

  const [boardName] = useState<string | null>(initialStatus?.boardName ?? null);
  const [slug, setSlug] = useState(initialContent?.content?.slug ?? '');
  const [initialSlug] = useState(initialContent?.content?.slug ?? '');
  const [subject, setSubject] = useState(initialContent?.content?.subject ?? '');
  const [summary, setSummary] = useState(initialContent?.content?.summary ?? '');
  const [contentHtml, setContentHtml] = useState(initialContent?.content?.content_html ?? '');
  const [contentMarkdown, setContentMarkdown] = useState(initialContent?.content?.content_markdown ?? '');
  const [, setEditorBlobImages] = useState<EditorBlobImage[]>([]);
  const [ogImage, setOgImage] = useState(initialContent?.content?.og_image ?? '');
  const [ogImageUrl, setOgImageUrl] = useState(initialContent?.content?.og_image_url ?? '');
  const [isComment, setIsComment] = useState(initialContent?.content?.is_comment ?? false);
  const [slugMessage, setSlugMessage] = useState('');
  const [isSlugAvailable, setIsSlugAvailable] = useState<boolean | null>(null);
  const [errorMessage, setErrorMessage] = useState(initialError || '');
  const [fieldErrors, setFieldErrors] = useState<{
    slug?: string;
    subject?: string;
    content?: string;
    ogImage?: string;
  }>({});
  const [formErrorDialog, setFormErrorDialog] = useState<{ title: string | null; messages: string[] } | null>(
    initialError ? { title: null, messages: [initialError] } : null,
  );
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isUploadingOgImage, setIsUploadingOgImage] = useState(false);
  const [isCheckingSlug, setIsCheckingSlug] = useState(false);
  const [baseUrl, setBaseUrl] = useState('');

  const hasChanges = useMemo(() => {
    const originalContent = initialContent?.content;
    return Boolean(
      originalContent &&
      (slug !== originalContent.slug ||
        subject !== originalContent.subject ||
        summary !== (originalContent.summary ?? '') ||
        contentHtml !== originalContent.content_html ||
        contentMarkdown !== (originalContent.content_markdown ?? '') ||
        ogImage !== (originalContent.og_image ?? '') ||
        isComment !== originalContent.is_comment),
    );
  }, [contentHtml, contentMarkdown, initialContent, isComment, ogImage, slug, subject, summary]);

  useEffect(() => {
    return () => {
      editorBlobImagesReference.current.forEach((image) => URL.revokeObjectURL(image.previewUrl));
      editorBlobImagesReference.current = [];
    };
  }, []);

  function handleSlugChange(event: InputChangeEvent) {
    const normalizedValue = normalizeSlug(event.currentTarget.value);

    setSlug(normalizedValue);
    setSlugMessage('');
    setIsSlugAvailable(null);
    setFieldErrors((current) => ({ ...current, slug: undefined }));
  }

  function handleSubjectChange(event: InputChangeEvent) {
    setSubject(event.currentTarget.value);
    setFieldErrors((current) => ({ ...current, subject: undefined }));
  }

  function handleInputInvalid(field: 'slug' | 'subject', message: string) {
    setFieldErrors((current) => ({ ...current, [field]: message }));
    setFormErrorDialog({ title: '페이지 수정', messages: [message] });
  }

  function handleSummaryChange(event: InputChangeEvent) {
    setSummary(event.currentTarget.value);
  }

  function handleIsCommentChange(event: InputChangeEvent) {
    setIsComment(event.currentTarget.checked);
  }

  async function handleCheckSlug() {
    if (isCheckingSlug || !boardName) {
      return;
    }

    setSlugMessage('');
    setIsSlugAvailable(null);

    try {
      setIsCheckingSlug(true);

      const response = await fetch(
        `/api/manage/contents/pages/check-slug?siteName=${siteName}&boardName=${normalizeBoardName(boardName)}&slug=${slug}&currentSlug=${initialSlug}`,
        {
          method: 'GET',
          credentials: 'include',
        },
      );

      const result = await response.json();

      if (!response.ok) {
        throw new Error(result.error ?? '페이지 식별자 확인에 실패했습니다.');
      }

      if (result.ok) {
        setIsSlugAvailable(true);
        setSlug(result.slug ?? slug);
        setSlugMessage('사용 가능한 페이지 식별자입니다.');
        return;
      }

      setIsSlugAvailable(false);
      setSlug(result.slug ?? slug);
      setSlugMessage(result.error ?? '사용할 수 없는 페이지 식별자입니다.');
    } catch (unknownError) {
      if (unknownError instanceof Error) {
        setIsSlugAvailable(false);
        setSlugMessage(unknownError.message || '페이지 식별자 확인에 실패했습니다.');
      } else {
        setIsSlugAvailable(false);
        setSlugMessage('페이지 식별자 확인에 실패했습니다.');
      }
    } finally {
      setIsCheckingSlug(false);
    }
  }

  function handleClickOgImageUpload() {
    if (isUploadingOgImage) {
      return;
    }

    fileInputReference.current?.click();
  }

  async function handleOgImageFileChange(event: InputChangeEvent) {
    const inputElement = event.currentTarget;
    const selectedFile = inputElement.files?.[0];

    if (!selectedFile || isUploadingOgImage) {
      inputElement.value = '';
      return;
    }

    setErrorMessage('');
    setIsUploadingOgImage(true);

    try {
      if (!ACCEPTED_IMAGE_TYPES.includes(selectedFile.type))
        throw new Error('PNG, JPEG, WEBP 이미지만 등록할 수 있습니다.');
      if (selectedFile.size > MAX_EDITOR_IMAGE_FILE_SIZE)
        throw new Error('오픈그래프 이미지는 1MB 이하로 등록해주세요.');

      const formData = new FormData();
      formData.append('file', selectedFile);

      const response = await fetch('/api/attachment/add/og-image', {
        method: 'POST',
        credentials: 'include',
        body: formData,
      });

      const result = await response.json();

      if (!response.ok) {
        throw new Error(result.error ?? '오픈그래프 이미지 업로드에 실패했습니다.');
      }

      setOgImage(result.ogImage ?? '');
      setOgImageUrl(result.url ?? '');
    } catch (unknownError) {
      const message =
        unknownError instanceof Error
          ? unknownError.message || '오픈그래프 이미지 업로드에 실패했습니다.'
          : '오픈그래프 이미지 업로드에 실패했습니다.';
      setFieldErrors((current) => ({ ...current, ogImage: message }));
      setFormErrorDialog({
        title: unknownError instanceof TypeError ? null : '오픈그래프 이미지',
        messages: [message],
      });
      if (unknownError instanceof Error) {
        setErrorMessage(unknownError.message || '오픈그래프 이미지 업로드에 실패했습니다.');
      } else {
        setErrorMessage('오픈그래프 이미지 업로드에 실패했습니다.');
      }
    } finally {
      setIsUploadingOgImage(false);
      inputElement.value = '';
    }
  }

  async function uploadPostImage(file: File) {
    const formData = new FormData();

    formData.append('file', file);
    formData.append('folder', 'editor');
    formData.append('siteName', siteName);

    const response = await fetch('/api/attachment/add/post', {
      method: 'POST',
      credentials: 'include',
      body: formData,
    });

    const result = (await response.json()) as UploadResponse;

    if (!response.ok) {
      throw new Error(result.error ?? '이미지 업로드에 실패했습니다.');
    }

    if (!result.path || !result.url) {
      throw new Error('이미지 업로드에 실패했습니다.');
    }

    return {
      path: result.path,
      url: result.url,
      width: typeof result.width === 'number' ? result.width : null,
      height: typeof result.height === 'number' ? result.height : null,
    };
  }

  async function handleUploadEditorImage(file: Blob | File) {
    const editorFile =
      file instanceof File
        ? file
        : new File([file], `editor-${Date.now()}.png`, {
            type: file.type || 'image/png',
          });

    if (!ACCEPTED_IMAGE_TYPES.includes(editorFile.type)) {
      throw new Error('png, jpeg, webp 이미지만 등록할 수 있습니다.');
    }

    if (editorFile.size > MAX_EDITOR_IMAGE_FILE_SIZE) {
      throw new Error('이미지는 1MB 이하로 등록해주세요.');
    }

    const previewUrl = URL.createObjectURL(editorFile);
    const nextImage = {
      id: `${Date.now()}-${Math.random().toString(36).slice(2, 10)}`,
      file: editorFile,
      previewUrl,
    };

    editorBlobImagesReference.current = [...editorBlobImagesReference.current, nextImage];
    setEditorBlobImages(editorBlobImagesReference.current);

    return previewUrl;
  }

  function replaceAllImageUrl(value: string, fromUrl: string, toUrl: string) {
    return value.split(fromUrl).join(toUrl);
  }

  async function uploadEditorImagesIfNeeded() {
    const currentEditorBlobImages = editorBlobImagesReference.current;

    if (currentEditorBlobImages.length === 0) {
      return {
        contentHtml,
        contentMarkdown,
        uploadedPaths: [] as string[],
      };
    }

    let nextContentHtml = contentHtml;
    let nextContentMarkdown = contentMarkdown;
    const usedPreviewUrls = new Set<string>();
    const uploadedPaths: string[] = [];

    for (const image of currentEditorBlobImages) {
      const isUsedInHtml = nextContentHtml.includes(image.previewUrl);
      const isUsedInMarkdown = nextContentMarkdown.includes(image.previewUrl);

      if (!isUsedInHtml && !isUsedInMarkdown) {
        URL.revokeObjectURL(image.previewUrl);
        continue;
      }

      const webpFile = await convertImageToWebpFile(image.file, '이미지는 1MB 이하로 등록해주세요.');
      const uploadedImage = await uploadPostImage(webpFile);
      uploadedPaths.push(uploadedImage.path);

      nextContentHtml = replaceAllImageUrl(nextContentHtml, image.previewUrl, uploadedImage.url);
      nextContentMarkdown = replaceAllImageUrl(nextContentMarkdown, image.previewUrl, uploadedImage.url);
      usedPreviewUrls.add(image.previewUrl);

      URL.revokeObjectURL(image.previewUrl);
    }

    const remainingEditorBlobImages = currentEditorBlobImages.filter((image) => !usedPreviewUrls.has(image.previewUrl));

    editorBlobImagesReference.current = remainingEditorBlobImages;
    setContentHtml(nextContentHtml);
    setContentMarkdown(nextContentMarkdown);
    setEditorBlobImages(remainingEditorBlobImages);

    return {
      contentHtml: nextContentHtml,
      contentMarkdown: nextContentMarkdown,
      uploadedPaths,
    };
  }

  async function deleteUploadedEditorImages(paths: string[]) {
    await Promise.all(
      paths.map((path) =>
        fetch('/api/attachment/delete/post', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          credentials: 'include',
          body: JSON.stringify({ siteName, path }),
        }).catch(() => undefined),
      ),
    );
  }

  async function handleSubmit(event: FormSubmitEvent) {
    event.preventDefault();

    if (isSubmitting || !boardName) {
      return;
    }

    const nextFieldErrors: { slug?: string; subject?: string; content?: string } = {};
    if (!slug) nextFieldErrors.slug = '페이지 식별자를 입력해주세요.';
    if (!subject.trim()) nextFieldErrors.subject = '페이지 제목을 입력해주세요.';
    if (!hasEditorContent(contentHtml)) nextFieldErrors.content = '페이지 내용을 입력해주세요.';
    if (Object.keys(nextFieldErrors).length > 0) {
      setFieldErrors(nextFieldErrors);
      setFormErrorDialog({ title: '페이지 수정', messages: Object.values(nextFieldErrors) });
      return;
    }

    setErrorMessage('');
    setFieldErrors({});
    setIsSubmitting(true);
    let uploadedEditorPaths: string[] = [];

    try {
      const slugCheckResponse = await fetch(
        `/api/manage/contents/pages/check-slug?siteName=${siteName}&boardName=${normalizeBoardName(boardName)}&slug=${slug}&currentSlug=${initialSlug}`,
        {
          method: 'GET',
          credentials: 'include',
        },
      );

      const slugCheckResult = await slugCheckResponse.json();

      if (!slugCheckResponse.ok) {
        throw new Error(slugCheckResult.error ?? '페이지 식별자 확인에 실패했습니다.');
      }

      if (!slugCheckResult.ok) {
        setIsSlugAvailable(false);
        setSlugMessage(slugCheckResult.error ?? '사용할 수 없는 페이지 식별자입니다.');
        throw new Error(slugCheckResult.error ?? '사용할 수 없는 페이지 식별자입니다.');
      }

      setSlug(slugCheckResult.slug ?? slug);
      setIsSlugAvailable(true);
      setSlugMessage('사용 가능한 페이지 식별자입니다.');

      const uploadedEditorContent = await uploadEditorImagesIfNeeded();
      uploadedEditorPaths = uploadedEditorContent.uploadedPaths;

      const response = await fetch(`/api/manage/contents/pages/${contentId}/edit`, {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
        },
        credentials: 'include',
        body: JSON.stringify({
          siteName,
          slug: slugCheckResult.slug ?? slug,
          subject,
          summary,
          contentHtml: uploadedEditorContent.contentHtml,
          contentMarkdown: uploadedEditorContent.contentMarkdown,
          ogImage: ogImage || null,
          attachmentSlug: null,
          attachmentOrigin: null,
          isComment,
        }),
      });

      const result = await response.json();

      if (!response.ok) {
        throw new Error(result.error ?? '페이지 수정에 실패했습니다.');
      }

      router.replace(`/${siteName}/manage/contents/pages/${result.slug}`);
    } catch (unknownError) {
      await deleteUploadedEditorImages(uploadedEditorPaths);
      const originalOgImage = initialContent?.content?.og_image ?? '';
      if (ogImage && ogImage !== originalOgImage) {
        await fetch('/api/attachment/delete/og-image', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          credentials: 'include',
          body: JSON.stringify({ path: ogImage }),
        }).catch(() => undefined);
      }
      const message =
        unknownError instanceof Error
          ? unknownError.message || '페이지 수정에 실패했습니다.'
          : '페이지 수정에 실패했습니다.';
      if (message.includes('식별자')) setFieldErrors((current) => ({ ...current, slug: message }));
      if (message.includes('제목')) setFieldErrors((current) => ({ ...current, subject: message }));
      if (message.includes('내용')) setFieldErrors((current) => ({ ...current, content: message }));
      setFormErrorDialog({ title: unknownError instanceof TypeError ? null : '페이지 수정', messages: [message] });
      if (unknownError instanceof Error) {
        setErrorMessage(unknownError.message || '페이지 수정에 실패했습니다.');
      } else {
        setErrorMessage('페이지 수정에 실패했습니다.');
      }
      setIsSubmitting(false);
    }
  }

  useEffect(() => {
    setBaseUrl(window.location.origin);
  }, []);

  if (initialError || !initialStatus?.boardName || !initialContent?.content) {
    const message = initialError || '페이지를 불러오지 못했습니다.';
    return (
      <Container pageTitle="콘텐츠 관리" pageBack={`/${siteName}/manage/contents/pages/${contentId}`} menu="contents">
        <div className={`container ${styles.container}`}>
          <div className={`content ${styles.content} ${styles['content-manage']} ${styles.Content}`}>
            <div className={`paper paper-error ${styles.paper}`}>{message}</div>
            <ScreenState>{message}</ScreenState>
            <FormErrorDialog
              open={Boolean(formErrorDialog)}
              title={null}
              messages={[message]}
              onClose={() => setFormErrorDialog(null)}
            />
          </div>
        </div>
      </Container>
    );
  }

  return (
    <Container pageTitle="콘텐츠 관리" pageBack={`/${siteName}/manage/contents/pages/${contentId}`} menu="contents">
      <div className={`container ${styles.container}`}>
        <div className={`content ${styles.content} ${styles['content-manage']} ${styles.Content}`}>
          <div className={`paper ${styles.paper}`}>
            <Stack component="form" gap={2.5} onSubmit={handleSubmit}>
              <Stack gap={1}>
                <Typography variant="subtitle2">페이지 식별자 *</Typography>
                <TextField
                  value={slug}
                  onChange={handleSlugChange}
                  required
                  error={Boolean(fieldErrors.slug)}
                  onInvalid={() => handleInputInvalid('slug', '페이지 식별자를 영소문자로 시작해 입력해주세요.')}
                  onKeyDown={(event) => runInputAdornmentAction(event, handleCheckSlug, isCheckingSlug)}
                  fullWidth
                  size="small"
                  helperText={fieldErrors.slug || `관리 화면: ${baseUrl}/${siteName}/manage/contents/pages/${slug}`}
                  slotProps={{
                    htmlInput: { 'aria-label': '페이지 식별자', pattern: '[a-z][a-z0-9-]*' },
                    input: {
                      startAdornment: (
                        <InputAdornment position="start">
                          {baseUrl}/{siteName}/p/
                        </InputAdornment>
                      ),
                      endAdornment: (
                        <InputAdornment position="end">
                          <button
                            type="button"
                            className="button small action"
                            onClick={() => void handleCheckSlug()}
                            disabled={isCheckingSlug}
                          >
                            {isCheckingSlug ? <LoadingIndicator size={20} /> : null}
                            중복 확인
                          </button>
                        </InputAdornment>
                      ),
                    },
                  }}
                />
                {slugMessage ? (
                  <p className={`alert ${isSlugAvailable ? 'info' : 'error'}`}>
                    {isSlugAvailable ? <ErrorOutlineRoundedIcon /> : <InfoOutlineRoundedIcon />}
                    <span>{slugMessage}</span>
                  </p>
                ) : null}
              </Stack>
              <Stack gap={1}>
                <Typography variant="subtitle2">페이지 제목 *</Typography>
                <TextField
                  value={subject}
                  onChange={handleSubjectChange}
                  required
                  error={Boolean(fieldErrors.subject)}
                  helperText={fieldErrors.subject}
                  onInvalid={() => handleInputInvalid('subject', '페이지 제목을 입력해주세요.')}
                  fullWidth
                  size="small"
                  slotProps={{ htmlInput: { 'aria-label': '페이지 제목' } }}
                />
              </Stack>
              <Stack gap={1}>
                <Typography variant="subtitle2">페이지 부제목</Typography>
                <TextField
                  value={summary}
                  onChange={handleSummaryChange}
                  fullWidth
                  size="small"
                  slotProps={{ htmlInput: { 'aria-label': '페이지 부제목' } }}
                />
              </Stack>
              <Stack direction="column" gap={1.5}>
                <Stack direction="row" gap={2} justifyContent="space-between" alignItems="center">
                  <Typography variant="subtitle2">오픈그래프 이미지</Typography>

                  <VisuallyHiddenInput
                    ref={fileInputReference}
                    type="file"
                    accept="image/png,image/jpeg,image/webp"
                    onChange={handleOgImageFileChange}
                  />
                  <button
                    type="button"
                    className="button small action"
                    onClick={handleClickOgImageUpload}
                    disabled={isUploadingOgImage}
                  >
                    {isUploadingOgImage ? <LoadingIndicator size={20} /> : null}
                    {ogImageUrl ? '이미지 교체' : '이미지 추가'}
                  </button>
                </Stack>
                <Stack direction="column" gap={2}>
                  {ogImageUrl ? (
                    <Box
                      component="img"
                      src={ogImageUrl}
                      alt="오픈그래프 이미지"
                      sx={{ maxWidth: '100%', height: 'auto', display: 'block', mb: 1.5 }}
                    />
                  ) : null}
                </Stack>
              </Stack>

              <Box>
                <Typography sx={{ mb: 1 }} variant="subtitle2">
                  페이지 내용 *
                </Typography>
                <ToastEditor
                  initialValue={contentHtml}
                  initialMarkdown={contentMarkdown}
                  initialEditType="markdown"
                  themeMode={theme.palette.mode === 'dark' ? 'dark' : 'light'}
                  markdownStatus="markdown-on"
                  onHtmlChange={setContentHtml}
                  onMarkdownChange={setContentMarkdown}
                  onUploadImage={handleUploadEditorImage}
                />
                {fieldErrors.content ? (
                  <p className="alert error" role="alert">
                    <ErrorOutlineRoundedIcon />
                    <span>{fieldErrors.content}</span>
                  </p>
                ) : null}
              </Box>

              <FormControlLabel
                control={<IOSSwitch sx={{ m: 1 }} checked={isComment} onChange={handleIsCommentChange} />}
                label={isComment ? '댓글 허용' : '댓글 금지'}
              />

              <Stack direction="row" gap={1.5} justifyContent="space-between">
                {isMobile ? (
                  <div className={`${styles['button-top']} ${styles['button-back']}`}>
                    <Anchor
                      href={`/${siteName}/manage/contents/pages/${contentId}`}
                      className={`button ${styles.button}`}
                    >
                      취소
                    </Anchor>
                  </div>
                ) : (
                  <Anchor href={`/${siteName}/manage/contents/pages/${contentId}`} className="button medium cancel">
                    취소
                  </Anchor>
                )}
                {isMobile ? (
                  <div className={`${styles['button-top']} ${styles['button-action']}`}>
                    <button
                      type="submit"
                      className={`button ${styles.button}`}
                      disabled={isSubmitting || !boardName || !hasChanges}
                    >
                      {isSubmitting ? <LoadingIndicator size={20} /> : null}
                      저장
                    </button>
                  </div>
                ) : (
                  <button
                    type="submit"
                    className="button medium submit"
                    disabled={isSubmitting || !boardName || !hasChanges}
                  >
                    {isSubmitting ? <LoadingIndicator size={20} /> : null}
                    저장
                  </button>
                )}
              </Stack>

              {errorMessage ? <div className={`paper paper-error ${styles.paper}`}>{errorMessage}</div> : null}
              <FormErrorDialog
                open={Boolean(formErrorDialog)}
                title={formErrorDialog?.title ?? null}
                messages={formErrorDialog?.messages ?? []}
                onClose={() => setFormErrorDialog(null)}
              />
            </Stack>
          </div>
        </div>
      </div>
    </Container>
  );
}
