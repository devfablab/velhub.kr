'use client';

import { type JSX, useEffect, useMemo, useRef, useState } from 'react';
import { useParams, useRouter } from 'next/navigation';
import InfoOutlineRoundedIcon from '@mui/icons-material/InfoOutlineRounded';
import WarningAmberRoundedIcon from '@mui/icons-material/WarningAmberRounded';
import {
  Box,
  FormControl,
  FormControlLabel,
  ListItemText,
  Stack,
  styled,
  TextField,
  Typography,
  useMediaQuery,
  useTheme,
} from '@mui/material';
import type { SelectChangeEvent } from '@mui/material/Select';
import { AdapterDateFns } from '@mui/x-date-pickers/AdapterDateFns';
import { DatePicker } from '@mui/x-date-pickers/DatePicker';
import { LocalizationProvider } from '@mui/x-date-pickers/LocalizationProvider';
import { ko } from 'date-fns/locale';
import { normalizeText } from '@/lib/utils';
import Anchor from '@/components/Anchor';
import { IOSSwitch } from '@/components/customUI/CustomizedSwitches';
import ToastEditor from '@/components/editor/ToastEditor';
import FormErrorDialog from '@/components/FormErrorDialog';
import { LoadingIndicator } from '@/components/LoadingIndicator';
import OptimizedImage from '@/components/OptimizedImage';
import MenuItem from '@/components/SelectMenuItem';
import Select from '@/components/SelectWithCheck';
import Container from '../../../../../../menu';
import styles from '@/app/manage.module.sass';

type InputChangeEvent = Parameters<NonNullable<JSX.IntrinsicElements['input']['onChange']>>[0];
type FormSubmitEvent = Parameters<NonNullable<JSX.IntrinsicElements['form']['onSubmit']>>[0];

export type ContentResponse = {
  board?: {
    id: string;
    board_key: string;
    board_label: string;
    board_type: 'basic' | 'gallery' | 'youtube' | 'feed' | 'page';
    markdown_status: string;
    site_id: string;
    post_type: 'none' | 'prefix' | 'series';
  };
  content?: {
    id: string;
    slug: string;
    subject: string | null;
    summary: string | null;
    is_closed: boolean;
    is_locked: boolean;
    content_html: string | null;
    content_markdown: string | null;
    content_simple?: string | null;
    thumbnail_image: string | null;
    thumbnail_image_url?: string;
    thumbnail_width: number | null;
    thumbnail_height: number | null;
    youtube_url?: string | null;
    youtube_id?: string | null;
    youtube_created_at?: string | null;
    images?: Array<{
      path: string;
      url?: string;
      width: number | null;
      height: number | null;
    }> | null;
    poll?: {
      question: string;
      options: Array<{ id: number; label: string }>;
    } | null;
    hashtags?: string[] | null;
    categories?: string[] | null;
    series_id?: string | null;
    prefix_id?: string | null;
    published_status?: 'draft' | 'published';
    is_comment?: boolean | null;
    is_pin?: boolean | null;
  };
  categories?: Array<{
    id: string;
    category_key: string;
    category_label: string;
  }>;
  series?: {
    id: string;
    series_key: string;
    series_label: string;
    is_subscription?: boolean | null;
  } | null;
  prefixes?: Array<{
    id: string;
    prefix_label: string;
  }>;
  isAuthor: boolean;
  isStaff: boolean;
  canManageContent?: boolean;
  error?: string;
};

export type SeriesListResponse = {
  board?: { is_series_required?: boolean | null };
  series?: Array<{
    id: string;
    series_key: string;
    series_label: string;
    is_completed: boolean;
    is_subscription?: boolean | null;
  }>;
  error?: string;
};

export type PrefixListResponse = {
  prefixes?: Array<{
    id: string;
    prefix_label: string;
  }>;
  error?: string;
};

type UpdateResponse = {
  ok?: boolean;
  slug?: string;
  contentId?: string;
  publishedStatus?: 'draft' | 'published';
  error?: string;
};

type UploadResponse = {
  ok?: boolean;
  path?: string;
  url?: string;
  width?: number | null;
  height?: number | null;
  error?: string;
};

type PostImageRow = {
  path: string;
  url: string;
  width: number | null;
  height: number | null;
};

type EditorBlobImage = {
  id: string;
  file: File;
  previewUrl: string;
};

type PollState = {
  question: string;
  options: string[];
};

const MAX_EDITOR_IMAGE_FILE_SIZE = 1024 * 1024;
const ACCEPTED_IMAGE_TYPES = ['image/png', 'image/jpeg', 'image/webp'];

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

const EMPTY_POLL: PollState = {
  question: '',
  options: ['', '', '', '', ''],
};

function getYoutubeId(value: string) {
  const normalizedValue = normalizeText(value);

  if (!normalizedValue) {
    return '';
  }

  const patterns = [
    /(?:youtube\.com\/watch\?v=)([A-Za-z0-9_-]{11})/,
    /(?:youtu\.be\/)([A-Za-z0-9_-]{11})/,
    /(?:youtube\.com\/shorts\/)([A-Za-z0-9_-]{11})/,
    /(?:youtube\.com\/embed\/)([A-Za-z0-9_-]{11})/,
  ];

  for (const pattern of patterns) {
    const matchedValue = normalizedValue.match(pattern);

    if (matchedValue?.[1]) {
      return matchedValue[1];
    }
  }

  return '';
}

export default function Opt({
  initialContent,
  initialSeries,
  initialPrefix,
  initialError,
}: {
  initialContent: ContentResponse | null;
  initialSeries: SeriesListResponse | null;
  initialPrefix: PrefixListResponse | null;
  initialError: string;
}) {
  const router = useRouter();
  const params = useParams();
  const siteName = normalizeText(params.siteName);
  const boardName = normalizeText(params.boardName).toLowerCase();
  const contentId = normalizeText(params.contentId);

  const theme = useTheme();
  const isNotMobile = useMediaQuery(theme.breakpoints.up('lg'));
  const isMobile = !isNotMobile;

  const thumbnailInputReference = useRef<HTMLInputElement | null>(null);
  const galleryInputReference = useRef<HTMLInputElement | null>(null);
  const editorBlobImagesReference = useRef<EditorBlobImage[]>([]);

  const [boardType] = useState<'basic' | 'gallery' | 'youtube' | 'feed'>(
    initialContent?.board?.board_type === 'page' ? 'basic' : (initialContent?.board?.board_type ?? 'basic'),
  );
  const [postType] = useState<'none' | 'prefix' | 'series'>(initialContent?.board?.post_type ?? 'none');
  const [markdownStatus] = useState<string | null>(initialContent?.board?.markdown_status ?? 'markdown_default');
  const initialSeriesList = [...(initialSeries?.series ?? [])];
  if (initialContent?.series && !initialSeriesList.some((seriesItem) => seriesItem.id === initialContent.series?.id)) {
    initialSeriesList.push({ ...initialContent.series, is_completed: false });
  }
  const initialPrefixList = [...(initialPrefix?.prefixes ?? [])];
  const currentPrefix = initialContent?.prefixes?.find(
    (prefixItem) => prefixItem.id === initialContent?.content?.prefix_id,
  );
  if (currentPrefix && !initialPrefixList.some((prefixItem) => prefixItem.id === currentPrefix.id)) {
    initialPrefixList.push(currentPrefix);
  }
  const [seriesList, setSeriesList] = useState<
    Array<{
      id: string;
      series_key: string;
      series_label: string;
      is_completed: boolean;
      is_subscription?: boolean | null;
    }>
  >(initialSeriesList);
  const [prefixList] = useState<Array<{ id: string; prefix_label: string }>>(initialPrefixList);
  const [selectedSeriesKey, setSelectedSeriesKey] = useState(initialContent?.series?.series_key ?? '');
  const isSeriesRequired = initialSeries?.board?.is_series_required === true;
  const initialSeriesKey = initialContent?.series?.series_key ?? '';
  const initialSeriesIsSubscription = initialContent?.series?.is_subscription === true;
  const [selectedPrefixId, setSelectedPrefixId] = useState(initialContent?.content?.prefix_id ?? '');
  const [isClosed, setIsClosed] = useState(initialContent?.content?.is_closed || false);
  const [isLocked, setIsLocked] = useState(initialContent?.content?.is_locked || false);
  const [isAuthor, setIsAuthor] = useState(initialContent?.isAuthor || false);
  const [isStaff, setIsStaff] = useState(initialContent?.isStaff || initialContent?.canManageContent || false);
  const [subject, setSubject] = useState(initialContent?.content?.subject ?? '');
  const [summary, setSummary] = useState(initialContent?.content?.summary ?? '');
  const [contentHtml, setContentHtml] = useState(initialContent?.content?.content_html ?? '');
  const [contentMarkdown, setContentMarkdown] = useState(initialContent?.content?.content_markdown ?? '');
  const [contentSimple, setContentSimple] = useState(initialContent?.content?.content_simple ?? '');
  const [youtubeUrl, setYoutubeUrl] = useState(initialContent?.content?.youtube_url ?? '');
  const [youtubeCreatedAt, setYoutubeCreatedAt] = useState<Date | null>(
    initialContent?.content?.youtube_created_at ? new Date(initialContent.content.youtube_created_at) : null,
  );
  const [thumbnailImage, setThumbnailImage] = useState(initialContent?.content?.thumbnail_image ?? '');
  const [thumbnailImageUrl, setThumbnailImageUrl] = useState(initialContent?.content?.thumbnail_image_url ?? '');
  const [thumbnailWidth, setThumbnailWidth] = useState<number | null>(initialContent?.content?.thumbnail_width ?? null);
  const [thumbnailHeight, setThumbnailHeight] = useState<number | null>(
    initialContent?.content?.thumbnail_height ?? null,
  );
  const [images, setImages] = useState<PostImageRow[]>(
    (initialContent?.content?.images ?? []).map((image) => ({ ...image, url: image.url ?? '' })),
  );
  const [editorBlobImages, setEditorBlobImages] = useState<EditorBlobImage[]>([]);
  const [isPollEnabled, setIsPollEnabled] = useState(Boolean(initialContent?.content?.poll));
  const [isPollLocked, setIsPollLocked] = useState(false);
  const [poll, setPoll] = useState<PollState>(
    initialContent?.content?.poll
      ? {
          question: initialContent.content.poll.question,
          options: initialContent.content.poll.options.map((option) => option.label),
        }
      : EMPTY_POLL,
  );
  const [isComment, setIsComment] = useState(initialContent?.content?.is_comment ?? true);
  const [isPin, setIsPin] = useState(initialContent?.content?.is_pin ?? false);
  const [publishedStatus, setPublishedStatus] = useState<'draft' | 'published'>(
    initialContent?.content?.published_status ?? 'draft',
  );
  const [isSubmittingDraft, setIsSubmittingDraft] = useState(false);
  const [isSubmittingSave, setIsSubmittingSave] = useState(false);
  const [isUploadingThumbnail, setIsUploadingThumbnail] = useState(false);
  const [isUploadingImages, setIsUploadingImages] = useState(false);
  const [errorMessage, setErrorMessage] = useState(initialError || '');
  const [formErrorDialog, setFormErrorDialog] = useState<{ title: string | null; messages: string[] } | null>(
    initialError ? { title: null, messages: [initialError] } : null,
  );

  const isBasicBoard = boardType === 'basic';
  const isGalleryBoard = boardType === 'gallery';
  const isYoutubeBoard = boardType === 'youtube';
  const isFeedBoard = boardType === 'feed';
  const youtubeId = useMemo(() => getYoutubeId(youtubeUrl), [youtubeUrl]);
  const hasChanges = useMemo(() => {
    const initial = initialContent?.content;

    if (!initial) {
      return false;
    }

    const initialYoutubeDate = initial.youtube_created_at
      ? new Date(initial.youtube_created_at).toISOString().slice(0, 10)
      : '';
    const currentYoutubeDate = youtubeCreatedAt ? youtubeCreatedAt.toISOString().slice(0, 10) : '';

    return (
      subject !== initial.subject ||
      summary !== (initial.summary ?? '') ||
      contentHtml !== (initial.content_html ?? '') ||
      contentMarkdown !== (initial.content_markdown ?? '') ||
      contentSimple !== (initial.content_simple ?? '') ||
      youtubeUrl !== (initial.youtube_url ?? '') ||
      currentYoutubeDate !== initialYoutubeDate ||
      thumbnailImage !== (initial.thumbnail_image ?? '') ||
      selectedSeriesKey !== initialSeriesKey ||
      selectedPrefixId !== (initial.prefix_id ?? '') ||
      isComment !== (initial.is_comment ?? true) ||
      isPin !== (initial.is_pin ?? false) ||
      JSON.stringify(images.map((image) => image.path)) !==
        JSON.stringify((initial.images ?? []).map((image) => image.path))
    );
  }, [
    contentHtml,
    contentMarkdown,
    contentSimple,
    images,
    initialContent,
    initialSeriesKey,
    isComment,
    isPin,
    selectedPrefixId,
    selectedSeriesKey,
    subject,
    summary,
    thumbnailImage,
    youtubeCreatedAt,
    youtubeUrl,
  ]);

  function hasEditorContent(value: string) {
    return (
      value
        .replace(/<[^>]*>/g, '')
        .replace(/&nbsp;/g, ' ')
        .trim().length > 0 || /<img\b/i.test(value)
    );
  }

  useEffect(() => {
    editorBlobImagesReference.current = editorBlobImages;
  }, [editorBlobImages]);

  useEffect(() => {
    return () => {
      editorBlobImagesReference.current.forEach((image) => URL.revokeObjectURL(image.previewUrl));
      editorBlobImagesReference.current = [];
    };
  }, []);

  function handleSubjectChange(event: InputChangeEvent) {
    setSubject(event.currentTarget.value);
  }

  function handleSummaryChange(event: InputChangeEvent) {
    setSummary(event.currentTarget.value);
  }

  function handleContentSimpleChange(event: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) {
    setContentSimple(event.currentTarget.value);
  }

  function handleYoutubeUrlChange(event: InputChangeEvent) {
    setYoutubeUrl(event.currentTarget.value);
  }

  function handleSeriesChange(event: SelectChangeEvent<string>) {
    setSelectedSeriesKey(event.target.value);
  }

  function handlePrefixChange(event: SelectChangeEvent<string>) {
    setSelectedPrefixId(event.target.value);
  }

  function handlePollQuestionChange(event: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) {
    setPoll((previousPoll) => ({ ...previousPoll, question: event.currentTarget.value }));
  }

  function handlePollOptionChange(index: number, event: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) {
    const nextValue = event.currentTarget.value;
    setPoll((previousPoll) => ({
      ...previousPoll,
      options: previousPoll.options.map((option, optionIndex) => (optionIndex === index ? nextValue : option)),
    }));
  }

  function handleEnablePoll() {
    if (isPollLocked) return;
    setIsPollEnabled(true);
    setPoll(EMPTY_POLL);
  }

  function handleDisablePoll() {
    if (isPollLocked) return;
    setIsPollEnabled(false);
    setPoll(EMPTY_POLL);
  }

  async function uploadPostImage(file: File, folder: 'thumbnail' | 'images' | 'editor') {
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

  async function deletePostImage(path: string) {
    const response = await fetch('/api/attachment/delete/post', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      credentials: 'include',
      body: JSON.stringify({
        siteName,
        path,
      }),
    });

    const result = (await response.json()) as { ok?: boolean; error?: string };

    if (!response.ok) {
      throw new Error(result.error ?? '이미지 삭제에 실패했습니다.');
    }
  }

  function handleClickThumbnailUpload() {
    if (isUploadingThumbnail) {
      return;
    }

    thumbnailInputReference.current?.click();
  }

  async function handleThumbnailFileChange(event: InputChangeEvent) {
    const inputElement = event.currentTarget;
    const selectedFile = inputElement.files?.[0];

    if (!selectedFile || isUploadingThumbnail) {
      inputElement.value = '';
      return;
    }

    try {
      setErrorMessage('');
      setIsUploadingThumbnail(true);

      const uploadedImage = await uploadPostImage(selectedFile, 'thumbnail');

      if (thumbnailImage) {
        await deletePostImage(thumbnailImage);
      }

      setThumbnailImage(uploadedImage.path);
      setThumbnailImageUrl(uploadedImage.url);
      setThumbnailWidth(uploadedImage.width);
      setThumbnailHeight(uploadedImage.height);
    } catch (unknownError) {
      if (unknownError instanceof Error) {
        setErrorMessage(unknownError.message || '이미지 업로드에 실패했습니다.');
      } else {
        setErrorMessage('이미지 업로드에 실패했습니다.');
      }
    } finally {
      setIsUploadingThumbnail(false);
      inputElement.value = '';
    }
  }

  function handleClickGalleryUpload() {
    if (isUploadingImages) {
      return;
    }

    galleryInputReference.current?.click();
  }

  async function handleGalleryFileChange(event: InputChangeEvent) {
    const inputElement = event.currentTarget;
    const selectedFiles = Array.from(inputElement.files ?? []);

    if (selectedFiles.length === 0 || isUploadingImages) {
      inputElement.value = '';
      return;
    }

    const remainCount = 6 - images.length;

    if (remainCount <= 0) {
      setErrorMessage('이미지는 최대 6개까지 등록할 수 있습니다.');
      inputElement.value = '';
      return;
    }

    try {
      setErrorMessage('');
      setIsUploadingImages(true);

      const nextFiles = selectedFiles.slice(0, remainCount);
      const uploadedImages: PostImageRow[] = [];

      for (const file of nextFiles) {
        const uploadedImage = await uploadPostImage(file, 'images');

        uploadedImages.unshift({
          path: uploadedImage.path,
          url: uploadedImage.url,
          width: uploadedImage.width,
          height: uploadedImage.height,
        });
      }

      setImages((previousImages) => [...uploadedImages, ...previousImages]);
    } catch (unknownError) {
      if (unknownError instanceof Error) {
        setErrorMessage(unknownError.message || '이미지 업로드에 실패했습니다.');
      } else {
        setErrorMessage('이미지 업로드에 실패했습니다.');
      }
    } finally {
      setIsUploadingImages(false);
      inputElement.value = '';
    }
  }

  async function handleDeleteGalleryImage(path: string) {
    try {
      setErrorMessage('');
      await deletePostImage(path);
      setImages((previousImages) => previousImages.filter((image) => image.path !== path));
    } catch (unknownError) {
      if (unknownError instanceof Error) {
        setErrorMessage(unknownError.message || '이미지 삭제에 실패했습니다.');
      } else {
        setErrorMessage('이미지 삭제에 실패했습니다.');
      }
    }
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
      };
    }

    let nextContentHtml = contentHtml;
    let nextContentMarkdown = contentMarkdown;
    const usedPreviewUrls = new Set<string>();

    for (const image of currentEditorBlobImages) {
      const isUsedInHtml = nextContentHtml.includes(image.previewUrl);
      const isUsedInMarkdown = nextContentMarkdown.includes(image.previewUrl);

      if (!isUsedInHtml && !isUsedInMarkdown) {
        URL.revokeObjectURL(image.previewUrl);
        continue;
      }

      const webpFile = await convertImageToWebpFile(image.file, '이미지는 1MB 이하로 등록해주세요.');
      const uploadedImage = await uploadPostImage(webpFile, 'editor');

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
    };
  }

  async function handleSubmit(action: 'draft' | 'publish' | 'update', event: FormSubmitEvent) {
    event.preventDefault();

    if (isSubmittingDraft || isSubmittingSave || isUploadingThumbnail || isUploadingImages) {
      return;
    }

    if (isSeriesRequired && postType === 'series' && !isYoutubeBoard && seriesList.length > 0 && !selectedSeriesKey) {
      setFormErrorDialog({ title: '글 수정', messages: ['연재를 선택해주세요.'] });
      return;
    }

    if (action !== 'draft' && isGalleryBoard && images.length < 2) {
      setFormErrorDialog({ title: '글 수정', messages: ['갤러리 이미지를 두 개 이상 등록해주세요.'] });
      return;
    }

    if (action !== 'draft') {
      const messages = [
        ...(!isFeedBoard && !subject.trim() ? ['제목을 입력해주세요.'] : []),
        ...(isBasicBoard || isGalleryBoard ? (!hasEditorContent(contentHtml) ? ['내용을 입력해주세요.'] : []) : []),
        ...(isFeedBoard && !contentSimple.trim() ? ['내용을 입력해주세요.'] : []),
        ...(isFeedBoard && images.length < 1 ? ['피드 이미지를 한 개 이상 등록해주세요.'] : []),
        ...(isYoutubeBoard && !summary.trim() ? ['간단 설명을 입력해주세요.'] : []),
        ...(isYoutubeBoard && !youtubeId ? ['유효한 유튜브 영상 주소를 입력해주세요.'] : []),
        ...(isYoutubeBoard && !youtubeCreatedAt ? ['유튜브 업로드 날짜를 선택해주세요.'] : []),
      ];
      if (messages.length > 0) {
        setFormErrorDialog({ title: '글 수정', messages });
        return;
      }
    }

    try {
      setErrorMessage('');

      if (action === 'draft') {
        setIsSubmittingDraft(true);
      } else {
        setIsSubmittingSave(true);
      }

      const uploadedEditorContent = await uploadEditorImagesIfNeeded();

      const response = await fetch(`/api/boards/${boardName}/${contentId}/edit`, {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
        },
        credentials: 'include',
        body: JSON.stringify({
          siteName,
          action,
          subject: isFeedBoard ? null : subject,
          summary: isBasicBoard || isFeedBoard ? null : summary,
          contentHtml: isBasicBoard || isGalleryBoard ? uploadedEditorContent.contentHtml : null,
          contentMarkdown: isBasicBoard || isGalleryBoard ? uploadedEditorContent.contentMarkdown : null,
          contentSimple: isFeedBoard ? contentSimple : null,
          thumbnailImage: thumbnailImage || null,
          thumbnailWidth,
          thumbnailHeight,
          youtubeUrl: isYoutubeBoard ? youtubeUrl : null,
          youtubeCreatedAt: isYoutubeBoard && youtubeCreatedAt ? youtubeCreatedAt.toISOString().slice(0, 10) : null,
          images: isGalleryBoard || isFeedBoard ? images : [],
          poll: isBasicBoard && isPollEnabled ? poll : null,
          seriesKey: selectedSeriesKey || null,
          prefixId: selectedPrefixId || null,
          isComment,
          isPin,
        }),
      });

      const result = (await response.json()) as UpdateResponse;

      if (!response.ok) {
        throw new Error(result.error ?? '글 수정에 실패했습니다.');
      }

      if (action === 'draft') {
        if (!result.slug) {
          throw new Error('글 수정에 실패했습니다.');
        }

        router.replace(`/${siteName}/manage/contents/posts/c/${boardName}/${result.slug}/edit`);
        return;
      }

      if (!result.contentId) {
        throw new Error('글 수정에 실패했습니다.');
      }

      if (!result.slug) {
        throw new Error('글 수정에 실패했습니다.');
      }

      router.replace(`/${siteName}/manage/contents/posts/c/${boardName}/${result.slug}`);
    } catch (unknownError) {
      const message =
        unknownError instanceof Error ? unknownError.message || '글 수정에 실패했습니다.' : '글 수정에 실패했습니다.';
      setFormErrorDialog({ title: unknownError instanceof TypeError ? null : '글 수정', messages: [message] });
      if (unknownError instanceof Error) {
        setErrorMessage(unknownError.message || '글 수정에 실패했습니다.');
      } else {
        setErrorMessage('글 수정에 실패했습니다.');
      }
      setIsSubmittingDraft(false);
      setIsSubmittingSave(false);
    }
  }

  const canEdit = (isAuthor && !isClosed) || (isStaff && !isLocked);

  if (!canEdit) {
    return (
      <Container
        pageTitle="콘텐츠 관리"
        pageBack={`/${siteName}/manage/contents/posts/c/${boardName}/${contentId}`}
        menu="contents"
      >
        <div className="container">
          <div className={`content ${styles.content} ${styles['content-manage']} ${styles.Content}`}>
            <div className={`paper paper-error ${styles.paper}`}>수정하실 수 없습니다.</div>
            <Stack direction="row" justifyContent="space-between" gap={1} sx={{ p: 2 }}>
              <Anchor href={`/${siteName}/manage/contents/posts/c/${boardName}`} className="button medium cancel">
                목록
              </Anchor>
            </Stack>
          </div>
        </div>
      </Container>
    );
  }

  return (
    <LocalizationProvider dateAdapter={AdapterDateFns} adapterLocale={ko}>
      <Container
        pageTitle="콘텐츠 관리"
        pageBack={`/${siteName}/manage/contents/posts/c/${boardName}/${contentId}`}
        menu="contents"
      >
        <div className={`container ${styles.container}`}>
          <div className={`content ${styles.content} ${styles['content-manage']} ${styles.Content}`}>
            <div className={`paper ${styles.paper}`}>
              <Stack
                component="form"
                gap={2.5}
                onSubmit={(event) => void handleSubmit(publishedStatus === 'draft' ? 'publish' : 'update', event)}
              >
                {!isFeedBoard ? (
                  <Stack gap={1}>
                    <Typography variant="subtitle2">제목 *</Typography>
                    <TextField
                      value={subject}
                      onChange={handleSubjectChange}
                      required
                      error={Boolean(formErrorDialog?.messages.includes('제목을 입력해주세요.'))}
                      helperText={
                        formErrorDialog?.messages.includes('제목을 입력해주세요.') ? '제목을 입력해주세요.' : undefined
                      }
                      fullWidth
                      size="small"
                      slotProps={{ htmlInput: { 'aria-label': '제목' } }}
                    />
                  </Stack>
                ) : null}

                {isGalleryBoard ? (
                  <Stack gap={1}>
                    <Typography variant="subtitle2">부제목</Typography>
                    <TextField
                      value={summary}
                      onChange={handleSummaryChange}
                      fullWidth
                      size="small"
                      slotProps={{ htmlInput: { 'aria-label': '부제목' } }}
                    />
                  </Stack>
                ) : null}

                {isYoutubeBoard ? (
                  <>
                    <Stack gap={1}>
                      <Typography variant="subtitle2">간단 설명 *</Typography>
                      <TextField
                        value={summary}
                        onChange={handleSummaryChange}
                        required
                        error={Boolean(formErrorDialog?.messages.includes('간단 설명을 입력해주세요.'))}
                        helperText={
                          formErrorDialog?.messages.includes('간단 설명을 입력해주세요.')
                            ? '간단 설명을 입력해주세요.'
                            : undefined
                        }
                        fullWidth
                        multiline
                        rows={5}
                        size="small"
                        slotProps={{ htmlInput: { 'aria-label': '간단 설명' } }}
                      />
                    </Stack>
                    <Stack gap={1}>
                      <Typography variant="subtitle2">유튜브 영상 주소 *</Typography>
                      <TextField
                        value={youtubeUrl}
                        onChange={handleYoutubeUrlChange}
                        required
                        error={Boolean(formErrorDialog?.messages.includes('유효한 유튜브 영상 주소를 입력해주세요.'))}
                        helperText={
                          formErrorDialog?.messages.includes('유효한 유튜브 영상 주소를 입력해주세요.')
                            ? '유효한 유튜브 영상 주소를 입력해주세요.'
                            : undefined
                        }
                        fullWidth
                        size="small"
                        slotProps={{ htmlInput: { 'aria-label': '유튜브 영상 주소' } }}
                      />
                      <input type="hidden" value={youtubeId} />
                    </Stack>
                    <Stack gap={1}>
                      <Typography variant="subtitle2">유튜브 업로드 날짜 *</Typography>
                      <DatePicker
                        value={youtubeCreatedAt}
                        onChange={(value) => setYoutubeCreatedAt(value)}
                        slotProps={{
                          textField: {
                            fullWidth: true,
                            size: 'small',
                            required: true,
                            error: Boolean(formErrorDialog?.messages.includes('유튜브 업로드 날짜를 선택해주세요.')),
                            helperText: formErrorDialog?.messages.includes('유튜브 업로드 날짜를 선택해주세요.')
                              ? '유튜브 업로드 날짜를 선택해주세요.'
                              : undefined,
                          },
                        }}
                      />
                    </Stack>
                  </>
                ) : null}

                {postType === 'prefix' ? (
                  <FormControl fullWidth size="small">
                    <Typography variant="subtitle2" id="community-post-prefix-select-label" sx={{ mb: 1 }}>
                      말머리
                    </Typography>
                    <Select
                      labelId="community-post-prefix-select-label"
                      displayEmpty
                      value={selectedPrefixId}
                      onChange={handlePrefixChange}
                    >
                      <MenuItem value="">
                        <ListItemText primary="선택 안함" />
                      </MenuItem>
                      {prefixList.map((prefix) => (
                        <MenuItem key={prefix.id} value={prefix.id}>
                          <ListItemText primary={prefix.prefix_label} />
                        </MenuItem>
                      ))}
                    </Select>
                  </FormControl>
                ) : null}

                {postType === 'series' ? (
                  <>
                    <FormControl fullWidth size="small">
                      <Typography variant="subtitle2" id="community-post-series-select-label" sx={{ mb: 1 }}>
                        연재
                      </Typography>
                      <Select
                        labelId="community-post-series-select-label"
                        displayEmpty
                        value={selectedSeriesKey}
                        onChange={handleSeriesChange}
                      >
                        {!initialSeriesKey ? (
                          <MenuItem value="">
                            <ListItemText primary="선택 안함" />
                          </MenuItem>
                        ) : null}
                        {seriesList
                          .filter(
                            (series) =>
                              (!initialSeriesKey || Boolean(series.is_subscription) === initialSeriesIsSubscription) &&
                              (!series.is_completed || series.series_key === selectedSeriesKey),
                          )
                          .map((series) => (
                            <MenuItem key={series.id} value={series.series_key}>
                              <ListItemText primary={series.series_label} />
                            </MenuItem>
                          ))}
                      </Select>
                    </FormControl>
                    <p className="alert warning">
                      <WarningAmberRoundedIcon />
                      <span>연재가 연결된 글은 같은 구독 연결 상태의 연재로만 변경할 수 있습니다.</span>
                    </p>
                  </>
                ) : null}

                {!isFeedBoard ? (
                  <Stack direction="column" gap={1.5}>
                    <Stack direction="row" gap={2} justifyContent="space-between" alignItems="center">
                      <Typography variant="subtitle2">
                        {isBasicBoard ? '썸네일 이미지' : '오픈 그래프 이미지'}
                      </Typography>

                      <VisuallyHiddenInput
                        ref={thumbnailInputReference}
                        type="file"
                        accept="image/png,image/jpeg,image/webp"
                        onChange={handleThumbnailFileChange}
                      />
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
                    {isGalleryBoard ? (
                      <p className="alert info">
                        <InfoOutlineRoundedIcon />
                        <span>검색엔진이나 소셜 미디어에 링크를 올릴 때 미리보기 이미지로 사용됩니다.</span>
                      </p>
                    ) : null}
                    <Stack direction="column" gap={2}>
                      {thumbnailImageUrl ? (
                        <Box
                          component="img"
                          src={thumbnailImageUrl}
                          alt="썸네일 이미지"
                          sx={{ maxWidth: '100%', height: 'auto', display: 'block', mb: 1.5 }}
                        />
                      ) : null}
                    </Stack>
                  </Stack>
                ) : null}

                {isGalleryBoard || isFeedBoard ? (
                  <Stack gap={2}>
                    <Stack gap={2} direction="row" alignItems="center">
                      <Typography variant="subtitle2">갤러리 이미지</Typography>
                      <button
                        type="button"
                        className="button small action"
                        onClick={handleClickGalleryUpload}
                        disabled={isUploadingImages}
                      >
                        {isUploadingImages ? <LoadingIndicator size={20} /> : null}
                        갤러리 이미지 업로드
                      </button>
                    </Stack>
                    <Stack gap={1}>
                      <p className="alert info">
                        <InfoOutlineRoundedIcon />
                        <span>이미지는 최대 6개까지 등록할 수 있습니다.</span>
                      </p>
                      <p className="alert info">
                        <InfoOutlineRoundedIcon />
                        <span>{isGalleryBoard ? '2개 이상' : '1개 이상'} 등록해야 하며, 순서 변경은 불가능합니다.</span>
                      </p>
                      {formErrorDialog?.messages.some((message) => message.includes('이미지')) ? (
                        <p className="alert error" role="alert">
                          {formErrorDialog.messages.find((message) => message.includes('이미지'))}
                        </p>
                      ) : null}
                      <p className="alert info">
                        <InfoOutlineRoundedIcon />
                        <span>이미지는 업로드한 순서대로 정렬되고, 마지막에 등록한 이미지가 가장 앞에 표시됩니다.</span>
                      </p>
                    </Stack>

                    <VisuallyHiddenInput
                      ref={galleryInputReference}
                      type="file"
                      accept="image/png,image/jpeg,image/webp"
                      multiple
                      onChange={handleGalleryFileChange}
                    />

                    {images.length > 0 ? (
                      <Stack gap={1.5} sx={{ mt: 1.5 }}>
                        {images.map((image, index) => (
                          <Stack key={image.path} gap={1}>
                            <Typography variant="body2">{`이미지 ${index + 1}`}</Typography>
                            <OptimizedImage
                              src={image.url}
                              width={image.width}
                              height={image.height}
                              sizes="480px"
                              alt={`업로드 이미지 ${index + 1}`}
                              style={{ width: '100%', maxWidth: 480, height: 'auto', display: 'block' }}
                            />
                            <Stack direction="row">
                              <button
                                type="button"
                                className="button small danger"
                                onClick={() => void handleDeleteGalleryImage(image.path)}
                              >
                                삭제
                              </button>
                            </Stack>
                          </Stack>
                        ))}
                      </Stack>
                    ) : null}
                  </Stack>
                ) : null}

                {isFeedBoard ? (
                  <Stack gap={1}>
                    <Typography variant="subtitle2">내용 *</Typography>
                    <TextField
                      value={contentSimple}
                      onChange={handleContentSimpleChange}
                      required
                      error={Boolean(formErrorDialog?.messages.includes('내용을 입력해주세요.'))}
                      helperText={
                        formErrorDialog?.messages.includes('내용을 입력해주세요.') ? '내용을 입력해주세요.' : undefined
                      }
                      fullWidth
                      multiline
                      minRows={6}
                      size="small"
                      slotProps={{ htmlInput: { 'aria-label': '내용' } }}
                    />
                  </Stack>
                ) : null}

                {isBasicBoard || isGalleryBoard ? (
                  <Box>
                    <Typography variant="subtitle2" sx={{ mb: 1 }}>
                      내용 *
                    </Typography>
                    <ToastEditor
                      mapEnabled
                      initialValue={contentHtml}
                      initialMarkdown={contentMarkdown}
                      initialEditType="wysiwyg"
                      themeMode={theme.palette.mode === 'dark' ? 'dark' : 'light'}
                      fontFamilyEnabled
                      markdownStatus={markdownStatus}
                      hideModeSwitch
                      onHtmlChange={setContentHtml}
                      onMarkdownChange={setContentMarkdown}
                      onUploadImage={handleUploadEditorImage}
                    />
                    {formErrorDialog?.messages.includes('내용을 입력해주세요.') ? (
                      <p className="alert error" role="alert">
                        내용을 입력해주세요.
                      </p>
                    ) : null}
                  </Box>
                ) : null}

                <FormControlLabel
                  control={
                    <IOSSwitch
                      sx={{ m: 1 }}
                      checked={isComment}
                      onChange={(event) => setIsComment(event.target.checked)}
                    />
                  }
                  label={isComment ? '댓글 허용' : '댓글 차단'}
                />

                <FormControlLabel
                  control={
                    <IOSSwitch sx={{ m: 1 }} checked={isPin} onChange={(event) => setIsPin(event.target.checked)} />
                  }
                  label={isPin ? '상단고정글 등록' : '상단고정글 미등록'}
                />

                <Stack direction="row" gap={1.5}>
                  {isMobile ? (
                    <div className={`${styles['button-top']} ${styles['button-back']}`}>
                      <Anchor
                        href={`/${siteName}/manage/contents/posts/c/${boardName}`}
                        className={`button ${styles.button}`}
                      >
                        목록으로
                      </Anchor>
                    </div>
                  ) : (
                    <Anchor href={`/${siteName}/manage/contents/posts/c/${boardName}`} className="button medium cancel">
                      목록으로
                    </Anchor>
                  )}
                  {isMobile ? (
                    <div className={`${styles['button-top']} ${styles['button-action']}`}>
                      {publishedStatus === 'draft' ? (
                        <button
                          type="button"
                          className={`button ${styles.button}`}
                          disabled={isSubmittingDraft || isSubmittingSave || !hasChanges}
                          onClick={(event) => void handleSubmit('draft', event as unknown as FormSubmitEvent)}
                        >
                          {isSubmittingDraft ? <LoadingIndicator size={20} /> : null}
                          임시 저장
                        </button>
                      ) : null}
                      <button
                        type="submit"
                        className={`button ${styles.button}`}
                        disabled={isSubmittingDraft || isSubmittingSave || !hasChanges}
                      >
                        {isSubmittingSave ? <LoadingIndicator size={20} /> : null}
                        {publishedStatus === 'draft' ? '저장' : '수정'}
                      </button>
                    </div>
                  ) : (
                    <>
                      {publishedStatus === 'draft' ? (
                        <button
                          type="button"
                          className="button medium action"
                          disabled={isSubmittingDraft || isSubmittingSave || !hasChanges}
                          onClick={(event) => void handleSubmit('draft', event as unknown as FormSubmitEvent)}
                        >
                          {isSubmittingDraft ? <LoadingIndicator size={20} /> : null}
                          임시 저장
                        </button>
                      ) : null}
                      <button
                        type="submit"
                        className="button medium submit"
                        disabled={isSubmittingDraft || isSubmittingSave || !hasChanges}
                      >
                        {isSubmittingSave ? <LoadingIndicator size={20} /> : null}
                        {publishedStatus === 'draft' ? '저장' : '수정'}
                      </button>
                    </>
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
    </LocalizationProvider>
  );
}
