'use client';

import { type JSX, useEffect, useRef, useState } from 'react';
import { useParams, useRouter, useSearchParams } from 'next/navigation';
import InfoOutlineRoundedIcon from '@mui/icons-material/InfoOutlineRounded';
import {
  Box,
  FormControl,
  FormControlLabel,
  ListItemText,
  Radio,
  RadioGroup,
  Stack,
  styled,
  TextField,
  Typography,
  useMediaQuery,
  useTheme,
} from '@mui/material';
import type { SelectChangeEvent } from '@mui/material/Select';
import { AdapterDateFns } from '@mui/x-date-pickers/AdapterDateFns';
import { DateTimePicker } from '@mui/x-date-pickers/DateTimePicker';
import { LocalizationProvider } from '@mui/x-date-pickers/LocalizationProvider';
import { ko } from 'date-fns/locale/ko';
import { AI_USAGE_REQUIRED_MESSAGE, type AiUsage, normalizeAiUsage } from '@/lib/service/site/blog/aiUsage';
import { normalizeText } from '@/lib/utils';
import Anchor from '@/components/Anchor';
import Captcha from '@/components/Captcha';
import { IOSSwitch } from '@/components/customUI/CustomizedSwitches';
import SpellCheckDialog, {
  type SpellCheckDialogHandle,
  type SpellCheckSection,
} from '@/components/editor/SpellCheckDialog';
import ToastEditor from '@/components/editor/ToastEditor';
import FormErrorDialog from '@/components/FormErrorDialog';
import { LoadingIndicator } from '@/components/LoadingIndicator';
import PostAttachmentUploader, { type PostAttachmentValue } from '@/components/PostAttachmentUploader';
import MenuItem from '@/components/SelectMenuItem';
import Select from '@/components/SelectWithCheck';
import BlogPostAiUsageField from '@/components/service/blog/BlogPostAiUsageField';
import BlogPostPromotionFields, {
  emptyBlogPromotion,
  type BlogPromotionStatus,
  type BlogPromotionValue,
} from '@/components/service/blog/BlogPostPromotionFields';
import BlogVideoUploader, { type BlogVideoFormValue } from '@/components/service/blog/BlogVideoUploader';
import Container from '../../../menu';
import CoPostPartnerPicker, { type CoPostPartner } from '../coPostPartnerPicker';
import HashtagInput from '../hashtagInput';
import styles from '@/app/manage.module.sass';

type PublishTimeMode = 'now' | 'scheduled';

type InputChangeEvent = Parameters<NonNullable<JSX.IntrinsicElements['input']['onChange']>>[0];
type FormSubmitEvent = Parameters<NonNullable<JSX.IntrinsicElements['form']['onSubmit']>>[0];

type CommentProvider = 'none' | 'giscus' | 'disqus' | 'velhub';

export type StatusResponse = {
  hasBoard: boolean;
  boardName: string | null;
  commentProvider: CommentProvider;
  markdown_status: string | null;
  authority: string;
  canUploadVideo?: boolean;
};

type CreateResponse = {
  ok?: boolean;
  slug?: string;
  error?: string;
  code?: string;
};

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

type CategoryRow = {
  id: string;
  category_key: string;
  category_label: string;
  summary: string | null;
  thumbnail_image: string | null;
  sort_order: number;
  board_id: string;
  site_id: string;
  created_at?: string;
};

export type CategoryListResponse = {
  categories?: CategoryRow[];
  error?: string;
};

type SeriesRow = {
  id: string;
  created_at: string;
  series_key: string;
  series_label: string;
  summary: string | null;
  thumbnail_image: string | null;
  board_id: string;
  site_id: string;
  last_published_at: string | null;
  is_completed: boolean;
  is_subscription?: boolean | null;
  user_id: string | null;
};

export type SeriesListResponse = {
  series?: SeriesRow[];
  error?: string;
};

const MAX_EDITOR_IMAGE_FILE_SIZE = 1024 * 1024;
const ACCEPTED_IMAGE_TYPES = ['image/png', 'image/jpeg', 'image/webp'];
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

function loadImageFromFile(file: File) {
  return new Promise<HTMLImageElement>((resolve, reject) => {
    const image = new Image();
    const objectUrl = URL.createObjectURL(file);

    image.onload = () => {
      URL.revokeObjectURL(objectUrl);
      resolve(image);
    };

    image.onerror = () => {
      URL.revokeObjectURL(objectUrl);
      reject(new Error('이미지 정보를 불러오지 못했습니다.'));
    };

    image.src = objectUrl;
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

function createWebpFile(blob: Blob, originalFile: File) {
  const baseName = originalFile.name.replace(/\.[^.]+$/, '') || `editor-${Date.now()}`;

  return new File([blob], `${baseName}.webp`, {
    type: 'image/webp',
  });
}

async function convertImageToWebpFile(file: File, maxSizeMessage: string) {
  if (!ACCEPTED_IMAGE_TYPES.includes(file.type)) {
    throw new Error('png, jpeg, webp 이미지만 등록할 수 있습니다.');
  }

  if (file.size > MAX_EDITOR_IMAGE_FILE_SIZE) {
    throw new Error(maxSizeMessage);
  }

  const image = await loadImageFromFile(file);
  const canvas = document.createElement('canvas');
  const context = canvas.getContext('2d');

  if (!context) {
    throw new Error('이미지 변환에 실패했습니다.');
  }

  canvas.width = image.naturalWidth;
  canvas.height = image.naturalHeight;
  context.drawImage(image, 0, 0);

  const qualities = [0.92, 0.86, 0.8, 0.74, 0.68];

  for (const quality of qualities) {
    const nextBlob = await canvasToWebpBlob(canvas, quality);

    if (nextBlob.size <= MAX_EDITOR_IMAGE_FILE_SIZE) {
      return createWebpFile(nextBlob, file);
    }
  }

  throw new Error(maxSizeMessage);
}

export default function Opt({
  initialStatus,
  initialCategories,
  initialSeries,
  initialPromotionStatus,
  initialError,
}: {
  initialStatus: StatusResponse | null;
  initialCategories: CategoryListResponse | null;
  initialSeries: SeriesListResponse | null;
  initialPromotionStatus: BlogPromotionStatus | null;
  initialError: string;
}) {
  const router = useRouter();
  const params = useParams();
  const siteName = normalizeText(params.siteName);
  const searchParams = useSearchParams();

  const theme = useTheme();
  const isNotMobile = useMediaQuery(theme.breakpoints.up('lg'));
  const isMobile = !isNotMobile;

  const fileInputReference = useRef<HTMLInputElement | null>(null);
  const editorBlobImagesReference = useRef<EditorBlobImage[]>([]);
  const [contentInsert, setContentInsert] = useState<{ value: string; version: number } | null>(null);

  function handleVideoTimestampAdd(timestamp: string) {
    setContentInsert({ value: `${timestamp} `, version: Date.now() });
  }
  const formReference = useRef<HTMLFormElement | null>(null);
  const spellCheckReference = useRef<SpellCheckDialogHandle | null>(null);
  const isSpellCheckConfirmedReference = useRef(false);
  const [contentReplacement, setContentReplacement] = useState<{ value: string; version: number } | null>(null);
  const [paidPreviewReplacement, setPaidPreviewReplacement] = useState<{ value: string; version: number } | null>(null);

  const [subject, setSubject] = useState('');
  const [summary, setSummary] = useState('');
  const [contentHtml, setContentHtml] = useState('');
  const [contentMarkdown, setContentMarkdown] = useState('');
  const [paidPreviewHtml, setPaidPreviewHtml] = useState('');
  const [paidPreviewMarkdown, setPaidPreviewMarkdown] = useState('');
  const [editorBlobImages, setEditorBlobImages] = useState<EditorBlobImage[]>([]);
  const [thumbnailImage, setThumbnailImage] = useState('');
  const [thumbnailImageUrl, setThumbnailImageUrl] = useState('');
  const [thumbnailWidth, setThumbnailWidth] = useState<number | null>(null);
  const [thumbnailHeight, setThumbnailHeight] = useState<number | null>(null);
  const [hasBoard] = useState(initialStatus?.hasBoard ?? false);
  const [authority] = useState(initialStatus?.authority ?? '');
  const [boardName] = useState<string | null>(initialStatus?.boardName ?? null);
  const [categories] = useState<CategoryRow[]>(initialCategories?.categories ?? []);
  const [seriesList] = useState<SeriesRow[]>(initialSeries?.series ?? []);
  const [selectedCategories, setSelectedCategories] = useState<string[]>([]);
  const [blogHashtags, setBlogHashtags] = useState<string[]>([]);
  const [selectedSeriesKey, setSelectedSeriesKey] = useState('');
  const availableSeries = seriesList.filter((series) => !series.is_completed);
  const isSubscriptionSeries = Boolean(
    seriesList.find((series) => series.series_key === selectedSeriesKey)?.is_subscription,
  );
  const canRegisterPaidPreview = isSubscriptionSeries;
  const [promotion, setPromotion] = useState<BlogPromotionValue>(emptyBlogPromotion);
  const [attachments, setAttachments] = useState<PostAttachmentValue[]>([]);
  const [hasIncompleteAttachmentUpload, setHasIncompleteAttachmentUpload] = useState(false);
  const [video, setVideo] = useState<BlogVideoFormValue | null>(null);
  const [hasIncompleteVideoUpload, setHasIncompleteVideoUpload] = useState(false);
  const canUploadVideo = initialStatus?.canUploadVideo === true;
  const [errorMessage, setErrorMessage] = useState(initialError);
  const [fieldErrors, setFieldErrors] = useState<{ subject?: string; content?: string; scheduled?: string }>({});
  const [formErrorDialog, setFormErrorDialog] = useState<{ title: string | null; messages: string[] } | null>(
    initialError ? { title: null, messages: [initialError] } : null,
  );
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [captchaPassToken, setCaptchaPassToken] = useState('');
  const [captchaResetKey, setCaptchaResetKey] = useState(0);
  const [isCaptchaUnlocked, setIsCaptchaUnlocked] = useState(false);

  function handleCaptchaPass(passToken: string) {
    setCaptchaPassToken(passToken);
    setIsCaptchaUnlocked(true);
  }
  const [isUploadingThumbnail, setIsUploadingThumbnail] = useState(false);
  const [commentProvider] = useState<CommentProvider>(initialStatus?.commentProvider ?? 'none');
  const [isComment, setIsComment] = useState(initialStatus?.commentProvider !== 'none');
  const [isSubscriptionCommentPublic, setIsSubscriptionCommentPublic] = useState(false);
  const canSetSubscriptionCommentPublic = isSubscriptionSeries && commentProvider === 'velhub' && isComment;
  const [isRecommended, setIsRecommended] = useState(false);
  const [aiUsage, setAiUsage] = useState<AiUsage | null>(null);
  const [aiUsageError, setAiUsageError] = useState('');
  const [canCoPost, setCanCoPost] = useState(false);
  const [isCoPost, setIsCoPost] = useState(false);
  const [coPostPartner, setCoPostPartner] = useState<CoPostPartner | null>(null);

  useEffect(() => {
    if (!hasBoard) return;

    let isActive = true;

    fetch(`/api/co-posts/partners?siteName=${encodeURIComponent(siteName)}`, { credentials: 'include' })
      .then((response) => {
        if (isActive) setCanCoPost(response.ok);
      })
      .catch(() => undefined);

    return () => {
      isActive = false;
    };
  }, [hasBoard, siteName]);
  const [publishTimeMode, setPublishTimeMode] = useState<PublishTimeMode>('now');
  const [scheduledPublishedAt, setScheduledPublishedAt] = useState<Date | null>(null);
  const ti = normalizeText(searchParams.get('t'));

  useEffect(() => {
    editorBlobImagesReference.current = editorBlobImages;
  }, [editorBlobImages]);

  useEffect(() => {
    return () => {
      editorBlobImagesReference.current.forEach((image) => URL.revokeObjectURL(image.previewUrl));
      editorBlobImagesReference.current = [];
    };
  }, []);

  function handlePublishTimeModeChange(event: InputChangeEvent) {
    const nextValue = event.currentTarget.value;

    if (nextValue !== 'now' && nextValue !== 'scheduled') {
      return;
    }

    setPublishTimeMode(nextValue);

    if (nextValue === 'now') {
      setScheduledPublishedAt(null);
    }

    setErrorMessage('');
  }

  function getScheduledPublishedAtIsoString() {
    if (!scheduledPublishedAt) {
      return '';
    }

    const nextDate = new Date(scheduledPublishedAt);
    nextDate.setSeconds(0, 0);

    if (Number.isNaN(nextDate.getTime())) {
      return '';
    }

    return nextDate.toISOString();
  }

  function handleSubjectChange(event: InputChangeEvent) {
    setSubject(event.currentTarget.value);
    setFieldErrors((current) => ({ ...current, subject: undefined }));
  }

  function handleSummaryChange(event: InputChangeEvent) {
    setSummary(event.currentTarget.value);
  }

  function hasEditorContent(value: string) {
    return (
      value
        .replace(/<[^>]*>/g, '')
        .replace(/&nbsp;/g, ' ')
        .trim().length > 0 || /<img\b/i.test(value)
    );
  }

  function handleCategoryChange(event: SelectChangeEvent<string[]>) {
    const value = event.target.value;
    setSelectedCategories(typeof value === 'string' ? value.split(',') : value);
  }

  function handleSeriesChange(event: SelectChangeEvent<string>) {
    setSelectedSeriesKey(event.target.value);
  }

  function handleClickThumbnailUpload() {
    if (isUploadingThumbnail) {
      return;
    }

    fileInputReference.current?.click();
  }

  function handleIsCommentChange(event: InputChangeEvent) {
    setIsComment(event.currentTarget.checked);
  }

  async function handleThumbnailFileChange(event: InputChangeEvent) {
    const inputElement = event.currentTarget;
    const selectedFile = inputElement.files?.[0];

    if (!selectedFile || isUploadingThumbnail) {
      inputElement.value = '';
      return;
    }

    setErrorMessage('');
    setIsUploadingThumbnail(true);

    try {
      const imageUrl = URL.createObjectURL(selectedFile);

      const imageSize = await new Promise<{ width: number; height: number }>((resolve, reject) => {
        const image = new Image();

        image.onload = () => {
          resolve({
            width: image.naturalWidth,
            height: image.naturalHeight,
          });
          URL.revokeObjectURL(imageUrl);
        };

        image.onerror = () => {
          reject(new Error('썸네일 이미지 정보를 불러오지 못했습니다.'));
          URL.revokeObjectURL(imageUrl);
        };

        image.src = imageUrl;
      });

      const response = await fetch('/api/attachment/add/og-image', {
        method: 'POST',
        credentials: 'include',
        body: (() => {
          const formData = new FormData();
          formData.append('file', selectedFile);
          return formData;
        })(),
      });

      const result = await response.json();

      if (!response.ok) {
        throw new Error(result.error ?? '썸네일 이미지 업로드에 실패했습니다.');
      }

      setThumbnailImage(typeof result.ogImage === 'string' ? result.ogImage : '');
      setThumbnailImageUrl(typeof result.url === 'string' ? result.url : '');
      setThumbnailWidth(imageSize.width);
      setThumbnailHeight(imageSize.height);
    } catch (unknownError) {
      if (unknownError instanceof Error) {
        setErrorMessage(unknownError.message || '썸네일 이미지 업로드에 실패했습니다.');
      } else {
        setErrorMessage('썸네일 이미지 업로드에 실패했습니다.');
      }
    } finally {
      setIsUploadingThumbnail(false);
      inputElement.value = '';
    }
  }

  async function uploadPostImage(file: File, folder: 'editor') {
    const formData = new FormData();
    formData.append('file', file);
    formData.append('folder', folder);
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
        paidPreviewHtml,
        paidPreviewMarkdown,
        uploadedPaths: [] as string[],
      };
    }

    let nextContentHtml = contentHtml;
    let nextContentMarkdown = contentMarkdown;
    let nextPaidPreviewHtml = paidPreviewHtml;
    let nextPaidPreviewMarkdown = paidPreviewMarkdown;
    const usedPreviewUrls = new Set<string>();
    const uploadedPaths: string[] = [];

    for (const image of currentEditorBlobImages) {
      const isUsedInHtml = nextContentHtml.includes(image.previewUrl);
      const isUsedInMarkdown = nextContentMarkdown.includes(image.previewUrl);
      const isUsedInPaidPreviewHtml = nextPaidPreviewHtml.includes(image.previewUrl);
      const isUsedInPaidPreviewMarkdown = nextPaidPreviewMarkdown.includes(image.previewUrl);

      if (!isUsedInHtml && !isUsedInMarkdown && !isUsedInPaidPreviewHtml && !isUsedInPaidPreviewMarkdown) {
        URL.revokeObjectURL(image.previewUrl);
        continue;
      }

      const webpFile = await convertImageToWebpFile(image.file, '이미지는 1MB 이하로 등록해주세요.');
      const uploadedImage = await uploadPostImage(webpFile, 'editor');
      uploadedPaths.push(uploadedImage.path);

      nextContentHtml = replaceAllImageUrl(nextContentHtml, image.previewUrl, uploadedImage.url);
      nextContentMarkdown = replaceAllImageUrl(nextContentMarkdown, image.previewUrl, uploadedImage.url);
      nextPaidPreviewHtml = replaceAllImageUrl(nextPaidPreviewHtml, image.previewUrl, uploadedImage.url);
      nextPaidPreviewMarkdown = replaceAllImageUrl(nextPaidPreviewMarkdown, image.previewUrl, uploadedImage.url);
      usedPreviewUrls.add(image.previewUrl);

      URL.revokeObjectURL(image.previewUrl);
    }

    const remainingEditorBlobImages = currentEditorBlobImages.filter((image) => !usedPreviewUrls.has(image.previewUrl));

    editorBlobImagesReference.current = remainingEditorBlobImages;
    setContentHtml(nextContentHtml);
    setContentMarkdown(nextContentMarkdown);
    setPaidPreviewHtml(nextPaidPreviewHtml);
    setPaidPreviewMarkdown(nextPaidPreviewMarkdown);
    setEditorBlobImages(remainingEditorBlobImages);

    return {
      contentHtml: nextContentHtml,
      contentMarkdown: nextContentMarkdown,
      paidPreviewHtml: nextPaidPreviewHtml,
      paidPreviewMarkdown: nextPaidPreviewMarkdown,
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

  function getSpellCheckSections(): SpellCheckSection[] {
    return [
      { key: 'subject', label: '제목', kind: 'plain', value: subject },
      { key: 'summary', label: '부제목', kind: 'plain', value: summary },
      ...(canRegisterPaidPreview
        ? [{ key: 'paidPreview', label: '미리보기', kind: 'markdown' as const, value: paidPreviewMarkdown }]
        : []),
      { key: 'content', label: canRegisterPaidPreview ? '본문' : '내용', kind: 'markdown', value: contentMarkdown },
    ];
  }

  function handleApplySpellCheckSection(key: string, value: string) {
    if (key === 'subject') setSubject(value);
    if (key === 'summary') setSummary(value);
    if (key === 'paidPreview') {
      setPaidPreviewMarkdown(value);
      setPaidPreviewReplacement((current) => ({ value, version: (current?.version ?? 0) + 1 }));
    }
    if (key === 'content') {
      setContentMarkdown(value);
      setContentReplacement((current) => ({ value, version: (current?.version ?? 0) + 1 }));
    }
  }

  function handleConfirmSpellCheckSave() {
    isSpellCheckConfirmedReference.current = true;
    formReference.current?.requestSubmit();
  }

  async function handleSubmit(event: FormSubmitEvent) {
    event.preventDefault();

    if (isSubmitting) {
      return;
    }

    if (isUploadingThumbnail) {
      const message = '오픈그래프 이미지 업로드가 끝난 뒤 저장해주세요.';
      setErrorMessage(message);
      setFormErrorDialog({ title: '글쓰기', messages: [message] });
      return;
    }

    if (!hasBoard && authority !== 'admin' && authority !== 'staff') {
      setErrorMessage('최초 글은 스텝만 작성 가능합니다');
      return;
    }

    if (hasIncompleteAttachmentUpload) {
      const message = '첨부 파일 업로드가 끝난 뒤 저장해주세요.';
      setErrorMessage(message);
      setFormErrorDialog({ title: '글쓰기', messages: [message] });
      return;
    }

    if (hasIncompleteVideoUpload) {
      const message = '영상 업로드가 끝난 뒤 저장해주세요.';
      setErrorMessage(message);
      setFormErrorDialog({ title: '글쓰기', messages: [message] });
      return;
    }

    if (video && !video.thumbnailImage) {
      const message = '영상 썸네일을 등록해 주세요.';
      setErrorMessage(message);
      setFormErrorDialog({ title: '글쓰기', messages: [message] });
      return;
    }

    if (video && !isSubscriptionSeries) {
      const message = '영상은 구독 연재 글에만 올릴 수 있습니다. 구독 연재를 고르거나 영상을 삭제해 주세요.';
      setErrorMessage(message);
      setFormErrorDialog({ title: '글쓰기', messages: [message] });
      return;
    }

    if (isCoPost && !coPostPartner) {
      const message = '공동 집필 상대를 선택해주세요.';
      setErrorMessage(message);
      setFormErrorDialog({ title: '글쓰기', messages: [message] });
      return;
    }

    const isScheduled = !isCoPost && publishTimeMode === 'scheduled';
    const publishedAt = isScheduled ? getScheduledPublishedAtIsoString() : '';

    if (isScheduled && !publishedAt) {
      const message = '예약 날짜와 시간을 선택해주세요.';
      setFieldErrors({ scheduled: message });
      setFormErrorDialog({ title: '글쓰기', messages: [message] });
      return;
    }

    const nextErrors: { subject?: string; content?: string; scheduled?: string } = {};
    if (!subject.trim()) nextErrors.subject = '제목을 입력해주세요.';
    if (!hasEditorContent(contentHtml)) nextErrors.content = '내용을 입력해주세요.';
    if (isScheduled && new Date(publishedAt).getTime() <= Date.now()) {
      nextErrors.scheduled = '예약 출간 시간은 현재 시각 이후로 설정해주세요.';
    }
    const nextAiUsageError = aiUsage ? '' : AI_USAGE_REQUIRED_MESSAGE;
    setAiUsageError(nextAiUsageError);
    if (Object.keys(nextErrors).length > 0 || nextAiUsageError) {
      setFieldErrors(nextErrors);
      setFormErrorDialog({
        title: '글쓰기',
        messages: [...Object.values(nextErrors), nextAiUsageError].filter(Boolean),
      });
      return;
    }

    if (!captchaPassToken) {
      setFormErrorDialog({ title: '글쓰기', messages: ['보안 확인을 완료해 주세요.'] });
      return;
    }

    const isSpellCheckConfirmed = isSpellCheckConfirmedReference.current;
    isSpellCheckConfirmedReference.current = false;

    if (
      !isSpellCheckConfirmed &&
      spellCheckReference.current &&
      !spellCheckReference.current.requestSave(getSpellCheckSections())
    ) {
      return;
    }
    setErrorMessage('');
    setFieldErrors({});
    setIsSubmitting(true);
    let uploadedEditorPaths: string[] = [];

    try {
      const uploadedEditorContent = await uploadEditorImagesIfNeeded();
      uploadedEditorPaths = uploadedEditorContent.uploadedPaths;

      const targetUrl = hasBoard && boardName ? `/api/boards/${boardName}/new` : '/api/manage/contents/blog-posts/new';

      const createResponse = await fetch(targetUrl, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        credentials: 'include',
        body: JSON.stringify({
          siteName,
          action: isCoPost ? 'draft' : isScheduled ? 'unknown' : 'publish',
          subject,
          summary,
          contentHtml: uploadedEditorContent.contentHtml,
          contentMarkdown: uploadedEditorContent.contentMarkdown,
          paidPreviewHtml: canRegisterPaidPreview ? uploadedEditorContent.paidPreviewHtml : null,
          paidPreviewMarkdown: canRegisterPaidPreview ? uploadedEditorContent.paidPreviewMarkdown : null,
          thumbnailImage: thumbnailImage || null,
          thumbnailWidth,
          thumbnailHeight,
          categories: selectedCategories,
          blogHashtags: isCoPost ? [] : blogHashtags,
          coPostPartnerSiteId: isCoPost ? coPostPartner?.siteId : null,
          seriesKey: selectedSeriesKey || null,
          promotion: { ...promotion, items: isSubscriptionSeries ? promotion.items : [promotion.item] },
          publishedAt: isScheduled ? publishedAt : null,
          isComment: commentProvider === 'none' ? false : isComment,
          isSubscriptionCommentPublic: canSetSubscriptionCommentPublic && isSubscriptionCommentPublic,
          isRecommended: !isCoPost && publishTimeMode === 'now' ? isRecommended : false,
          aiUsage,
          attachments,
          video: canUploadVideo && !isCoPost && isSubscriptionSeries ? video : null,
          captchaPassToken,
        }),
      });

      const createResult = (await createResponse.json()) as CreateResponse;

      if (!createResponse.ok) {
        if (createResult.code === 'captcha_required') {
          setCaptchaPassToken('');
          setCaptchaResetKey((current) => current + 1);
        }

        if (thumbnailImage) {
          await fetch('/api/attachment/delete/og-image', {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
            },
            credentials: 'include',
            body: JSON.stringify({
              path: thumbnailImage,
            }),
          });
        }

        throw new Error(createResult.error ?? '블로그 글 개설에 실패했습니다.');
      }

      if (!createResult.slug) {
        throw new Error('블로그 글 개설에 실패했습니다.');
      }

      if (isCoPost) router.replace(`/${siteName}/manage/contents/posts`);
      else if (ti === 'i' || publishTimeMode === 'scheduled')
        router.replace(`/${siteName}/manage/contents/posts/${createResult.slug}`);
      else router.replace(`/${siteName}/b/${createResult.slug}`);
    } catch (unknownError) {
      await deleteUploadedEditorImages(uploadedEditorPaths);
      if (thumbnailImage) {
        await fetch('/api/attachment/delete/og-image', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          credentials: 'include',
          body: JSON.stringify({ path: thumbnailImage }),
        }).catch(() => undefined);
      }
      if (unknownError instanceof Error) {
        setErrorMessage(unknownError.message || '블로그 글 개설에 실패했습니다.');
      } else {
        setErrorMessage('블로그 글 개설에 실패했습니다.');
      }
      const message =
        unknownError instanceof Error
          ? unknownError.message || '블로그 글 개설에 실패했습니다.'
          : '블로그 글 개설에 실패했습니다.';
      if (message.includes('제목')) setFieldErrors((current) => ({ ...current, subject: message }));
      if (message.includes('내용')) setFieldErrors((current) => ({ ...current, content: message }));
      if (message.includes('예약')) setFieldErrors((current) => ({ ...current, scheduled: message }));
      setFormErrorDialog({ title: unknownError instanceof TypeError ? null : '글쓰기', messages: [message] });
      setIsSubmitting(false);
    }
  }

  if (!hasBoard && authority !== 'admin' && authority !== 'staff') {
    return (
      <Container pageTitle="콘텐츠 관리" pageBack={`/${siteName}/manage/contents/posts`} menu="contents">
        <div className={`container ${styles.container}`}>
          <div className={`content ${styles.content} ${styles['content-manage']} ${styles.Content}`}>
            <div className={`paper paper-error ${styles.paper}`}>최초 글은 스텝만 작성 가능합니다</div>
            <Box>
              <Anchor href={`/${siteName}/manage/contents/posts`} className="button medium action">
                목록으로 이동
              </Anchor>
            </Box>
          </div>
        </div>
      </Container>
    );
  }

  if (!isCaptchaUnlocked) {
    return (
      <Container pageTitle="콘텐츠 관리" pageBack={`/${siteName}/manage/contents/posts`} menu="contents">
        <div className={`container ${styles.container}`}>
          <div className={`content ${styles.content} ${styles['content-manage']} ${styles.Content}`}>
            <div className={`paper ${styles.paper}`}>
              <Captcha purpose="blog-post" onPass={handleCaptchaPass} />
              <Box sx={{ pt: 2 }}>
                <Anchor
                  href={`/${siteName}/manage/contents/posts`}
                  className="button small normal"
                  style={{ display: 'inline-flex' }}
                >
                  취소
                </Anchor>
              </Box>
            </div>
          </div>
        </div>
      </Container>
    );
  }

  return (
    <Container pageTitle="콘텐츠 관리" pageBack={`/${siteName}/manage/contents/posts`} menu="contents">
      <div className={`container ${styles.container}`}>
        <div className={`content ${styles.content} ${styles['content-manage']} ${styles.Content}`}>
          <div className={`paper ${styles.paper}`}>
            <Stack component="form" ref={formReference} gap={2.5} onSubmit={handleSubmit}>
              <Stack gap={1}>
                <Typography variant="subtitle2">제목 *</Typography>
                <TextField
                  placeholder="제목 (필수)"
                  value={subject}
                  onChange={handleSubjectChange}
                  required
                  error={Boolean(fieldErrors.subject)}
                  helperText={fieldErrors.subject}
                  fullWidth
                  size="small"
                />
              </Stack>
              <Stack gap={1}>
                <Typography variant="subtitle2">부제목</Typography>
                <TextField placeholder="부제목" value={summary} onChange={handleSummaryChange} fullWidth size="small" />
              </Stack>

              {availableSeries.length > 0 ? (
                <Stack gap={1}>
                  <Typography variant="subtitle2">연재 선택</Typography>
                  <FormControl fullWidth size="small">
                    <Select
                      displayEmpty
                      labelId="post-series-select-label"
                      value={selectedSeriesKey}
                      onChange={handleSeriesChange}
                    >
                      <MenuItem value="">
                        <ListItemText primary="선택 안함" />
                      </MenuItem>
                      {availableSeries.map((series) => (
                        <MenuItem key={series.id} value={series.series_key}>
                          <ListItemText primary={series.series_label} />
                        </MenuItem>
                      ))}
                    </Select>
                  </FormControl>
                </Stack>
              ) : null}

              {categories.length > 0 ? (
                <Stack gap={1}>
                  <Typography variant="subtitle2">카테고리 선택</Typography>
                  <FormControl fullWidth size="small">
                    <Select
                      displayEmpty
                      labelId="post-category-select-label"
                      multiple
                      value={selectedCategories}
                      onChange={handleCategoryChange}
                      renderValue={(selected) =>
                        selected.length === 0
                          ? '선택 안함'
                          : categories
                              .filter((category) => selected.includes(category.category_key))
                              .map((category) => category.category_label)
                              .join(', ')
                      }
                    >
                      {categories.map((category) => (
                        <MenuItem key={category.id} value={category.category_key}>
                          <ListItemText primary={category.category_label} />
                        </MenuItem>
                      ))}
                    </Select>
                  </FormControl>
                </Stack>
              ) : null}

              <BlogPostPromotionFields
                siteName={siteName}
                isSubscriptionSeries={isSubscriptionSeries}
                initialStatus={initialPromotionStatus}
                classes={{
                  adProductItem: styles['ad-product-item'],
                  adProductItemError: styles['ad-product-item-error'],
                  adProductThumbnail: styles['ad-product-thumbnail'],
                  adProductFields: styles['ad-product-fields'],
                  adProductDelete: styles['ad-product-delete'],
                  addProductButton: styles['add-product-button'],
                }}
                disabled={isSubmitting}
                value={promotion}
                onChange={setPromotion}
                onError={(message) => setFormErrorDialog({ title: null, messages: [message] })}
              />

              <BlogPostAiUsageField
                value={aiUsage}
                onChange={(value) => {
                  setAiUsage(value);
                  setAiUsageError('');
                }}
                disabled={isSubmitting}
                errorMessage={aiUsageError}
              />

              <Stack direction="column">
                <Stack direction="column" gap={2} justifyContent="space-between">
                  <Typography variant="subtitle2">오픈그래프 이미지</Typography>

                  <VisuallyHiddenInput
                    ref={fileInputReference}
                    type="file"
                    accept="image/png,image/jpeg,image/webp"
                    onChange={handleThumbnailFileChange}
                  />
                  <Stack direction="column">
                    {thumbnailImageUrl ? (
                      <Box
                        component="img"
                        src={thumbnailImageUrl}
                        alt="오픈그래프 이미지"
                        sx={{ maxWidth: '100%', display: 'block', mb: 1.5 }}
                      />
                    ) : null}
                    <Stack direction="row">
                      <button
                        type="button"
                        className="button small action"
                        onClick={handleClickThumbnailUpload}
                        disabled={isUploadingThumbnail}
                      >
                        {isUploadingThumbnail ? <LoadingIndicator size={20} /> : null}
                        {thumbnailImageUrl ? '이미지 교체' : '이미지 추가'}
                      </button>
                    </Stack>
                  </Stack>
                </Stack>
              </Stack>

              {canRegisterPaidPreview ? (
                <>
                  <Stack gap={0.5}>
                    <Typography variant="subtitle2">미리보기</Typography>
                    <Typography variant="body2">연재 구독하지 않은 독자에게 보여줄 내용을 작성해주세요.</Typography>
                    <Typography variant="body2">각주를 지원합니다. 예) [*1 각주설명]</Typography>
                  </Stack>
                  <ToastEditor
                    mapEnabled
                    footnoteEnabled
                    key={`paid-preview-${selectedSeriesKey}`}
                    initialValue={paidPreviewHtml}
                    initialMarkdown={paidPreviewMarkdown}
                    initialEditType="wysiwyg"
                    themeMode={theme.palette.mode === 'dark' ? 'dark' : 'light'}
                    markdownStatus="markdown_default"
                    hideModeSwitch
                    onHtmlChange={setPaidPreviewHtml}
                    onMarkdownChange={setPaidPreviewMarkdown}
                    onUploadImage={handleUploadEditorImage}
                    replacementMarkdown={paidPreviewReplacement}
                  />
                </>
              ) : null}

              {canUploadVideo && !isCoPost && (isSubscriptionSeries || video) ? (
                <BlogVideoUploader
                  siteName={siteName}
                  disabled={isSubmitting}
                  value={video}
                  onChange={setVideo}
                  onUploadStateChange={setHasIncompleteVideoUpload}
                  onTimestampAdd={handleVideoTimestampAdd}
                />
              ) : null}

              <Stack gap={1}>
                <Typography variant="subtitle2">{canRegisterPaidPreview ? '본문작성 *' : '내용 *'}</Typography>
                {canRegisterPaidPreview ? (
                  <Typography variant="body2">연재를 구독한 독자에게 보여줄 본문 내용을 작성해주세요.</Typography>
                ) : null}
                <Typography variant="body2">각주를 지원합니다. 예) [*1 각주설명]</Typography>
                <ToastEditor
                  mapEnabled
                  footnoteEnabled
                  initialValue={contentHtml}
                  initialMarkdown={contentMarkdown}
                  initialEditType="wysiwyg"
                  themeMode={theme.palette.mode === 'dark' ? 'dark' : 'light'}
                  markdownStatus="markdown_default"
                  hideModeSwitch
                  onHtmlChange={setContentHtml}
                  onMarkdownChange={setContentMarkdown}
                  onUploadImage={handleUploadEditorImage}
                  replacementMarkdown={contentReplacement}
                  insertText={contentInsert}
                />
                {fieldErrors.content ? (
                  <p className="alert error" role="alert">
                    <span>{fieldErrors.content}</span>
                  </p>
                ) : null}
              </Stack>
              {canCoPost ? (
                <Stack gap={1}>
                  <FormControlLabel
                    control={
                      <IOSSwitch
                        sx={{ m: 1 }}
                        checked={isCoPost}
                        disabled={isSubmitting}
                        onChange={(event) => setIsCoPost(event.target.checked)}
                      />
                    }
                    label="공동 집필"
                  />
                  {isCoPost ? (
                    <>
                      <p className="alert info">
                        <InfoOutlineRoundedIcon />
                        <span>
                          상대가 초대를 수락하면 함께 작성할 수 있습니다. 공개는 두 사람이 합의한 일시에 됩니다. 공동
                          집필 글에는 해시태그를 쓸 수 없습니다.
                        </span>
                      </p>
                      <CoPostPartnerPicker
                        siteName={siteName}
                        value={coPostPartner}
                        disabled={isSubmitting}
                        onChange={setCoPostPartner}
                      />
                    </>
                  ) : null}
                </Stack>
              ) : null}

              {isCoPost ? null : <HashtagInput siteName={siteName} value={blogHashtags} onChange={setBlogHashtags} />}

              <PostAttachmentUploader
                boardName={boardName ?? 'b'}
                disabled={isSubmitting}
                onChange={setAttachments}
                onUploadStateChange={setHasIncompleteAttachmentUpload}
                siteName={siteName}
                value={attachments}
              />

              {isCoPost ? null : (
                <Stack gap={1}>
                  <Typography variant="subtitle2">블로그 글 출간시간 선택 *</Typography>
                  <RadioGroup value={publishTimeMode} onChange={handlePublishTimeModeChange}>
                    <FormControlLabel value="now" control={<Radio />} label="현재 시각으로 등록하기" />
                    <FormControlLabel value="scheduled" control={<Radio />} label="지정한 날짜와 시간으로 예약" />
                  </RadioGroup>
                </Stack>
              )}

              {!isCoPost && publishTimeMode === 'scheduled' ? (
                <Stack gap={1}>
                  <Typography variant="subtitle2">날짜 및 시간 예약</Typography>
                  <LocalizationProvider dateAdapter={AdapterDateFns} adapterLocale={ko}>
                    <DateTimePicker
                      value={scheduledPublishedAt}
                      onChange={(nextValue) => setScheduledPublishedAt(nextValue)}
                      ampm={false}
                      slotProps={{
                        textField: {
                          fullWidth: true,
                          size: 'small',
                        },
                      }}
                    />
                    {fieldErrors.scheduled ? (
                      <p className="alert error" role="alert">
                        <span>{fieldErrors.scheduled}</span>
                      </p>
                    ) : null}
                  </LocalizationProvider>
                </Stack>
              ) : null}

              {commentProvider !== 'none' ? (
                <FormControlLabel
                  control={<IOSSwitch sx={{ m: 1 }} checked={isComment} onChange={handleIsCommentChange} />}
                  label={isComment ? '댓글 열기' : '댓글 닫기'}
                />
              ) : null}

              {canSetSubscriptionCommentPublic ? (
                <FormControlLabel
                  control={
                    <IOSSwitch
                      sx={{ m: 1 }}
                      checked={isSubscriptionCommentPublic}
                      onChange={(event: InputChangeEvent) => setIsSubscriptionCommentPublic(event.target.checked)}
                    />
                  }
                  label="구독하지 않은 사람에게도 댓글 공개"
                />
              ) : null}

              {isCoPost ? null : (
                <FormControlLabel
                  control={
                    <IOSSwitch
                      sx={{ m: 1 }}
                      checked={isRecommended}
                      onChange={(event) => setIsRecommended(event.target.checked)}
                    />
                  }
                  label="추천 게시물 등록"
                />
              )}

              <SpellCheckDialog
                ref={spellCheckReference}
                siteName={siteName}
                onApplySection={handleApplySpellCheckSection}
                onConfirmSave={handleConfirmSpellCheckSave}
              />

              {captchaPassToken ? null : (
                <Captcha purpose="blog-post" resetKey={captchaResetKey} onPass={setCaptchaPassToken} />
              )}

              <Stack direction="row" gap={1.5} justifyContent="space-between">
                {isMobile ? (
                  <div className={`${styles['button-top']} ${styles['button-back']}`}>
                    <Anchor href={`/${siteName}/manage/contents/posts`} className={`button ${styles.button}`}>
                      취소
                    </Anchor>
                  </div>
                ) : (
                  <Anchor href={`/${siteName}/manage/contents/posts`} className="button medium cancel">
                    취소
                  </Anchor>
                )}
                {isMobile ? (
                  <div className={`${styles['button-top']} ${styles['button-action']}`}>
                    <button
                      type="submit"
                      className={`button ${styles.button}`}
                      disabled={
                        isSubmitting ||
                        isUploadingThumbnail ||
                        hasIncompleteAttachmentUpload ||
                        hasIncompleteVideoUpload
                      }
                    >
                      {isSubmitting ? <LoadingIndicator size={20} /> : null}
                      저장
                    </button>
                  </div>
                ) : (
                  <button
                    type="submit"
                    className="button medium submit"
                    disabled={
                      isSubmitting || isUploadingThumbnail || hasIncompleteAttachmentUpload || hasIncompleteVideoUpload
                    }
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
