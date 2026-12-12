'use client';

import { type ChangeEvent, type JSX, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useParams, useRouter } from 'next/navigation';
import CloseRoundedIcon from '@mui/icons-material/CloseRounded';
import CollectionsOutlinedIcon from '@mui/icons-material/CollectionsOutlined';
import CollectionsRoundedIcon from '@mui/icons-material/CollectionsRounded';
import CropOriginalOutlinedIcon from '@mui/icons-material/CropOriginalOutlined';
import CropOriginalRoundedIcon from '@mui/icons-material/CropOriginalRounded';
import DynamicFeedOutlinedIcon from '@mui/icons-material/DynamicFeedOutlined';
import ErrorOutlineRoundedIcon from '@mui/icons-material/ErrorOutlineRounded';
import FormatListNumberedOutlinedIcon from '@mui/icons-material/FormatListNumberedOutlined';
import HowToVoteOutlinedIcon from '@mui/icons-material/HowToVoteOutlined';
import HowToVoteRoundedIcon from '@mui/icons-material/HowToVoteRounded';
import InsertPhotoOutlinedIcon from '@mui/icons-material/InsertPhotoOutlined';
import Inventory2OutlinedIcon from '@mui/icons-material/Inventory2Outlined';
import Inventory2RoundedIcon from '@mui/icons-material/Inventory2Rounded';
import ListAltOutlinedIcon from '@mui/icons-material/ListAltOutlined';
import OndemandVideoOutlinedIcon from '@mui/icons-material/OndemandVideoOutlined';
import {
  Checkbox,
  Dialog,
  DialogActions,
  DialogContent,
  DialogContentText,
  DialogTitle,
  Divider,
  Drawer,
  FormControl,
  FormControlLabel,
  FormGroup,
  FormLabel,
  Radio,
  RadioGroup,
  SelectChangeEvent,
  useMediaQuery,
  useTheme,
  Tooltip,
} from '@mui/material';
import { AdapterDateFns } from '@mui/x-date-pickers/AdapterDateFns';
import { DatePicker } from '@mui/x-date-pickers/DatePicker';
import { DateTimePicker } from '@mui/x-date-pickers/DateTimePicker';
import { LocalizationProvider } from '@mui/x-date-pickers/LocalizationProvider';
import { TimePicker } from '@mui/x-date-pickers/TimePicker';
import { ko } from 'date-fns/locale';
import { normalizeEditorHtml } from '@/lib/editor/normalizeEditorContent';
import type { SiteGuidelineDialogData } from '@/lib/site/siteGuidelines.server';
import { normalizeText } from '@/lib/utils';
import SiteGuidelineActions from '@/components/buttons/SiteGuidelineActions';
import { IOSSwitch } from '@/components/customUI/CustomizedSwitches';
import NumberField from '@/components/customUI/NumberField';
import ToastEditor from '@/components/editor/ToastEditor';
import FormErrorDialog from '@/components/FormErrorDialog';
import { LoadingIndicator } from '@/components/LoadingIndicator';
import OptimizedImage from '@/components/OptimizedImage';
import PopupMessage from '@/components/PopupMessage';
import PostAttachmentUploader, { type PostAttachmentValue } from '@/components/PostAttachmentUploader';
import MenuItem from '@/components/SelectMenuItem';
import Select from '@/components/SelectWithCheck';
import SiteInfo from '@/components/service/community/SiteInfo';
import TableList from '@/components/service/community/TableList';
import YoutubePreview, { type ValidationResult, validateYoutubeVideo } from '@/components/service/YoutubePreview';
import { ServiceErrorIcon } from '@/components/Svgs';
import Container from '../../../menu';
import styles from '@/app/board.module.sass';

type Props = {
  isCommunity: boolean;
  initialContent: ContentResponse | null;
  initialBoardInfo: BoardInfoResponse | null;
  initialPrefixes: PrefixListResponse | null;
  initialSeries: SeriesListResponse | null;
  initialError: string;
  initialBoardError: string;
  guidelineDialogData: SiteGuidelineDialogData | null;
};

type BoardItem = {
  id: string;
  board_key: string;
  board_label: string;
  board_type: 'basic' | 'gallery' | 'youtube' | 'feed' | 'page';
  post_type?: 'none' | 'prefix' | 'series' | 'both' | null;
  is_active: boolean;
};

export type BoardInfoResponse = {
  board?: {
    board_type: 'basic' | 'gallery' | 'youtube' | 'feed';
    post_type: 'none' | 'prefix' | 'series' | 'both';
    markdown_status: string | null;
  };
  actions?: {
    canPinPost?: boolean;
    canRecommendPost?: boolean;
  };
  error?: string;
};

export type ContentResponse = {
  board?: BoardItem;
  content?: {
    id: string;
    slug: string;
    subject: string | null;
    summary: string | null;
    content_html: string | null;
    content_markdown: string | null;
    content_simple: string | null;
    paid_preview_html: string | null;
    paid_preview_markdown: string | null;
    thumbnail_image: string | null;
    thumbnail_image_url: string;
    thumbnail_width: number | null;
    thumbnail_height: number | null;
    youtube_url: string | null;
    youtube_created_at: string | null;
    images: PostImageRow[];
    poll: PollPayload | null;
    series_id: string | null;
    prefix_id: string | null;
    published_status: 'draft' | 'published';
    is_comment: boolean;
    is_subscription_comment_public?: boolean;
    is_pin: boolean;
    is_recommended: boolean;
    is_closed: boolean;
    is_locked: boolean;
    draw_type: 'first_come' | 'random' | null;
    draw_limit: number | null;
    draw_ends_at: string | null;
    attachments?: Array<{
      file_name: string;
      file_size: number;
      storage_path: string;
      url: string;
    }>;
  };
  prefixes?: PrefixRow[];
  series?: SeriesRow | null;
  isAuthor: boolean;
  isStaff: boolean;
  wordingViolationFields?: string[];
  error?: string;
};

type PrefixRow = {
  id: string;
  prefix_key?: number;
  prefix_label: string;
  board_id?: string;
  site_id?: string;
  created_at?: string;
};

export type PrefixListResponse = {
  prefixes?: PrefixRow[];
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
  is_subscription: boolean | null;
  user_id: string | null;
};

export type SeriesListResponse = {
  board?: { is_series_required?: boolean | null };
  series?: SeriesRow[];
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

type UpdateResponse = {
  ok?: boolean;
  slug?: string;
  contentId?: string;
  publishedStatus?: 'draft' | 'published';
  error?: string;
  code?: string;
  fields?: string[];
};

type PostImageRow = {
  path: string;
  url: string;
  width: number | null;
  height: number | null;
};

type GalleryBlobImage = {
  id: string;
  file: File;
  previewUrl: string;
};

type EditorBlobImage = {
  id: string;
  file: File;
  previewUrl: string;
};

type PollEndType = '' | 'absolute' | 'relative';
type PollAnonymity = '' | 'anonymous' | 'named';

type PollOptionState = {
  label: string;
  imagePath: string;
  imageUrl: string;
  imageWidth: number | null;
  imageHeight: number | null;
  imageFile: File | null;
  imagePreviewUrl: string;
};

type PollState = {
  question: string;
  anonymity: PollAnonymity;
  useOptionThumbnail: boolean;
  endType: PollEndType;
  absoluteEndAt: Date | null;
  relativeDays: number;
  relativeTime: Date | null;
  options: PollOptionState[];
};

type PollPayload = {
  question: string;
  anonymity: 'anonymous' | 'named';
  creator_id?: string;
  endType: 'absolute' | 'relative';
  endsAt: string;
  options: {
    id?: number;
    label: string;
    image: {
      path: string;
      url: string;
      width: number | null;
      height: number | null;
    } | null;
  }[];
};

type DrawType = '' | 'first_come' | 'random';

type DrawState = {
  type: DrawType;
  limit: number;
  endsAt: Date | null;
};

type DrawPayload = {
  drawType: 'first_come' | 'random' | null;
  drawLimit: number | null;
  drawEndsAt: string | null;
};

type AccessDialogType = 'login' | 'join' | 'pending' | null;

type FormSubmitEvent = Parameters<NonNullable<JSX.IntrinsicElements['form']['onSubmit']>>[0];

const MAX_THUMBNAIL_FILE_SIZE = 1024 * 1024;
const MAX_EDITOR_IMAGE_FILE_SIZE = 1024 * 1024;
const MAX_GALLERY_IMAGE_COUNT = 9;
const MAX_POLL_OPTION_COUNT = 4;
const ACCEPTED_IMAGE_TYPES = ['image/png', 'image/jpeg', 'image/webp'];

function createEmptyPollOption(): PollOptionState {
  return {
    label: '',
    imagePath: '',
    imageUrl: '',
    imageWidth: null,
    imageHeight: null,
    imageFile: null,
    imagePreviewUrl: '',
  };
}

function createRelativeTimeValue(hour: number, minute: number) {
  const dateValue = new Date();
  dateValue.setHours(hour, minute, 0, 0);
  return dateValue;
}

function createEmptyPoll(): PollState {
  return {
    question: '',
    anonymity: '',
    useOptionThumbnail: false,
    endType: '',
    absoluteEndAt: null,
    relativeDays: 0,
    relativeTime: createRelativeTimeValue(0, 1),
    options: Array.from({ length: MAX_POLL_OPTION_COUNT }, () => createEmptyPollOption()),
  };
}

function createEmptyDraw(): DrawState {
  return {
    type: '',
    limit: 1,
    endsAt: null,
  };
}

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

function formatDateValue(value: Date | null) {
  if (!value || Number.isNaN(value.getTime())) {
    return '';
  }

  const year = value.getFullYear();
  const month = String(value.getMonth() + 1).padStart(2, '0');
  const day = String(value.getDate()).padStart(2, '0');

  return `${year}-${month}-${day}`;
}

function parseDateValue(value: string | null | undefined) {
  const normalizedValue = normalizeText(value);

  if (!normalizedValue) {
    return null;
  }

  const dateValue = new Date(`${normalizedValue}T00:00:00`);

  if (Number.isNaN(dateValue.getTime())) {
    return null;
  }

  return dateValue;
}

function parseDateTimeValue(value: string | null | undefined) {
  const normalizedValue = normalizeText(value);

  if (!normalizedValue) {
    return null;
  }

  const dateValue = new Date(normalizedValue);

  if (Number.isNaN(dateValue.getTime())) {
    return null;
  }

  return dateValue;
}

function createLocalId() {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }

  return `local-${Date.now()}-${Math.random().toString(36).slice(2)}`;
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

    if (nextBlob.size <= MAX_THUMBNAIL_FILE_SIZE) {
      convertedBlob = nextBlob;
      break;
    }

    convertedBlob = nextBlob;
  }

  if (!convertedBlob || convertedBlob.size > MAX_THUMBNAIL_FILE_SIZE) {
    throw new Error(errorMessage);
  }

  const filename = `${file.name.replace(/\.[^.]+$/, '') || `image-${Date.now()}`}.webp`;

  return new File([convertedBlob], filename, {
    type: 'image/webp',
  });
}

function clonePollState(poll: PollState): PollState {
  return {
    ...poll,
    absoluteEndAt: poll.absoluteEndAt ? new Date(poll.absoluteEndAt) : null,
    relativeTime: poll.relativeTime ? new Date(poll.relativeTime) : null,
    options: poll.options.map((option) => ({
      ...option,
    })),
  };
}

function cloneDrawState(draw: DrawState): DrawState {
  return {
    ...draw,
    endsAt: draw.endsAt ? new Date(draw.endsAt) : null,
  };
}

function getPollPreviewUrls(poll: PollState) {
  return poll.options.map((option) => option.imagePreviewUrl).filter((previewUrl) => previewUrl.startsWith('blob:'));
}

function revokeUnusedPollPreviewUrls(previousPoll: PollState, nextPoll: PollState) {
  const nextPreviewUrls = new Set(getPollPreviewUrls(nextPoll));

  previousPoll.options.forEach((option) => {
    if (option.imagePreviewUrl.startsWith('blob:') && !nextPreviewUrls.has(option.imagePreviewUrl)) {
      URL.revokeObjectURL(option.imagePreviewUrl);
    }
  });
}

function getMinimumAbsolutePollEndAt() {
  const dateValue = new Date();
  dateValue.setSeconds(0, 0);
  dateValue.setMinutes(dateValue.getMinutes() + 1);
  return dateValue;
}

function getRelativeHourMinute(value: Date | null) {
  if (!value || Number.isNaN(value.getTime())) {
    return {
      hour: 0,
      minute: 0,
    };
  }

  return {
    hour: value.getHours(),
    minute: value.getMinutes(),
  };
}

function buildPollEndsAt(poll: PollState) {
  if (poll.endType === 'absolute') {
    if (!poll.absoluteEndAt || Number.isNaN(poll.absoluteEndAt.getTime())) {
      throw new Error('투표 종료 시간을 설정해주세요.');
    }

    const normalizedEndAt = new Date(poll.absoluteEndAt);
    normalizedEndAt.setSeconds(0, 0);

    const minimumEndAt = getMinimumAbsolutePollEndAt();

    if (normalizedEndAt.getTime() < minimumEndAt.getTime()) {
      throw new Error('투표 종료 시간은 최소 1분 뒤로 설정해주세요.');
    }

    return normalizedEndAt.toISOString();
  }

  if (poll.endType === 'relative') {
    const { hour, minute } = getRelativeHourMinute(poll.relativeTime);
    const relativeDays = Number.isFinite(poll.relativeDays) ? poll.relativeDays : 0;

    if (relativeDays < 0 || relativeDays > 7) {
      throw new Error('상대 시간은 최대 7일까지 설정할 수 있습니다.');
    }

    if (hour < 0 || hour > 23 || minute < 0 || minute > 59) {
      throw new Error('상대 시간이 유효하지 않습니다.');
    }

    if (relativeDays === 0 && hour === 0 && minute === 0) {
      throw new Error('상대 시간은 최소 1분 뒤로 설정해주세요.');
    }

    const endsAt = new Date();
    endsAt.setSeconds(0, 0);
    endsAt.setDate(endsAt.getDate() + relativeDays);
    endsAt.setHours(endsAt.getHours() + hour);
    endsAt.setMinutes(endsAt.getMinutes() + minute);

    return endsAt.toISOString();
  }

  throw new Error('투표 종료 방식을 선택해주세요.');
}

function createPollStateFromPayload(payload: PollPayload | null | undefined) {
  if (!payload) {
    return createEmptyPoll();
  }

  const nextPoll = createEmptyPoll();
  const hasImage = payload.options.some((option) => option.image);

  nextPoll.question = normalizeText(payload.question);
  nextPoll.anonymity = payload.anonymity === 'named' ? 'named' : 'anonymous';
  nextPoll.useOptionThumbnail = hasImage;
  nextPoll.endType = payload.endType;
  nextPoll.absoluteEndAt = payload.endType === 'absolute' ? parseDateTimeValue(payload.endsAt) : null;
  nextPoll.relativeTime =
    payload.endType === 'relative' ? createRelativeTimeValue(0, 1) : createRelativeTimeValue(0, 1);

  nextPoll.options = Array.from({ length: MAX_POLL_OPTION_COUNT }, (_, index) => {
    const option = payload.options[index];

    if (!option) {
      return createEmptyPollOption();
    }

    return {
      label: normalizeText(option.label),
      imagePath: option.image?.path ?? '',
      imageUrl: option.image?.url ?? '',
      imageWidth: option.image?.width ?? null,
      imageHeight: option.image?.height ?? null,
      imageFile: null,
      imagePreviewUrl: option.image?.url ?? '',
    };
  });

  return nextPoll;
}

function createDrawStateFromContent(content: ContentResponse['content']): DrawState {
  if (!content?.draw_type) {
    return createEmptyDraw();
  }

  return {
    type: content.draw_type,
    limit: typeof content.draw_limit === 'number' && Number.isFinite(content.draw_limit) ? content.draw_limit : 1,
    endsAt: content.draw_ends_at ? parseDateTimeValue(content.draw_ends_at) : null,
  };
}

function buildDrawPayload(draw: DrawState): DrawPayload {
  if (!draw.type) {
    return {
      drawType: null,
      drawLimit: null,
      drawEndsAt: null,
    };
  }

  const limit = Number.isFinite(draw.limit) ? Math.floor(draw.limit) : 0;

  if (limit < 1) {
    throw new Error('당첨 인원수를 입력해주세요.');
  }

  if (draw.type === 'first_come') {
    return {
      drawType: 'first_come',
      drawLimit: limit,
      drawEndsAt: null,
    };
  }

  if (!draw.endsAt || Number.isNaN(draw.endsAt.getTime())) {
    throw new Error('추첨 마감 일시를 입력해주세요.');
  }

  const normalizedEndsAt = new Date(draw.endsAt);
  normalizedEndsAt.setSeconds(0, 0);

  const minimumEndsAt = new Date();
  minimumEndsAt.setSeconds(0, 0);
  minimumEndsAt.setMinutes(minimumEndsAt.getMinutes() + 1);

  if (normalizedEndsAt.getTime() < minimumEndsAt.getTime()) {
    throw new Error('추첨 마감 일시는 최소 1분 뒤로 설정해주세요.');
  }

  return {
    drawType: 'random',
    drawLimit: limit,
    drawEndsAt: normalizedEndsAt.toISOString(),
  };
}

function renderBoardTypeIcon(boardType: BoardItem['board_type']) {
  if (boardType === 'gallery') {
    return <CollectionsOutlinedIcon sx={{ width: 16, height: 16 }} />;
  }

  if (boardType === 'youtube') {
    return <OndemandVideoOutlinedIcon sx={{ width: 16, height: 16 }} />;
  }

  if (boardType === 'feed') {
    return <DynamicFeedOutlinedIcon sx={{ width: 16, height: 16 }} />;
  }

  return <FormatListNumberedOutlinedIcon sx={{ width: 16, height: 16 }} />;
}

export default function Opt({
  isCommunity,
  initialContent,
  initialBoardInfo,
  initialPrefixes,
  initialSeries,
  initialError,
  initialBoardError,
  guidelineDialogData,
}: Props) {
  const router = useRouter();
  const params = useParams();
  const theme = useTheme();

  const siteName = normalizeText(params.siteName);
  const boardName = normalizeText(params.boardName).toLowerCase();
  const contentId = normalizeText(params.contentId);

  const thumbnailDialogInputReference = useRef<HTMLInputElement | null>(null);
  const galleryDialogInputReference = useRef<HTMLInputElement | null>(null);
  const youtubeSummaryReference = useRef<HTMLTextAreaElement | null>(null);
  const youtubeValidationTimerRef = useRef<number | null>(null);
  const youtubeValidationRequestRef = useRef(0);
  const editorBlobImagesReference = useRef<EditorBlobImage[]>([]);

  const [accessDialogType] = useState<AccessDialogType>(null);
  const [alertMessage, setAlertMessage] = useState(initialBoardError);
  const [board] = useState<BoardItem | null>(initialContent?.board ?? null);
  const initialBoardType =
    initialContent?.board?.board_type === 'page'
      ? 'basic'
      : (initialContent?.board?.board_type ?? initialBoardInfo?.board?.board_type ?? 'basic');
  const initialPostType =
    initialBoardType === 'youtube'
      ? 'none'
      : (initialContent?.board?.post_type ?? initialBoardInfo?.board?.post_type ?? 'none');
  const [boardType] = useState<'basic' | 'gallery' | 'youtube' | 'feed'>(initialBoardType);
  const [postType] = useState<'none' | 'prefix' | 'series' | 'both'>(initialPostType);
  const initialPrefixId = initialContent?.content?.prefix_id ?? '';
  const initialSeriesKey = initialContent?.series?.series_key ?? '';
  const initialSeriesIsSubscription = initialContent?.series?.is_subscription === true;
  const initialPrefixList = [...(initialPrefixes?.prefixes ?? initialContent?.prefixes ?? [])];
  const currentPrefix = initialContent?.prefixes?.find((prefix) => prefix.id === initialPrefixId);
  if (currentPrefix && !initialPrefixList.some((prefix) => prefix.id === currentPrefix.id)) {
    initialPrefixList.push(currentPrefix);
  }
  const initialSeriesList = [...(initialSeries?.series ?? [])];
  if (initialContent?.series && !initialSeriesList.some((series) => series.id === initialContent.series?.id)) {
    initialSeriesList.push(initialContent.series);
  }
  const [prefixList] = useState<PrefixRow[]>(initialPrefixList);
  const [seriesList] = useState<SeriesRow[]>(initialSeriesList);
  const isSeriesRequired = initialSeries?.board?.is_series_required === true;
  const [selectedPrefixId, setSelectedPrefixId] = useState(
    initialPrefixList.some((prefix) => prefix.id === initialPrefixId) ? initialPrefixId : '',
  );
  const [selectedSeriesKey, setSelectedSeriesKey] = useState(
    initialSeriesList.some((series) => series.series_key === initialSeriesKey) ? initialSeriesKey : '',
  );
  const [isClosed] = useState(initialContent?.content?.is_closed ?? false);
  const [isLocked] = useState(initialContent?.content?.is_locked ?? false);
  const [isAuthor] = useState(initialContent?.isAuthor ?? false);
  const [isStaff] = useState(initialContent?.isStaff ?? false);
  const [subject, setSubject] = useState(initialContent?.content?.subject ?? '');
  const [subjectPaddingLeft, setSubjectPaddingLeft] = useState(12);
  const [summary, setSummary] = useState(initialContent?.content?.summary ?? '');
  const [contentHtml, setContentHtml] = useState(initialContent?.content?.content_html ?? '');
  const [contentMarkdown, setContentMarkdown] = useState(initialContent?.content?.content_markdown ?? '');
  const [paidPreviewHtml, setPaidPreviewHtml] = useState(initialContent?.content?.paid_preview_html ?? '');
  const [paidPreviewMarkdown, setPaidPreviewMarkdown] = useState(initialContent?.content?.paid_preview_markdown ?? '');
  const [editorBlobImages, setEditorBlobImages] = useState<EditorBlobImage[]>([]);
  const [contentSimple, setContentSimple] = useState(initialContent?.content?.content_simple ?? '');
  const [youtubeUrl, setYoutubeUrl] = useState(initialContent?.content?.youtube_url ?? '');
  const [youtubeValidationResult, setYoutubeValidationResult] = useState<ValidationResult>(() => {
    const initialVideoId = getYoutubeId(initialContent?.content?.youtube_url ?? '');
    return initialVideoId ? { status: 'available', videoId: initialVideoId } : { status: 'empty' };
  });
  const [youtubeCreatedAt, setYoutubeCreatedAt] = useState(
    formatDateValue(parseDateValue(initialContent?.content?.youtube_created_at)),
  );
  const [thumbnailImage, setThumbnailImage] = useState(initialContent?.content?.thumbnail_image ?? '');
  const [thumbnailImageUrl, setThumbnailImageUrl] = useState(initialContent?.content?.thumbnail_image_url ?? '');
  const [thumbnailWidth, setThumbnailWidth] = useState<number | null>(initialContent?.content?.thumbnail_width ?? null);
  const [thumbnailHeight, setThumbnailHeight] = useState<number | null>(
    initialContent?.content?.thumbnail_height ?? null,
  );
  const [thumbnailBlobFile, setThumbnailBlobFile] = useState<File | null>(null);
  const [thumbnailPreviewUrl, setThumbnailPreviewUrl] = useState('');
  const [thumbnailDialogOpen, setThumbnailDialogOpen] = useState(false);
  const [thumbnailDialogFile, setThumbnailDialogFile] = useState<File | null>(null);
  const [thumbnailDialogPreviewUrl, setThumbnailDialogPreviewUrl] = useState('');
  const [thumbnailDialogMessage, setThumbnailDialogMessage] = useState('');
  const [images, setImages] = useState<PostImageRow[]>(initialContent?.content?.images ?? []);
  const [attachments, setAttachments] = useState<PostAttachmentValue[]>(() =>
    (initialContent?.content?.attachments ?? []).map((attachment) => ({
      fileName: attachment.file_name,
      fileSize: attachment.file_size,
      storagePath: attachment.storage_path,
      url: attachment.url,
    })),
  );
  const [galleryBlobImages, setGalleryBlobImages] = useState<GalleryBlobImage[]>([]);
  const hasThumbnailImage = Boolean(thumbnailBlobFile || thumbnailPreviewUrl || thumbnailImage || thumbnailImageUrl);
  const hasGalleryImages = images.length > 0 || galleryBlobImages.length > 0;
  const [galleryDialogOpen, setGalleryDialogOpen] = useState(false);
  const [galleryDialogImages, setGalleryDialogImages] = useState<PostImageRow[]>([]);
  const [galleryDialogBlobImages, setGalleryDialogBlobImages] = useState<GalleryBlobImage[]>([]);
  const [galleryDialogMessage, setGalleryDialogMessage] = useState('');
  const [galleryMinimumWarningOpen, setGalleryMinimumWarningOpen] = useState(false);
  const [isComment, setIsComment] = useState(initialContent?.content?.is_comment !== false);
  const [isSubscriptionCommentPublic, setIsSubscriptionCommentPublic] = useState(
    initialContent?.content?.is_subscription_comment_public === true,
  );
  const [isPin, setIsPin] = useState(initialContent?.content?.is_pin === true);
  const [isRecommended, setIsRecommended] = useState(initialContent?.content?.is_recommended === true);
  const [canPinPost] = useState(initialBoardInfo?.actions?.canPinPost === true);
  const [canRecommendPost] = useState(initialBoardInfo?.actions?.canRecommendPost === true);
  const [markdownStatus] = useState<string | null>(initialBoardInfo?.board?.markdown_status ?? 'markdown_default');
  const initialPoll = initialContent?.content?.poll
    ? createPollStateFromPayload(initialContent.content.poll)
    : createEmptyPoll();
  const [isPollEnabled, setIsPollEnabled] = useState(Boolean(initialContent?.content?.poll));
  const [poll, setPoll] = useState<PollState>(() => initialPoll);
  const [pollDialogOpen, setPollDialogOpen] = useState(false);
  const [pollDialog, setPollDialog] = useState<PollState>(() => clonePollState(initialPoll));
  const [pollDialogMessage, setPollDialogMessage] = useState('');
  const pollDialogFilesReference = useRef<Record<number, File>>({});
  const initialDraw = initialContent?.content ? createDrawStateFromContent(initialContent.content) : createEmptyDraw();
  const [isDrawEnabled, setIsDrawEnabled] = useState(Boolean(initialContent?.content?.draw_type));
  const [draw, setDraw] = useState<DrawState>(() => initialDraw);
  const [drawDialogOpen, setDrawDialogOpen] = useState(false);
  const [drawDialog, setDrawDialog] = useState<DrawState>(() => cloneDrawState(initialDraw));
  const [drawDialogMessage, setDrawDialogMessage] = useState('');
  const [publishedStatus] = useState<'draft' | 'published'>(initialContent?.content?.published_status ?? 'draft');
  const isLoadingContent = false;
  const isLoadingBoardMeta = false;
  const [isSubmittingDraft, setIsSubmittingDraft] = useState(false);
  const [isSubmittingPublish, setIsSubmittingPublish] = useState(false);
  const [isUploadingThumbnail] = useState(false);
  const [isUploadingImages, setIsUploadingImages] = useState(false);
  const [hasIncompleteAttachmentUpload, setHasIncompleteAttachmentUpload] = useState(false);
  const [errorMessage, setErrorMessage] = useState(initialError);
  const [wordingViolationFields, setWordingViolationFields] = useState<string[]>(
    () => initialContent?.wordingViolationFields ?? [],
  );

  const hasWordingViolation = (field: string) => wordingViolationFields.includes(field);
  const isBasicBoard = boardType === 'basic';
  const isGalleryBoard = boardType === 'gallery';
  const isYoutubeBoard = boardType === 'youtube';
  const isFeedBoard = boardType === 'feed';
  const isBlogPost = !isCommunity && board?.board_key === 'b';
  const selectedSeries = useMemo(
    () => seriesList.find((series) => series.series_key === selectedSeriesKey) ?? null,
    [seriesList, selectedSeriesKey],
  );
  const canSetSubscriptionCommentPublic = selectedSeries?.is_subscription === true && isComment;
  const canRegisterPaidPreview = (isBasicBoard || isGalleryBoard) && selectedSeries?.is_subscription === true;
  const canUsePollAndDraw = ['basic', 'gallery', 'youtube', 'feed'].includes(boardType);
  const youtubeId = useMemo(() => getYoutubeId(youtubeUrl), [youtubeUrl]);
  const galleryDialogImageCount = galleryDialogImages.length + galleryDialogBlobImages.length;
  const hasPostChanges = useMemo(
    () =>
      JSON.stringify({
        subject,
        summary,
        contentHtml,
        contentMarkdown,
        paidPreviewHtml,
        paidPreviewMarkdown,
        contentSimple,
        youtubeUrl,
        youtubeCreatedAt,
        thumbnailImage,
        images,
        attachments,
        selectedPrefixId,
        selectedSeriesKey,
        isComment,
        isSubscriptionCommentPublic,
        isPin,
        isRecommended,
        isPollEnabled,
        poll,
        isDrawEnabled,
        draw,
        hasThumbnailUpload: Boolean(thumbnailBlobFile),
        galleryUploadIds: galleryBlobImages.map((image) => image.id),
      }) !==
      JSON.stringify({
        subject: initialContent?.content?.subject ?? '',
        summary: initialContent?.content?.summary ?? '',
        contentHtml: initialContent?.content?.content_html ?? '',
        contentMarkdown: initialContent?.content?.content_markdown ?? '',
        paidPreviewHtml: initialContent?.content?.paid_preview_html ?? '',
        paidPreviewMarkdown: initialContent?.content?.paid_preview_markdown ?? '',
        contentSimple: initialContent?.content?.content_simple ?? '',
        youtubeUrl: initialContent?.content?.youtube_url ?? '',
        youtubeCreatedAt: formatDateValue(parseDateValue(initialContent?.content?.youtube_created_at)),
        thumbnailImage: initialContent?.content?.thumbnail_image ?? '',
        images: initialContent?.content?.images ?? [],
        attachments: (initialContent?.content?.attachments ?? []).map((attachment) => ({
          fileName: attachment.file_name,
          fileSize: attachment.file_size,
          storagePath: attachment.storage_path,
          url: attachment.url,
        })),
        selectedPrefixId: initialPrefixId,
        selectedSeriesKey: initialSeriesKey,
        isComment: initialContent?.content?.is_comment !== false,
        isSubscriptionCommentPublic: initialContent?.content?.is_subscription_comment_public === true,
        isPin: initialContent?.content?.is_pin === true,
        isRecommended: initialContent?.content?.is_recommended === true,
        isPollEnabled: Boolean(initialContent?.content?.poll),
        poll: initialPoll,
        isDrawEnabled: Boolean(initialContent?.content?.draw_type),
        draw: initialDraw,
        hasThumbnailUpload: false,
        galleryUploadIds: [],
      }),
    [
      contentHtml,
      contentMarkdown,
      contentSimple,
      attachments,
      draw,
      galleryBlobImages,
      images,
      isComment,
      isSubscriptionCommentPublic,
      isDrawEnabled,
      isPin,
      isPollEnabled,
      paidPreviewHtml,
      paidPreviewMarkdown,
      poll,
      selectedPrefixId,
      selectedSeriesKey,
      subject,
      summary,
      thumbnailBlobFile,
      thumbnailImage,
      youtubeCreatedAt,
      youtubeUrl,
      initialContent?.content?.content_html,
      initialContent?.content?.content_markdown,
      initialContent?.content?.content_simple,
      initialContent?.content?.attachments,
      initialContent?.content?.draw_type,
      initialContent?.content?.images,
      initialContent?.content?.is_comment,
      initialContent?.content?.is_pin,
      initialContent?.content?.paid_preview_html,
      initialContent?.content?.paid_preview_markdown,
      initialContent?.content?.poll,
      initialContent?.content?.subject,
      initialContent?.content?.summary,
      initialContent?.content?.thumbnail_image,
      initialContent?.content?.youtube_created_at,
      initialContent?.content?.youtube_url,
      initialDraw,
      initialPoll,
      initialPrefixId,
      initialSeriesKey,
    ],
  );

  function handleYoutubeUrlChange(nextValue: string) {
    setYoutubeUrl(nextValue);
    if (youtubeValidationTimerRef.current !== null) window.clearTimeout(youtubeValidationTimerRef.current);
    const requestId = ++youtubeValidationRequestRef.current;
    if (!nextValue.trim()) {
      setYoutubeValidationResult({ status: 'empty' });
      return;
    }
    setYoutubeValidationResult({ status: 'empty' });
    youtubeValidationTimerRef.current = window.setTimeout(async () => {
      const result = await validateYoutubeVideo(getYoutubeId(nextValue));
      if (youtubeValidationRequestRef.current === requestId) setYoutubeValidationResult(result);
    }, 3000);
  }

  function handleYoutubeTimestampAdd(timestamp: string) {
    const textarea = youtubeSummaryReference.current;
    if (!textarea) return;

    const selectionStart = textarea.selectionStart;
    const selectionEnd = textarea.selectionEnd;
    const summaryBeforeCursor = summary.slice(0, selectionStart);
    const currentLineBeforeCursor = summaryBeforeCursor.slice(summaryBeforeCursor.lastIndexOf('\n') + 1);
    const insertValue = `${currentLineBeforeCursor.trim() ? ' ' : ''}${timestamp} `;
    setSummary(`${summaryBeforeCursor}${insertValue}${summary.slice(selectionEnd)}`);

    window.requestAnimationFrame(() => {
      const nextCursorPosition = selectionStart + insertValue.length;
      textarea.focus();
      textarea.setSelectionRange(nextCursorPosition, nextCursorPosition);
    });
  }

  const isNotMobile = useMediaQuery(theme.breakpoints.up('lg'));
  const isMobile = !isNotMobile;

  const accessDialog = useMemo(() => {
    if (accessDialogType === 'login') {
      return {
        open: true,
        title: '로그인 필요',
        content: '로그인이 필요한 서비스입니다.',
        cancelLabel: '취소',
        confirmLabel: '로그인',
        onCancel: () => router.replace(`/${siteName}/${boardName}`),
        onConfirm: () => router.push('/auth/sign-in'),
      };
    }

    if (accessDialogType === 'join') {
      return {
        open: true,
        title: '커뮤니티 가입 필요',
        content: '커뮤니티 가입 후 이용할 수 있습니다.',
        cancelLabel: '취소',
        confirmLabel: '가입하기',
        onCancel: () => router.replace(`/${siteName}/${boardName}`),
        onConfirm: () => router.push(`/${siteName}/join`),
      };
    }

    if (accessDialogType === 'pending') {
      return {
        open: true,
        title: '가입 승인 대기 중',
        content: '가입 신청이 완료되었지만 아직 승인되지 않았습니다.\n운영자 승인 후 글을 작성할 수 있습니다.',
        cancelLabel: null,
        confirmLabel: '확인',
        onCancel: () => router.replace(`/${siteName}/${boardName}`),
        onConfirm: () => router.replace(`/${siteName}/${boardName}`),
      };
    }

    return {
      open: false,
      title: '',
      content: '',
      cancelLabel: null,
      confirmLabel: '',
      onCancel: () => undefined,
      onConfirm: () => undefined,
    };
  }, [accessDialogType, router, siteName, boardName]);

  useEffect(() => {
    return () => {
      if (thumbnailPreviewUrl) {
        URL.revokeObjectURL(thumbnailPreviewUrl);
      }
    };
  }, [thumbnailPreviewUrl]);

  useEffect(() => {
    return () => {
      if (thumbnailDialogPreviewUrl) {
        URL.revokeObjectURL(thumbnailDialogPreviewUrl);
      }
    };
  }, [thumbnailDialogPreviewUrl]);

  useEffect(() => {
    editorBlobImagesReference.current = editorBlobImages;
  }, [editorBlobImages]);

  useEffect(() => {
    return () => {
      editorBlobImagesReference.current.forEach((image) => URL.revokeObjectURL(image.previewUrl));
      galleryBlobImages.forEach((image) => URL.revokeObjectURL(image.previewUrl));
      galleryDialogBlobImages.forEach((image) => URL.revokeObjectURL(image.previewUrl));
      poll.options.forEach((option) => {
        if (option.imagePreviewUrl.startsWith('blob:')) {
          URL.revokeObjectURL(option.imagePreviewUrl);
        }
      });
      pollDialog.options.forEach((option) => {
        if (option.imagePreviewUrl.startsWith('blob:')) {
          URL.revokeObjectURL(option.imagePreviewUrl);
        }
      });
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const openSeriesList = seriesList.filter(
    (seriesItem) =>
      (!initialSeriesKey || Boolean(seriesItem.is_subscription) === initialSeriesIsSubscription) &&
      (!seriesItem.is_completed || seriesItem.series_key === selectedSeriesKey),
  );
  const isPrefixSelectVisible = postType === 'prefix' && prefixList.length > 0;
  const isSeriesSelectVisible = (postType === 'series' || postType === 'both') && openSeriesList.length > 0;

  const observeSubjectSelectWidth = useCallback((element: HTMLDivElement | null) => {
    if (!element) {
      return;
    }

    const resizeObserver = new ResizeObserver(([entry]) => {
      setSubjectPaddingLeft(Math.ceil(entry.target.getBoundingClientRect().width) + 12);
    });
    resizeObserver.observe(element);

    return () => {
      resizeObserver.disconnect();
      setSubjectPaddingLeft(12);
    };
  }, []);

  function openThumbnailDialog() {
    setThumbnailDialogFile(thumbnailBlobFile);
    setThumbnailDialogMessage('');

    if (thumbnailDialogPreviewUrl) {
      URL.revokeObjectURL(thumbnailDialogPreviewUrl);
    }

    if (thumbnailBlobFile) {
      setThumbnailDialogPreviewUrl(URL.createObjectURL(thumbnailBlobFile));
    } else {
      setThumbnailDialogPreviewUrl(thumbnailPreviewUrl || thumbnailImageUrl);
    }

    setThumbnailDialogOpen(true);
  }

  function closeThumbnailDialog() {
    setThumbnailDialogOpen(false);
    setThumbnailDialogFile(null);
    setThumbnailDialogMessage('');

    if (thumbnailDialogPreviewUrl && thumbnailDialogPreviewUrl.startsWith('blob:')) {
      URL.revokeObjectURL(thumbnailDialogPreviewUrl);
    }

    setThumbnailDialogPreviewUrl('');

    if (thumbnailDialogInputReference.current) {
      thumbnailDialogInputReference.current.value = '';
    }
  }

  function applyThumbnailDialogImage() {
    if (!thumbnailDialogFile) {
      setThumbnailDialogMessage('업로드할 이미지를 선택해주세요.');
      return;
    }

    if (thumbnailPreviewUrl) {
      URL.revokeObjectURL(thumbnailPreviewUrl);
    }

    setThumbnailBlobFile(thumbnailDialogFile);
    setThumbnailPreviewUrl(URL.createObjectURL(thumbnailDialogFile));
    setThumbnailDialogOpen(false);
    setThumbnailDialogFile(null);
    setThumbnailDialogMessage('');

    if (thumbnailDialogPreviewUrl && thumbnailDialogPreviewUrl.startsWith('blob:')) {
      URL.revokeObjectURL(thumbnailDialogPreviewUrl);
    }

    setThumbnailDialogPreviewUrl('');

    if (thumbnailDialogInputReference.current) {
      thumbnailDialogInputReference.current.value = '';
    }
  }

  function handleThumbnailDialogFileChange(event: ChangeEvent<HTMLInputElement>) {
    const selectedFile = event.currentTarget.files?.[0];

    if (!selectedFile) {
      return;
    }

    if (selectedFile.size > MAX_THUMBNAIL_FILE_SIZE) {
      setThumbnailDialogMessage('썸네일 이미지는 1MB 이하로 등록해주세요.');
      event.currentTarget.value = '';
      return;
    }

    if (!ACCEPTED_IMAGE_TYPES.includes(selectedFile.type)) {
      setThumbnailDialogMessage('png, jpg, webp 이미지만 등록할 수 있습니다.');
      event.currentTarget.value = '';
      return;
    }

    if (thumbnailDialogPreviewUrl && thumbnailDialogPreviewUrl.startsWith('blob:')) {
      URL.revokeObjectURL(thumbnailDialogPreviewUrl);
    }

    setThumbnailDialogFile(selectedFile);
    setThumbnailDialogPreviewUrl(URL.createObjectURL(selectedFile));
    setThumbnailDialogMessage('');
  }

  function openGalleryDialog() {
    setGalleryDialogImages(images);
    setGalleryDialogBlobImages(galleryBlobImages);
    setGalleryDialogMessage('');
    setGalleryDialogOpen(true);

    if (galleryDialogInputReference.current) {
      galleryDialogInputReference.current.value = '';
    }
  }

  function closeGalleryDialog() {
    galleryDialogBlobImages.forEach((image) => {
      const isCommitted = galleryBlobImages.some((committedImage) => committedImage.id === image.id);

      if (!isCommitted) {
        URL.revokeObjectURL(image.previewUrl);
      }
    });

    setGalleryDialogOpen(false);
    setGalleryDialogImages([]);
    setGalleryDialogBlobImages([]);
    setGalleryDialogMessage('');

    if (galleryDialogInputReference.current) {
      galleryDialogInputReference.current.value = '';
    }
  }

  function applyGalleryDialogImages() {
    const totalCount = galleryDialogImages.length + galleryDialogBlobImages.length;

    if (totalCount < 2) {
      setGalleryMinimumWarningOpen(true);
      return;
    }

    galleryBlobImages.forEach((image) => {
      const isStillSelected = galleryDialogBlobImages.some((dialogImage) => dialogImage.id === image.id);

      if (!isStillSelected) {
        URL.revokeObjectURL(image.previewUrl);
      }
    });

    setImages(galleryDialogImages);
    setGalleryBlobImages(galleryDialogBlobImages);
    setGalleryDialogOpen(false);
    setGalleryDialogImages([]);
    setGalleryDialogBlobImages([]);
    setGalleryDialogMessage('');

    if (galleryDialogInputReference.current) {
      galleryDialogInputReference.current.value = '';
    }
  }

  function handleGalleryDialogFileChange(event: ChangeEvent<HTMLInputElement>) {
    const selectedFiles = Array.from(event.currentTarget.files ?? []);

    if (selectedFiles.length === 0) {
      return;
    }

    const currentCount = galleryDialogImages.length + galleryDialogBlobImages.length;

    if (currentCount + selectedFiles.length > MAX_GALLERY_IMAGE_COUNT) {
      setGalleryDialogMessage('이미지는 9개를 초과할 수 없습니다');
      event.currentTarget.value = '';
      return;
    }

    const invalidFile = selectedFiles.find((file) => !ACCEPTED_IMAGE_TYPES.includes(file.type));

    if (invalidFile) {
      setGalleryDialogMessage('png, jpg, webp 이미지만 등록할 수 있습니다.');
      event.currentTarget.value = '';
      return;
    }

    const nextImages = selectedFiles.map((file) => ({
      id: createLocalId(),
      file,
      previewUrl: URL.createObjectURL(file),
    }));

    setGalleryDialogBlobImages((previousImages) => [...nextImages, ...previousImages]);
    setGalleryDialogMessage('');
    event.currentTarget.value = '';
  }

  function removeGalleryDialogServerImage(path: string) {
    setGalleryDialogImages((previousImages) => previousImages.filter((image) => image.path !== path));
    setGalleryDialogMessage('');
  }

  function removeGalleryDialogBlobImage(id: string) {
    setGalleryDialogBlobImages((previousImages) => {
      const targetImage = previousImages.find((image) => image.id === id);
      const isCommitted = galleryBlobImages.some((image) => image.id === id);

      if (targetImage && !isCommitted) {
        URL.revokeObjectURL(targetImage.previewUrl);
      }

      return previousImages.filter((image) => image.id !== id);
    });

    setGalleryDialogMessage('');
  }

  function openPollDialog() {
    setPollDialog(clonePollState(poll));
    setPollDialogMessage('');
    setPollDialogOpen(true);
  }

  function closePollDialog() {
    revokeUnusedPollPreviewUrls(pollDialog, poll);
    pollDialogFilesReference.current = {};
    setPollDialog(clonePollState(poll));
    setPollDialogMessage('');
    setPollDialogOpen(false);
  }

  async function applyPollDialog() {
    try {
      const normalizedQuestion = normalizeText(pollDialog.question);

      if (!pollDialog.anonymity) {
        setPollDialogMessage('투표 방식을 선택해주세요.');
        return;
      }

      if (!normalizedQuestion) {
        setPollDialogMessage('투표 질문을 입력해주세요.');
        return;
      }

      const optionsWithFiles = pollDialog.options.map((option, index) => {
        const selectedFile = pollDialogFilesReference.current[index];

        return selectedFile && !option.imageFile
          ? {
              ...option,
              imageFile: selectedFile,
              imagePreviewUrl: option.imagePreviewUrl || URL.createObjectURL(selectedFile),
            }
          : option;
      });

      const filledOptions = optionsWithFiles
        .map((option) => ({
          ...option,
          label: normalizeText(option.label),
        }))
        .filter((option) => option.label);

      if (filledOptions.length < 2) {
        setPollDialogMessage('투표 항목은 최소 2개 이상 입력해주세요.');
        return;
      }

      if (pollDialog.useOptionThumbnail) {
        const hasMissingImage = filledOptions.some((option) => !option.imageFile && !option.imagePath);

        if (hasMissingImage) {
          setPollDialogMessage('썸네일 이미지 사용시 항목에 맞는 이미지는 필수 등록 사항입니다.');
          return;
        }
      }

      buildPollEndsAt(pollDialog);

      const nextPoll: PollState = {
        ...pollDialog,
        question: normalizedQuestion,
        options: optionsWithFiles.map((option) => ({
          ...option,
          label: normalizeText(option.label),
          imagePath: pollDialog.useOptionThumbnail ? option.imagePath : '',
          imageUrl: pollDialog.useOptionThumbnail ? option.imageUrl : '',
          imageWidth: pollDialog.useOptionThumbnail ? option.imageWidth : null,
          imageHeight: pollDialog.useOptionThumbnail ? option.imageHeight : null,
          imageFile: pollDialog.useOptionThumbnail ? option.imageFile : null,
          imagePreviewUrl: pollDialog.useOptionThumbnail ? option.imagePreviewUrl : '',
        })),
      };

      const response = await fetch(`/api/boards/${boardName}/wording-check`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({
          siteName,
          poll: {
            question: nextPoll.question,
            options: nextPoll.options.map((option) => ({ label: option.label })),
          },
        }),
      });
      const result = (await response.json().catch(() => null)) as { fields?: string[]; error?: string } | null;

      if (!response.ok) {
        throw new Error(result?.error || '워딩 프로파일러를 확인하지 못했습니다.');
      }

      const pollWordingViolationFields = result?.fields ?? [];
      setWordingViolationFields((previousFields) => [
        ...previousFields.filter((field) => !field.startsWith('poll')),
        ...pollWordingViolationFields,
      ]);

      if (pollWordingViolationFields.length > 0) {
        setPollDialogMessage('혐오 표현이 여전히 존재합니다.');
        return;
      }

      revokeUnusedPollPreviewUrls(poll, nextPoll);
      revokeUnusedPollPreviewUrls(pollDialog, nextPoll);

      setPoll(nextPoll);
      setIsPollEnabled(true);
      setPollDialog(clonePollState(nextPoll));
      setPollDialogMessage('');
      setPollDialogOpen(false);
    } catch (unknownError) {
      if (unknownError instanceof Error) {
        setPollDialogMessage(unknownError.message || '투표 설정을 확인해주세요.');
      } else {
        setPollDialogMessage('투표 설정을 확인해주세요.');
      }
    }
  }

  function removePoll() {
    revokeUnusedPollPreviewUrls(poll, createEmptyPoll());
    revokeUnusedPollPreviewUrls(pollDialog, createEmptyPoll());
    pollDialogFilesReference.current = {};
    setPoll(createEmptyPoll());
    setPollDialog(createEmptyPoll());
    setIsPollEnabled(false);
    setPollDialogMessage('');
    setPollDialogOpen(false);
  }

  function openDrawDialog() {
    setDrawDialog(cloneDrawState(draw));
    setDrawDialogMessage('');
    setDrawDialogOpen(true);
  }

  function closeDrawDialog() {
    setDrawDialog(cloneDrawState(draw));
    setDrawDialogMessage('');
    setDrawDialogOpen(false);
  }

  function applyDrawDialog() {
    try {
      buildDrawPayload(drawDialog);
      setDraw(cloneDrawState(drawDialog));
      setIsDrawEnabled(true);
      setDrawDialogMessage('');
      setDrawDialogOpen(false);
    } catch (unknownError) {
      if (unknownError instanceof Error) {
        setDrawDialogMessage(unknownError.message || '추첨 이벤트 설정을 확인해주세요.');
      } else {
        setDrawDialogMessage('추첨 이벤트 설정을 확인해주세요.');
      }
    }
  }

  function removeDraw() {
    setDraw(createEmptyDraw());
    setDrawDialog(createEmptyDraw());
    setIsDrawEnabled(false);
    setDrawDialogMessage('');
    setDrawDialogOpen(false);
  }

  function updatePollDialogOptionLabel(index: number, value: string) {
    setPollDialog((previousPoll) => ({
      ...previousPoll,
      options: previousPoll.options.map((option, optionIndex) =>
        optionIndex === index
          ? {
              ...option,
              label: value,
            }
          : option,
      ),
    }));
  }

  function handlePollOptionImageChange(index: number, event: ChangeEvent<HTMLInputElement>) {
    const selectedFile = event.currentTarget.files?.[0];

    if (!selectedFile) {
      return;
    }

    if (selectedFile.size > MAX_THUMBNAIL_FILE_SIZE) {
      setPollDialogMessage('투표 항목 이미지는 1MB 이하로 등록해주세요.');
      event.currentTarget.value = '';
      return;
    }

    if (!ACCEPTED_IMAGE_TYPES.includes(selectedFile.type)) {
      setPollDialogMessage('png, jpg, webp 이미지만 등록할 수 있습니다.');
      event.currentTarget.value = '';
      return;
    }

    pollDialogFilesReference.current[index] = selectedFile;

    setPollDialog((previousPoll) => {
      const previousOption = previousPoll.options[index];

      if (previousOption?.imagePreviewUrl.startsWith('blob:')) {
        const isCommittedPreview = poll.options.some(
          (option) => option.imagePreviewUrl === previousOption.imagePreviewUrl,
        );

        if (!isCommittedPreview) {
          URL.revokeObjectURL(previousOption.imagePreviewUrl);
        }
      }

      return {
        ...previousPoll,
        options: previousPoll.options.map((option, optionIndex) =>
          optionIndex === index
            ? {
                ...option,
                imagePath: '',
                imageUrl: '',
                imageWidth: null,
                imageHeight: null,
                imageFile: selectedFile,
                imagePreviewUrl: URL.createObjectURL(selectedFile),
              }
            : option,
        ),
      };
    });

    setPollDialogMessage('');
    event.currentTarget.value = '';
  }

  function removePollOptionImage(index: number) {
    delete pollDialogFilesReference.current[index];
    setPollDialog((previousPoll) => {
      const previousOption = previousPoll.options[index];

      if (previousOption?.imagePreviewUrl.startsWith('blob:')) {
        const isCommittedPreview = poll.options.some(
          (option) => option.imagePreviewUrl === previousOption.imagePreviewUrl,
        );

        if (!isCommittedPreview) {
          URL.revokeObjectURL(previousOption.imagePreviewUrl);
        }
      }

      return {
        ...previousPoll,
        options: previousPoll.options.map((option, optionIndex) =>
          optionIndex === index
            ? {
                ...option,
                imagePath: '',
                imageUrl: '',
                imageWidth: null,
                imageHeight: null,
                imageFile: null,
                imagePreviewUrl: '',
              }
            : option,
        ),
      };
    });

    setPollDialogMessage('');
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
      };
    }

    let nextContentHtml = contentHtml;
    let nextContentMarkdown = contentMarkdown;
    let nextPaidPreviewHtml = paidPreviewHtml;
    let nextPaidPreviewMarkdown = paidPreviewMarkdown;
    const usedPreviewUrls = new Set<string>();

    for (const image of currentEditorBlobImages) {
      const isUsedInHtml = nextContentHtml.includes(image.previewUrl);
      const isUsedInMarkdown = nextContentMarkdown.includes(image.previewUrl);
      const isUsedInPaidPreviewHtml = nextPaidPreviewHtml.includes(image.previewUrl);
      const isUsedInPaidPreview = nextPaidPreviewMarkdown.includes(image.previewUrl);

      if (!isUsedInHtml && !isUsedInMarkdown && !isUsedInPaidPreviewHtml && !isUsedInPaidPreview) {
        URL.revokeObjectURL(image.previewUrl);
        usedPreviewUrls.add(image.previewUrl);
        continue;
      }

      const webpFile = await convertImageToWebpFile(image.file, '이미지는 1MB 이하로 등록해주세요.');
      const uploadedImage = await uploadPostImage(webpFile, 'editor');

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
    };
  }

  async function uploadThumbnailIfNeeded() {
    if (!thumbnailBlobFile) {
      return {
        thumbnailImage,
        thumbnailImageUrl,
        thumbnailWidth,
        thumbnailHeight,
      };
    }

    const webpThumbnailFile = await convertImageToWebpFile(
      thumbnailBlobFile,
      '썸네일 이미지는 1MB 이하로 등록해주세요.',
    );
    const uploadedThumbnail = await uploadPostImage(webpThumbnailFile, 'thumbnail');

    setThumbnailImage(uploadedThumbnail.path);
    setThumbnailImageUrl(uploadedThumbnail.url);
    setThumbnailWidth(uploadedThumbnail.width);
    setThumbnailHeight(uploadedThumbnail.height);
    setThumbnailBlobFile(null);

    if (thumbnailPreviewUrl) {
      URL.revokeObjectURL(thumbnailPreviewUrl);
      setThumbnailPreviewUrl('');
    }

    return {
      thumbnailImage: uploadedThumbnail.path,
      thumbnailImageUrl: uploadedThumbnail.url,
      thumbnailWidth: uploadedThumbnail.width,
      thumbnailHeight: uploadedThumbnail.height,
    };
  }

  async function uploadGalleryImagesIfNeeded() {
    if (galleryBlobImages.length === 0) {
      return images;
    }

    setIsUploadingImages(true);

    try {
      const uploadedImages: PostImageRow[] = [];

      for (const image of galleryBlobImages) {
        const uploadedImage = await uploadPostImage(image.file, 'images');

        uploadedImages.push({
          path: uploadedImage.path,
          url: uploadedImage.url,
          width: uploadedImage.width,
          height: uploadedImage.height,
        });
      }

      const nextImages = [...uploadedImages, ...images];

      setImages(nextImages);
      galleryBlobImages.forEach((image) => URL.revokeObjectURL(image.previewUrl));
      setGalleryBlobImages([]);

      return nextImages;
    } finally {
      setIsUploadingImages(false);
    }
  }

  async function buildPollPayloadIfNeeded(): Promise<PollPayload | null> {
    const hasPollValue =
      Boolean(normalizeText(poll.question)) ||
      Boolean(poll.anonymity) ||
      Boolean(poll.endType) ||
      poll.options.some(
        (option) => Boolean(normalizeText(option.label)) || Boolean(option.imageFile || option.imagePath),
      );

    if (!hasPollValue) {
      return null;
    }

    const normalizedQuestion = normalizeText(poll.question);

    if (!poll.anonymity) {
      throw new Error('투표 방식을 선택해주세요.');
    }

    if (!normalizedQuestion) {
      throw new Error('투표 질문을 입력해주세요.');
    }

    const filledOptions = poll.options
      .map((option, optionIndex) => ({
        option,
        optionIndex,
        label: normalizeText(option.label),
      }))
      .filter((item) => item.label);

    if (filledOptions.length < 2) {
      throw new Error('투표 항목은 최소 2개 이상 입력해주세요.');
    }

    if (poll.useOptionThumbnail) {
      const hasMissingImage = filledOptions.some((item) => !item.option.imageFile && !item.option.imagePath);

      if (hasMissingImage) {
        throw new Error('썸네일 이미지 사용시 항목에 맞는 이미지는 필수 등록 사항입니다.');
      }
    }

    const endsAt = buildPollEndsAt(poll);
    const nextPoll = clonePollState(poll);
    const options: PollPayload['options'] = [];

    for (const item of filledOptions) {
      const targetOption = nextPoll.options[item.optionIndex];

      if (poll.useOptionThumbnail && targetOption.imageFile) {
        const webpFile = await convertImageToWebpFile(
          targetOption.imageFile,
          '투표 항목 이미지는 1MB 이하로 등록해주세요.',
        );
        const uploadedImage = await uploadPostImage(webpFile, 'images');

        targetOption.imagePath = uploadedImage.path;
        targetOption.imageUrl = uploadedImage.url;
        targetOption.imageWidth = uploadedImage.width;
        targetOption.imageHeight = uploadedImage.height;
        targetOption.imageFile = null;

        if (targetOption.imagePreviewUrl.startsWith('blob:')) {
          URL.revokeObjectURL(targetOption.imagePreviewUrl);
        }

        targetOption.imagePreviewUrl = uploadedImage.url;
      }

      options.push({
        id: item.optionIndex + 1,
        label: item.label,
        image:
          poll.useOptionThumbnail && targetOption.imagePath
            ? {
                path: targetOption.imagePath,
                url: targetOption.imageUrl,
                width: targetOption.imageWidth,
                height: targetOption.imageHeight,
              }
            : null,
      });
    }

    setPoll(nextPoll);
    setPollDialog(clonePollState(nextPoll));
    setIsPollEnabled(true);

    return {
      question: normalizedQuestion,
      anonymity: poll.anonymity === 'named' ? 'named' : 'anonymous',
      endType: poll.endType === 'relative' ? 'relative' : 'absolute',
      endsAt,
      options,
    };
  }

  function buildDrawPayloadIfNeeded() {
    if (!isDrawEnabled) {
      return {
        drawType: null,
        drawLimit: null,
        drawEndsAt: null,
      };
    }

    return buildDrawPayload(draw);
  }

  async function handleSubmit(action: 'draft' | 'publish' | 'update', event: FormSubmitEvent) {
    event.preventDefault();

    if (hasIncompleteAttachmentUpload) {
      setErrorMessage('첨부 파일 업로드가 끝난 뒤 저장해주세요.');
      return;
    }

    if (
      isSubmittingDraft ||
      isSubmittingPublish ||
      isLoadingContent ||
      isLoadingBoardMeta ||
      isUploadingThumbnail ||
      isUploadingImages
    ) {
      return;
    }

    if (action !== 'draft' && isGalleryBoard && images.length + galleryBlobImages.length < 2) {
      setErrorMessage('갤러리 이미지를 두 개 이상 등록해주세요.');
      return;
    }

    if (action !== 'draft' && isGalleryBoard && !normalizeText(contentMarkdown)) {
      setErrorMessage('내용을 입력해주세요.');
      return;
    }

    if (
      isSeriesRequired &&
      (postType === 'series' || String(postType) === 'both') &&
      !isYoutubeBoard &&
      seriesList.length > 0 &&
      !selectedSeriesKey
    ) {
      setErrorMessage('연재를 선택해주세요.');
      return;
    }

    if (action !== 'draft' && !isFeedBoard && !normalizeText(subject)) {
      setErrorMessage('제목을 입력해주세요.');
      return;
    }

    if (action !== 'draft' && isBasicBoard && !normalizeText(contentMarkdown)) {
      setErrorMessage('내용을 입력해주세요.');
      return;
    }

    if (action !== 'draft' && isFeedBoard && !normalizeText(contentSimple)) {
      setErrorMessage('내용을 입력해주세요.');
      return;
    }

    if (action !== 'draft' && isYoutubeBoard && !normalizeText(summary)) {
      setErrorMessage('간단 설명을 입력해주세요.');
      return;
    }

    if (action !== 'draft' && isYoutubeBoard && (!youtubeId || !youtubeCreatedAt)) {
      setErrorMessage(!youtubeId ? '유튜브 영상 주소가 올바르지 않습니다.' : '유튜브 업로드 날짜를 입력해주세요.');
      return;
    }

    try {
      setErrorMessage('');

      if (action === 'draft') {
        setIsSubmittingDraft(true);
      } else {
        setIsSubmittingPublish(true);
      }

      const uploadedThumbnail = await uploadThumbnailIfNeeded();
      const uploadedImages = await uploadGalleryImagesIfNeeded();
      const uploadedEditorContent = await uploadEditorImagesIfNeeded();
      const pollPayload = await buildPollPayloadIfNeeded();
      const drawPayload = buildDrawPayloadIfNeeded();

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
          contentHtml: isBasicBoard || isGalleryBoard ? normalizeEditorHtml(uploadedEditorContent.contentHtml) : null,
          contentMarkdown: isBasicBoard || isGalleryBoard ? uploadedEditorContent.contentMarkdown : null,
          paidPreviewHtml: canRegisterPaidPreview ? normalizeEditorHtml(uploadedEditorContent.paidPreviewHtml) : null,
          paidPreviewMarkdown: canRegisterPaidPreview ? uploadedEditorContent.paidPreviewMarkdown : null,
          contentSimple: isFeedBoard ? contentSimple : null,
          thumbnailImage: uploadedThumbnail.thumbnailImage || null,
          thumbnailWidth: uploadedThumbnail.thumbnailWidth,
          thumbnailHeight: uploadedThumbnail.thumbnailHeight,
          youtubeUrl: isYoutubeBoard ? youtubeUrl : null,
          youtubeCreatedAt: isYoutubeBoard && youtubeCreatedAt ? youtubeCreatedAt : null,
          images: isGalleryBoard || isFeedBoard ? uploadedImages : [],
          poll: canUsePollAndDraw ? pollPayload : null,
          seriesKey: selectedSeriesKey || null,
          prefixId: selectedPrefixId || null,
          isComment,
          isSubscriptionCommentPublic: canSetSubscriptionCommentPublic && isSubscriptionCommentPublic,
          isPin: canPinPost ? isPin : false,
          isRecommended: isBlogPost && canRecommendPost ? isRecommended : undefined,
          drawType: canUsePollAndDraw ? drawPayload.drawType : null,
          drawLimit: canUsePollAndDraw ? drawPayload.drawLimit : null,
          drawEndsAt: canUsePollAndDraw ? drawPayload.drawEndsAt : null,
          attachments: isBasicBoard ? attachments : undefined,
        }),
      });

      const result = (await response.json()) as UpdateResponse;

      if (!response.ok) {
        if (result.code === 'WORDING_PROFILER_VIOLATION') {
          setWordingViolationFields(result.fields ?? []);
        }
        if (result.code === 'WORDING_PROFILER_VIOLATION' && result.fields?.some((field) => field.startsWith('poll'))) {
          setPollDialogMessage(result.error ?? '혐오 표현이 여전히 존재합니다.');
          setPollDialogOpen(true);
        }
        throw new Error(result.error ?? '글 수정에 실패했습니다.');
      }

      if (!result.contentId) {
        throw new Error('글 수정에 실패했습니다.');
      }

      if (result.publishedStatus === 'draft') {
        router.replace(`/${siteName}/${boardName}/${result.slug}/edit`);
        return;
      }

      if (!result.slug) {
        throw new Error('글 수정에 실패했습니다.');
      }

      router.replace(`/${siteName}/${boardName}/${result.slug}`);
    } catch (unknownError) {
      if (unknownError instanceof Error) {
        setErrorMessage(unknownError.message || '글 수정에 실패했습니다.');
      } else {
        setErrorMessage('글 수정에 실패했습니다.');
      }
      setIsSubmittingDraft(false);
      setIsSubmittingPublish(false);
    }
  }

  if (isLoadingContent) {
    return (
      <Container pageBack={`/${siteName}/${boardName}/${contentId}`} pageTitle="글 수정" pageFin>
        <div className="container">
          <div className={`${styles.content} content`}>
            <div className="paper">
              <div className="loading-container">
                <LoadingIndicator />
              </div>
            </div>
          </div>
        </div>
      </Container>
    );
  }

  if (errorMessage && !board) {
    return (
      <Container pageBack={`/${siteName}/${boardName}/${contentId}`} pageTitle="글 수정" pageFin>
        <div className="container">
          <div className={`${styles.content} content`}>
            <div className="paper page-error">
              <ServiceErrorIcon />
              <p>{errorMessage}</p>
            </div>
          </div>
        </div>
      </Container>
    );
  }

  if (!isCommunity) {
    return (
      <Container pageBack={`/${siteName}/${boardName}/${contentId}`} pageTitle="글 수정" pageFin>
        <div className="container">
          <div className={`${styles.content} content`}>
            <div className="paper page-error">
              <ServiceErrorIcon />
              <p>페이지를 찾을 수 없어요! 🥹</p>
            </div>
          </div>
        </div>
      </Container>
    );
  }

  const canEdit = (isAuthor && !isClosed) || (isStaff && !isLocked);

  if (!canEdit) {
    return (
      <Container pageBack={`/${siteName}/${boardName}/${contentId}`} pageTitle="글 수정" pageFin>
        <div className="container">
          <div className={`${styles.content} content`}>
            <div className="paper page-error">
              <ServiceErrorIcon />
              <p>접근권한이 없어요 🥹</p>
            </div>
          </div>
        </div>
      </Container>
    );
  }

  return (
    <Container pageBack={`/${siteName}/${boardName}/${contentId}`} pageTitle="글 수정" pageFin>
      <div className="container">
        {isCommunity && !isMobile ? (
          <aside>
            <SiteInfo />
            <TableList />
          </aside>
        ) : null}
        <div className={`${styles.content} content`}>
          {isMobile ? null : (
            <h2>
              {board ? renderBoardTypeIcon(board.board_type) : <ListAltOutlinedIcon />}
              <span>글 수정</span>
            </h2>
          )}

          {errorMessage ? <div className="paper paper-error">{errorMessage}</div> : null}

          <form
            onSubmit={(event) => void handleSubmit(publishedStatus === 'draft' ? 'publish' : 'update', event)}
            className={`${styles.form} form`}
          >
            <fieldset>
              <legend>글 수정 폼</legend>
              <div className="paper">
                {board ? (
                  <div className={styles['board-name']}>
                    <strong>{board.board_label} 게시판</strong>
                  </div>
                ) : null}

                {isLoadingBoardMeta ? (
                  <div className="loading-container">
                    <LoadingIndicator />
                  </div>
                ) : board ? (
                  <>
                    <SiteGuidelineActions siteName={siteName} data={guidelineDialogData} />

                    {!isFeedBoard ? (
                      <div className={styles['post-info']}>
                        <div className={styles['form-group']}>
                          {isPrefixSelectVisible ? (
                            <div ref={observeSubjectSelectWidth} className={styles['form-select']}>
                              <Select
                                displayEmpty
                                value={selectedPrefixId}
                                onChange={(event: SelectChangeEvent) => setSelectedPrefixId(event.target.value)}
                                className={styles['MuiInputBase-root']}
                              >
                                <MenuItem value="">말머리 선택</MenuItem>
                                {prefixList.map((prefix) => (
                                  <MenuItem key={prefix.id} value={prefix.id}>
                                    {prefix.prefix_label}
                                  </MenuItem>
                                ))}
                              </Select>
                            </div>
                          ) : null}

                          {isSeriesSelectVisible ? (
                            <div ref={observeSubjectSelectWidth} className={styles['form-select']}>
                              <Select
                                displayEmpty
                                value={selectedSeriesKey}
                                onChange={(event: SelectChangeEvent) => setSelectedSeriesKey(event.target.value)}
                                className={styles['MuiInputBase-root']}
                              >
                                {!initialSeriesKey ? <MenuItem value="">연재 선택</MenuItem> : null}
                                {openSeriesList.map((seriesItem) => (
                                  <MenuItem key={seriesItem.id} value={seriesItem.series_key}>
                                    {seriesItem.series_label}
                                  </MenuItem>
                                ))}
                              </Select>
                            </div>
                          ) : null}

                          <div className={styles['form-control']}>
                            <input
                              type="text"
                              value={subject}
                              required={!isFeedBoard}
                              placeholder="제목을 입력해 주세요"
                              style={{ paddingLeft: subjectPaddingLeft }}
                              className={hasWordingViolation('subject') ? styles['wording-error'] : undefined}
                              aria-invalid={hasWordingViolation('subject')}
                              onChange={(event) => {
                                setSubject(event.currentTarget.value);
                              }}
                            />
                          </div>
                        </div>
                        {hasWordingViolation('subject') ? (
                          <p className="alert error" role="alert">
                            <ErrorOutlineRoundedIcon />
                            <span>혐오 표현이 여전히 존재합니다.</span>
                          </p>
                        ) : null}
                      </div>
                    ) : null}

                    {isGalleryBoard ? (
                      <div className={styles['post-info']}>
                        <div className={styles['form-group']}>
                          <div className={styles['form-control']}>
                            <input
                              type="text"
                              value={summary}
                              placeholder="부제목을 입력해 해주세요"
                              style={{ paddingLeft: 12 }}
                              className={hasWordingViolation('summary') ? styles['wording-error'] : undefined}
                              aria-invalid={hasWordingViolation('summary')}
                              onChange={(event) => {
                                setSummary(event.currentTarget.value);
                              }}
                            />
                          </div>
                        </div>
                        {hasWordingViolation('summary') ? (
                          <p className="alert error" role="alert">
                            <ErrorOutlineRoundedIcon />
                            <span>혐오 표현이 여전히 존재합니다.</span>
                          </p>
                        ) : null}
                      </div>
                    ) : null}

                    {isYoutubeBoard ? (
                      <div className={`${styles['post-info']} ${styles['post-row']}`}>
                        <input id="youtube-id" type="hidden" value={youtubeId} />
                        <div className={styles['form-group']}>
                          <div className={styles['form-control']}>
                            <input
                              id="youtube-url"
                              type="text"
                              value={youtubeUrl}
                              required={isYoutubeBoard}
                              placeholder="유튜브 영상 주소를 입력해주세요"
                              style={{ paddingLeft: 12 }}
                              onChange={(event) => handleYoutubeUrlChange(event.currentTarget.value)}
                            />
                          </div>
                        </div>
                        <div className={styles['form-group']}>
                          <label htmlFor="youtube-created-at">유튜브 업로드 날짜</label>
                          <div className={styles['form-control']}>
                            <LocalizationProvider dateAdapter={AdapterDateFns} adapterLocale={ko}>
                              <DatePicker
                                value={parseDateValue(youtubeCreatedAt)}
                                onChange={(value) => setYoutubeCreatedAt(formatDateValue(value))}
                                className={styles['MuiFormControl-root']}
                                format="yyyy년 MM월 dd일"
                                slotProps={{
                                  textField: {
                                    fullWidth: true,
                                    size: 'small',
                                  },
                                }}
                              />
                            </LocalizationProvider>
                          </div>
                        </div>
                      </div>
                    ) : null}

                    <div className={styles['post-options']}>
                      {!isFeedBoard ? (
                        <div className={styles.image}>
                          <button
                            type="button"
                            onClick={openThumbnailDialog}
                            className={hasThumbnailImage ? styles.enabled : undefined}
                          >
                            {hasThumbnailImage ? <CropOriginalRoundedIcon /> : <CropOriginalOutlinedIcon />}
                            <span>썸네일 이미지</span>
                          </button>
                        </div>
                      ) : null}

                      {isGalleryBoard || isFeedBoard ? (
                        <div className={styles.image}>
                          <button
                            type="button"
                            onClick={openGalleryDialog}
                            className={hasGalleryImages ? styles.enabled : undefined}
                          >
                            {hasGalleryImages ? <CollectionsRoundedIcon /> : <CollectionsOutlinedIcon />}
                            <span>갤러리 이미지</span>
                          </button>
                        </div>
                      ) : null}

                      {canUsePollAndDraw ? (
                        <div className={styles.image}>
                          <button
                            type="button"
                            onClick={openPollDialog}
                            className={isPollEnabled ? styles.enabled : undefined}
                          >
                            {isPollEnabled ? <HowToVoteRoundedIcon /> : <HowToVoteOutlinedIcon />}
                            <span>투표</span>
                          </button>
                        </div>
                      ) : null}

                      {canUsePollAndDraw ? (
                        <div className={styles.image}>
                          <button
                            type="button"
                            onClick={openDrawDialog}
                            className={isDrawEnabled ? styles.enabled : undefined}
                          >
                            {isDrawEnabled ? <Inventory2RoundedIcon /> : <Inventory2OutlinedIcon />}
                            <span>추첨 이벤트</span>
                          </button>
                        </div>
                      ) : null}
                    </div>
                  </>
                ) : null}
              </div>

              {isLoadingBoardMeta ? null : board ? (
                <>
                  {isFeedBoard ? (
                    <div className="paper paper-p0">
                      <textarea
                        className={`${styles['content-simple']} ${styles['content-simple-feed-edit']} ${hasWordingViolation('contentSimple') ? styles['wording-error'] : ''}`}
                        value={contentSimple}
                        required={isFeedBoard}
                        placeholder="당신의 이야기에 모두가 귀 기울이고 있습니다..."
                        aria-invalid={hasWordingViolation('contentSimple')}
                        onChange={(event) => {
                          setContentSimple(event.currentTarget.value);
                        }}
                      />
                      {hasWordingViolation('contentSimple') ? (
                        <p className="alert error" role="alert">
                          <ErrorOutlineRoundedIcon />
                          <span>혐오 표현이 여전히 존재합니다.</span>
                        </p>
                      ) : null}
                    </div>
                  ) : null}

                  {isYoutubeBoard ? (
                    <>
                      <YoutubePreview
                        validationResult={youtubeValidationResult}
                        onTimestampAdd={handleYoutubeTimestampAdd}
                      />
                      <div className="paper paper-p0">
                        <textarea
                          ref={youtubeSummaryReference}
                          className={`${styles['content-simple']} ${styles['content-simple-youtube-edit']} ${hasWordingViolation('summary') ? styles['wording-error'] : ''}`}
                          value={summary}
                          required={isYoutubeBoard}
                          placeholder="영상설명을 간단히 입력해주세요"
                          aria-invalid={hasWordingViolation('summary')}
                          onChange={(event) => {
                            setSummary(event.currentTarget.value);
                          }}
                        />
                      </div>
                      {hasWordingViolation('summary') ? (
                        <p className="alert error" role="alert">
                          <ErrorOutlineRoundedIcon />
                          <span>혐오 표현이 여전히 존재합니다.</span>
                        </p>
                      ) : null}
                    </>
                  ) : null}

                  {canRegisterPaidPreview ? (
                    <>
                      <div className="paper">
                        <header className={styles['content-header']}>
                          <h3>
                            <strong>미리보기</strong>
                          </h3>
                          <p>연재 구독하지 않은 독자에게 보여줄 내용을 작성해주세요.</p>
                        </header>
                      </div>
                      <div className={styles.form}>
                        <fieldset>
                          <div className={`${styles.editor} service-editor`}>
                            <ToastEditor
                              mapEnabled
                              footnoteEnabled={!isCommunity}
                              key={`paid-preview-${selectedSeriesKey}`}
                              initialValue={paidPreviewHtml}
                              initialMarkdown={paidPreviewMarkdown}
                              initialEditType="wysiwyg"
                              themeMode={theme.palette.mode === 'dark' ? 'dark' : 'light'}
                              fontFamilyEnabled={isCommunity}
                              markdownStatus={markdownStatus}
                              hideModeSwitch
                              onHtmlChange={(value) => {
                                setPaidPreviewHtml(value);
                              }}
                              onMarkdownChange={(value) => {
                                setPaidPreviewMarkdown(value);
                              }}
                              onUploadImage={handleUploadEditorImage}
                            />
                          </div>
                          {hasWordingViolation('previewHtml') || hasWordingViolation('previewMarkdown') ? (
                            <p className="alert error" role="alert">
                              <ErrorOutlineRoundedIcon />
                              <span>혐오 표현이 여전히 존재합니다.</span>
                            </p>
                          ) : null}
                        </fieldset>
                      </div>
                      <div className="paper">
                        <header className={styles['content-header']}>
                          <h3>
                            <strong>본문작성</strong>
                          </h3>
                          <p>연재를 구독한 독자에게 보여줄 본문 내용을 작성해주세요.</p>
                        </header>
                      </div>
                    </>
                  ) : null}

                  {isBasicBoard || isGalleryBoard ? (
                    <>
                      <div
                        className={`${styles.editor} ${isBasicBoard ? styles['editor-basic-edit'] : styles['editor-gallery-edit']} service-editor`}
                      >
                        <ToastEditor
                          mapEnabled
                          footnoteEnabled={!isCommunity}
                          initialValue={contentHtml}
                          initialMarkdown={contentMarkdown}
                          initialEditType="wysiwyg"
                          themeMode={theme.palette.mode === 'dark' ? 'dark' : 'light'}
                          fontFamilyEnabled={isCommunity}
                          markdownStatus={markdownStatus}
                          hideModeSwitch
                          onHtmlChange={(value) => {
                            setContentHtml(value);
                          }}
                          onMarkdownChange={(value) => {
                            setContentMarkdown(value);
                          }}
                          onUploadImage={handleUploadEditorImage}
                        />
                      </div>
                      {hasWordingViolation('contentHtml') || hasWordingViolation('contentMarkdown') ? (
                        <p className="alert error" role="alert">
                          <ErrorOutlineRoundedIcon />
                          <span>혐오 표현이 여전히 존재합니다.</span>
                        </p>
                      ) : null}
                    </>
                  ) : null}

                  {isBasicBoard ? (
                    <div className="paper">
                      <PostAttachmentUploader
                        boardName={boardName}
                        disabled={isSubmittingDraft || isSubmittingPublish}
                        onChange={setAttachments}
                        onUploadStateChange={setHasIncompleteAttachmentUpload}
                        siteName={siteName}
                        value={attachments}
                      />
                    </div>
                  ) : null}

                  <div className="paper">
                    <div className={styles['post-option']}>
                      <FormGroup row>
                        <FormControlLabel
                          label="댓글 허용"
                          control={
                            <IOSSwitch
                              sx={{ m: 1 }}
                              checked={isComment}
                              onChange={(event: ChangeEvent<HTMLInputElement>) => setIsComment(event.target.checked)}
                            />
                          }
                        />
                        {canSetSubscriptionCommentPublic ? (
                          <>
                            <Divider orientation="vertical" variant="middle" flexItem sx={{ mr: 2 }} />
                            <FormControlLabel
                              label="구독하지 않은 사람에게도 댓글 공개"
                              control={
                                <IOSSwitch
                                  sx={{ m: 1 }}
                                  checked={isSubscriptionCommentPublic}
                                  onChange={(event: ChangeEvent<HTMLInputElement>) =>
                                    setIsSubscriptionCommentPublic(event.target.checked)
                                  }
                                />
                              }
                            />
                          </>
                        ) : null}
                        {canPinPost ? (
                          <>
                            <Divider orientation="vertical" variant="middle" flexItem sx={{ mr: 2 }} />
                            <FormControlLabel
                              label="상단고정글 등록"
                              control={
                                <IOSSwitch
                                  sx={{ m: 1 }}
                                  checked={isPin}
                                  onChange={(event: ChangeEvent<HTMLInputElement>) => setIsPin(event.target.checked)}
                                />
                              }
                            />
                          </>
                        ) : null}
                        {isBlogPost && canRecommendPost ? (
                          <>
                            <Divider orientation="vertical" variant="middle" flexItem sx={{ mr: 2 }} />
                            <FormControlLabel
                              label="추천 게시물 등록"
                              control={
                                <IOSSwitch
                                  sx={{ m: 1 }}
                                  checked={isRecommended}
                                  onChange={(event: ChangeEvent<HTMLInputElement>) =>
                                    setIsRecommended(event.target.checked)
                                  }
                                />
                              }
                            />
                          </>
                        ) : null}
                      </FormGroup>
                    </div>
                  </div>
                </>
              ) : null}

              {errorMessage ? <div className="paper paper-error">{errorMessage}</div> : null}
              <div className={styles['button-group']}>
                {isMobile ? (
                  <div className={`${styles['button-top']} ${styles['button-back']}`}>
                    <a href={`/${siteName}/${boardName}/${contentId}`} className={`${styles.button} button`}>
                      취소
                    </a>
                  </div>
                ) : (
                  <a href={`/${siteName}/${boardName}/${contentId}`} className={`${styles.link} link`}>
                    취소
                  </a>
                )}
                {isMobile ? (
                  <div className={`${styles['button-top']} ${styles['button-action']}`}>
                    {publishedStatus === 'draft' ? (
                      <button
                        type="button"
                        className={`${styles.button} button`}
                        disabled={isSubmittingDraft || isSubmittingPublish || hasIncompleteAttachmentUpload}
                        onClick={(event) => void handleSubmit('draft', event as unknown as FormSubmitEvent)}
                      >
                        {isSubmittingDraft ? <LoadingIndicator size={20} /> : null}
                        임시 저장
                      </button>
                    ) : null}
                    <button
                      type="submit"
                      disabled={
                        isSubmittingDraft ||
                        isSubmittingPublish ||
                        hasIncompleteAttachmentUpload ||
                        (publishedStatus === 'published' && !hasPostChanges)
                      }
                      className={`${styles.button} button`}
                    >
                      {isSubmittingPublish ? <LoadingIndicator size={20} /> : null}
                      저장
                    </button>
                  </div>
                ) : (
                  <>
                    {publishedStatus === 'draft' ? (
                      <button
                        type="button"
                        className={`${styles.button} button`}
                        disabled={isSubmittingDraft || isSubmittingPublish || hasIncompleteAttachmentUpload}
                        onClick={(event) => void handleSubmit('draft', event as unknown as FormSubmitEvent)}
                      >
                        {isSubmittingDraft ? <LoadingIndicator size={20} /> : null}
                        임시 저장
                      </button>
                    ) : null}
                    <button
                      type="submit"
                      disabled={
                        isSubmittingDraft ||
                        isSubmittingPublish ||
                        hasIncompleteAttachmentUpload ||
                        (publishedStatus === 'published' && !hasPostChanges)
                      }
                      className={`${styles.submit} button`}
                    >
                      {isSubmittingPublish ? <LoadingIndicator size={20} /> : null}
                      저장
                    </button>
                  </>
                )}
              </div>
            </fieldset>
          </form>

          {isMobile ? (
            <Drawer
              anchor="bottom"
              open={thumbnailDialogOpen}
              onClose={closeThumbnailDialog}
              className={`VhiDrawer-bottom VhiDrawer-bottom-service ${styles['thumbnail-dialog']}`}
              slotProps={{ paper: { 'aria-labelledby': 'board-name-content-id-edit-drawer-title' } }}
            >
              <h2 id="board-name-content-id-edit-drawer-title">썸네일 이미지 업로드</h2>
              <Tooltip title="닫기">
                <button className="close-button" onClick={closeThumbnailDialog}>
                  <CloseRoundedIcon />
                </button>
              </Tooltip>
              <div className={`VhiDrawer-bottom-content ${styles['thumbnail-dialog-content']}`}>
                {thumbnailDialogMessage ? (
                  <DialogContentText className={styles['thumbnail-dialog-message']}>
                    {thumbnailDialogMessage}
                  </DialogContentText>
                ) : null}

                <div className={styles['thumbnail-uploader']}>
                  <button
                    type="button"
                    onClick={() => thumbnailDialogInputReference.current?.click()}
                    className={styles['thumbnail-upload-button']}
                  >
                    <span>이미지를 선택해주세요</span>
                    <CropOriginalOutlinedIcon />
                  </button>

                  <input
                    ref={thumbnailDialogInputReference}
                    type="file"
                    accept="image/png,image/jpeg,image/webp"
                    className={styles['thumbnail-file-input']}
                    onChange={handleThumbnailDialogFileChange}
                  />
                </div>

                {thumbnailDialogPreviewUrl ? (
                  <div className={styles['thumbnail-dialog-preview']}>
                    <img src={thumbnailDialogPreviewUrl} alt="" />
                  </div>
                ) : null}
              </div>
              <div className="drawer-dialog-actions">
                <button type="button" onClick={closeThumbnailDialog} className="cancel-button">
                  취소
                </button>
                <button type="button" onClick={applyThumbnailDialogImage} disabled={!thumbnailDialogFile}>
                  이미지 업로드
                </button>
              </div>
            </Drawer>
          ) : (
            <Dialog
              open={thumbnailDialogOpen}
              onClose={closeThumbnailDialog}
              className={`vh-dialog vh-alert-dialog ${styles['thumbnail-dialog']}`}
            >
              <DialogTitle>썸네일 이미지 업로드</DialogTitle>
              <Tooltip title="닫기">
                <button type="button" className="close-button" onClick={closeThumbnailDialog}>
                  <CloseRoundedIcon />
                </button>
              </Tooltip>
              <DialogContent className={styles['thumbnail-dialog-content']}>
                {thumbnailDialogMessage ? (
                  <DialogContentText className={styles['thumbnail-dialog-message']}>
                    {thumbnailDialogMessage}
                  </DialogContentText>
                ) : null}

                <div className={styles['thumbnail-uploader']}>
                  <button
                    type="button"
                    onClick={() => thumbnailDialogInputReference.current?.click()}
                    className={styles['thumbnail-upload-button']}
                  >
                    <span>이미지를 선택해주세요</span>
                    <CropOriginalOutlinedIcon />
                  </button>

                  <input
                    ref={thumbnailDialogInputReference}
                    type="file"
                    accept="image/png,image/jpeg,image/webp"
                    className={styles['thumbnail-file-input']}
                    onChange={handleThumbnailDialogFileChange}
                  />
                </div>

                {thumbnailDialogPreviewUrl ? (
                  <div className={styles['thumbnail-dialog-preview']}>
                    <img src={thumbnailDialogPreviewUrl} alt="" />
                  </div>
                ) : null}
              </DialogContent>
              <DialogActions>
                <button type="button" onClick={closeThumbnailDialog} className="cancel-button">
                  취소
                </button>
                <button type="button" onClick={applyThumbnailDialogImage} disabled={!thumbnailDialogFile}>
                  이미지 업로드
                </button>
              </DialogActions>
            </Dialog>
          )}

          <PopupMessage
            open={galleryMinimumWarningOpen}
            message="2개 이상의 이미지를 필수로 등록하셔야 합니다."
            kind="error"
            onClose={() => setGalleryMinimumWarningOpen(false)}
          />

          {isMobile ? (
            <Drawer
              anchor="bottom"
              open={galleryDialogOpen}
              onClose={closeGalleryDialog}
              className={`VhiDrawer-bottom VhiDrawer-bottom-service ${styles['thumbnail-dialog']}`}
              slotProps={{ paper: { 'aria-labelledby': 'board-name-content-id-edit-drawer-title-2' } }}
            >
              <h2 id="board-name-content-id-edit-drawer-title-2">갤러리 이미지 업로드</h2>
              <Tooltip title="닫기">
                <button className="close-button" onClick={closeGalleryDialog}>
                  <CloseRoundedIcon />
                </button>
              </Tooltip>
              <div className={`VhiDrawer-bottom-content ${styles['thumbnail-dialog-content']}`}>
                {galleryDialogMessage ? (
                  <DialogContentText className={styles['thumbnail-dialog-message']}>
                    {galleryDialogMessage}
                  </DialogContentText>
                ) : null}

                <div className={styles['thumbnail-uploader']}>
                  <button
                    type="button"
                    onClick={() => galleryDialogInputReference.current?.click()}
                    className={styles['thumbnail-upload-button']}
                  >
                    <span>{`이미지 추가 ${galleryDialogImageCount}/${MAX_GALLERY_IMAGE_COUNT}`}</span>
                    <CollectionsOutlinedIcon />
                  </button>

                  <input
                    ref={galleryDialogInputReference}
                    type="file"
                    accept="image/png,image/jpeg,image/webp"
                    multiple
                    className={styles['thumbnail-file-input']}
                    onChange={handleGalleryDialogFileChange}
                  />
                </div>

                {galleryDialogImages.length > 0 || galleryDialogBlobImages.length > 0 ? (
                  <div className={styles['gallery-dialog-preview']}>
                    {[...galleryDialogBlobImages, ...galleryDialogImages].map((image) => {
                      if ('file' in image) {
                        return (
                          <div key={image.id} className={styles['gallery-dialog-preview-image']}>
                            <Tooltip title="이미지 삭제">
                              <button
                                type="button"
                                onClick={() => removeGalleryDialogBlobImage(image.id)}
                                className={styles['gallery-dialog-remove-button']}
                              >
                                <CloseRoundedIcon />
                              </button>
                            </Tooltip>
                            <img src={image.previewUrl} alt="" />
                          </div>
                        );
                      }

                      return (
                        <div key={image.path} className={styles['gallery-dialog-preview-image']}>
                          <Tooltip title="이미지 삭제">
                            <button
                              type="button"
                              onClick={() => removeGalleryDialogServerImage(image.path)}
                              className={styles['gallery-dialog-remove-button']}
                            >
                              <CloseRoundedIcon />
                            </button>
                          </Tooltip>
                          <OptimizedImage
                            src={image.url}
                            width={image.width}
                            height={image.height}
                            sizes="(max-width: 600px) 33vw, 200px"
                          />
                        </div>
                      );
                    })}
                  </div>
                ) : null}
              </div>
              <div className="drawer-dialog-actions">
                <button type="button" onClick={closeGalleryDialog} className="cancel-button">
                  취소
                </button>
                <button type="button" onClick={applyGalleryDialogImages}>
                  이미지 업로드
                </button>
              </div>
            </Drawer>
          ) : (
            <Dialog
              open={galleryDialogOpen}
              onClose={closeGalleryDialog}
              className={`vh-dialog vh-alert-dialog ${styles['thumbnail-dialog']}`}
            >
              <DialogTitle>갤러리 이미지 업로드</DialogTitle>
              <Tooltip title="닫기">
                <button type="button" className="close-button" onClick={closeGalleryDialog}>
                  <CloseRoundedIcon />
                </button>
              </Tooltip>
              <DialogContent className={styles['thumbnail-dialog-content']}>
                {galleryDialogMessage ? (
                  <DialogContentText className={styles['thumbnail-dialog-message']}>
                    {galleryDialogMessage}
                  </DialogContentText>
                ) : null}

                <div className={styles['thumbnail-uploader']}>
                  <button
                    type="button"
                    onClick={() => galleryDialogInputReference.current?.click()}
                    className={styles['thumbnail-upload-button']}
                  >
                    <span>{`이미지 추가 ${galleryDialogImageCount}/${MAX_GALLERY_IMAGE_COUNT}`}</span>
                    <CollectionsOutlinedIcon />
                  </button>

                  <input
                    ref={galleryDialogInputReference}
                    type="file"
                    accept="image/png,image/jpeg,image/webp"
                    multiple
                    className={styles['thumbnail-file-input']}
                    onChange={handleGalleryDialogFileChange}
                  />
                </div>

                {galleryDialogImages.length > 0 || galleryDialogBlobImages.length > 0 ? (
                  <div className={styles['gallery-dialog-preview']}>
                    {[...galleryDialogBlobImages, ...galleryDialogImages].map((image) => {
                      if ('file' in image) {
                        return (
                          <div key={image.id} className={styles['gallery-dialog-preview-image']}>
                            <Tooltip title="이미지 삭제">
                              <button
                                type="button"
                                onClick={() => removeGalleryDialogBlobImage(image.id)}
                                className={styles['gallery-dialog-remove-button']}
                              >
                                <CloseRoundedIcon />
                              </button>
                            </Tooltip>
                            <img src={image.previewUrl} alt="" />
                          </div>
                        );
                      }

                      return (
                        <div key={image.path} className={styles['gallery-dialog-preview-image']}>
                          <Tooltip title="이미지 삭제">
                            <button
                              type="button"
                              onClick={() => removeGalleryDialogServerImage(image.path)}
                              className={styles['gallery-dialog-remove-button']}
                            >
                              <CloseRoundedIcon />
                            </button>
                          </Tooltip>
                          <OptimizedImage
                            src={image.url}
                            width={image.width}
                            height={image.height}
                            sizes="(max-width: 600px) 33vw, 200px"
                          />
                        </div>
                      );
                    })}
                  </div>
                ) : null}
              </DialogContent>
              <DialogActions>
                <button type="button" onClick={closeGalleryDialog} className="cancel-button">
                  취소
                </button>
                <button type="button" onClick={applyGalleryDialogImages}>
                  이미지 업로드
                </button>
              </DialogActions>
            </Dialog>
          )}

          {isMobile ? (
            <Drawer
              anchor="bottom"
              open={pollDialogOpen}
              onClose={closePollDialog}
              className={`VhiDrawer-bottom VhiDrawer-bottom-service ${styles['poll-dialog']}`}
              slotProps={{ paper: { 'aria-labelledby': 'board-name-content-id-edit-drawer-title-3' } }}
            >
              <h2 id="board-name-content-id-edit-drawer-title-3">투표 설정</h2>
              <Tooltip title="닫기">
                <button className="close-button" onClick={closePollDialog}>
                  <CloseRoundedIcon />
                </button>
              </Tooltip>
              <div className={`VhiDrawer-bottom-content ${styles['poll-dialog-content']}`}>
                {pollDialogMessage && !wordingViolationFields.some((field) => field.startsWith('poll')) ? (
                  <p className="alert error" role="alert">
                    <ErrorOutlineRoundedIcon />
                    <span>{pollDialogMessage}</span>
                  </p>
                ) : null}

                <div className={styles['form-group']}>
                  <div className={styles['form-control']}>
                    <input
                      type="text"
                      value={pollDialog.question}
                      placeholder="투표 질문을 입력해주세요"
                      className={hasWordingViolation('pollQuestion') ? styles['wording-error'] : undefined}
                      aria-invalid={hasWordingViolation('pollQuestion')}
                      onChange={(event) => {
                        const nextQuestion = event.currentTarget.value;

                        setPollDialog((previousPoll) => ({
                          ...previousPoll,
                          question: nextQuestion,
                        }));
                      }}
                    />
                  </div>
                  <FormControlLabel
                    label="항목에 이미지 등록"
                    className="vh-checkbox"
                    control={
                      <Checkbox
                        checked={pollDialog.useOptionThumbnail}
                        onChange={(event) =>
                          setPollDialog((previousPoll) => ({
                            ...previousPoll,
                            useOptionThumbnail: event.target.checked,
                          }))
                        }
                      />
                    }
                  />
                </div>
                {hasWordingViolation('pollQuestion') ? (
                  <p className="alert error" role="alert">
                    <ErrorOutlineRoundedIcon />
                    <span>혐오 표현이 여전히 존재합니다.</span>
                  </p>
                ) : null}

                <div className={styles['poll-options']}>
                  {pollDialog.options.map((option, index) => (
                    <div key={index}>
                      <div className={styles['poll-option']}>
                        <label htmlFor={`poll-option-${index}`}>{index + 1}</label>
                        <div className={styles['form-control']}>
                          <input
                            id={`poll-option-${index}`}
                            placeholder="항목을 입력해주세요"
                            type="text"
                            value={option.label}
                            className={hasWordingViolation(`pollOption${index}`) ? styles['wording-error'] : undefined}
                            aria-invalid={hasWordingViolation(`pollOption${index}`)}
                            onChange={(event) => {
                              updatePollDialogOptionLabel(index, event.currentTarget.value);
                            }}
                          />
                        </div>
                        {pollDialog.useOptionThumbnail ? (
                          <div className={styles['poll-option-image']}>
                            {option.imagePreviewUrl || option.imageUrl ? (
                              <div className={styles['poll-option-image-preview']}>
                                <button type="button" onClick={() => removePollOptionImage(index)}>
                                  <CloseRoundedIcon />
                                </button>
                                <OptimizedImage
                                  src={option.imagePreviewUrl || option.imageUrl}
                                  width={option.imageWidth}
                                  height={option.imageHeight}
                                  sizes="72px"
                                />
                              </div>
                            ) : (
                              <div className={styles['poll-option-image-upload']}>
                                <button type="button">
                                  <label htmlFor={`poll-option-image-${index}`} aria-label="이미지 선택">
                                    <InsertPhotoOutlinedIcon />
                                  </label>
                                </button>
                                <input
                                  id={`poll-option-image-${index}`}
                                  type="file"
                                  accept="image/png,image/jpeg,image/webp"
                                  onChange={(event) => handlePollOptionImageChange(index, event)}
                                />
                              </div>
                            )}
                          </div>
                        ) : null}
                      </div>
                      {hasWordingViolation(`pollOption${index}`) ? (
                        <p className="alert error" role="alert">
                          <ErrorOutlineRoundedIcon />
                          <span>혐오 표현이 여전히 존재합니다.</span>
                        </p>
                      ) : null}
                    </div>
                  ))}
                </div>

                <FormControl className={`${styles['poll-end-type']} vh-form-control`}>
                  <FormLabel id="poll-anonymity-label">투표 방식</FormLabel>
                  <RadioGroup
                    row
                    className="vh-radio"
                    aria-labelledby="poll-anonymity-label"
                    value={pollDialog.anonymity}
                    onChange={(event) =>
                      setPollDialog((previousPoll) => ({
                        ...previousPoll,
                        anonymity: event.target.value as PollAnonymity,
                      }))
                    }
                  >
                    <FormControlLabel value="anonymous" control={<Radio />} label="무기명" />
                    <FormControlLabel value="named" control={<Radio />} label="기명" />
                  </RadioGroup>
                </FormControl>

                <FormControl className={`${styles['poll-end-type']} vh-form-control`}>
                  <FormLabel id="poll-end-type-label">투표 마감 설정</FormLabel>
                  <RadioGroup
                    row
                    className="vh-radio"
                    aria-labelledby="poll-end-type-label"
                    value={pollDialog.endType}
                    onChange={(event) =>
                      setPollDialog((previousPoll) => ({
                        ...previousPoll,
                        endType: event.target.value as PollEndType,
                      }))
                    }
                  >
                    <FormControlLabel value="absolute" control={<Radio />} label="절대 시간 설정" />
                    <FormControlLabel value="relative" control={<Radio />} label="상대 시간 설정" />
                  </RadioGroup>
                </FormControl>

                {pollDialog.endType === 'absolute' ? (
                  <div className={`${styles['poll-setting-end']} ${styles['poll-absolute-end']}`}>
                    <LocalizationProvider dateAdapter={AdapterDateFns} adapterLocale={ko}>
                      <DateTimePicker
                        value={pollDialog.absoluteEndAt}
                        onChange={(value) =>
                          setPollDialog((previousPoll) => ({
                            ...previousPoll,
                            absoluteEndAt: value,
                          }))
                        }
                        ampm={false}
                        views={['year', 'month', 'day', 'hours', 'minutes']}
                        format="yyyy년 MM월 dd일 hh시 m분"
                        slotProps={{
                          textField: {
                            fullWidth: true,
                            size: 'small',
                          },
                        }}
                      />
                    </LocalizationProvider>
                    <span>에 종료</span>
                  </div>
                ) : null}

                {pollDialog.endType === 'relative' ? (
                  <div className={`${styles['poll-setting-end']} ${styles['poll-relative-end']} vh-form-control`}>
                    <Select
                      value={String(pollDialog.relativeDays)}
                      onChange={(event: SelectChangeEvent) =>
                        setPollDialog((previousPoll) => ({
                          ...previousPoll,
                          relativeDays: Number(event.target.value),
                        }))
                      }
                      size="small"
                    >
                      {Array.from({ length: 8 }, (_, index) => (
                        <MenuItem key={index} value={String(index)}>
                          {index}일
                        </MenuItem>
                      ))}
                    </Select>

                    <LocalizationProvider dateAdapter={AdapterDateFns} adapterLocale={ko}>
                      <TimePicker
                        value={pollDialog.relativeTime}
                        className={styles['poll-relative-time-picker']}
                        onChange={(value) =>
                          setPollDialog((previousPoll) => ({
                            ...previousPoll,
                            relativeTime: value,
                          }))
                        }
                        ampm={false}
                        views={['hours', 'minutes']}
                        format="H시간 mm분"
                        slotProps={{
                          textField: {
                            size: 'small',
                          },
                        }}
                      />
                    </LocalizationProvider>
                    <span>후에 종료</span>
                  </div>
                ) : null}
              </div>
              <div className="drawer-dialog-actions">
                {isPollEnabled ? (
                  <button type="button" onClick={removePoll} className="danger-button">
                    투표 삭제
                  </button>
                ) : null}
                <button type="button" onClick={closePollDialog} className="cancel-button">
                  취소
                </button>
                <button type="button" onClick={applyPollDialog}>
                  이미지 업로드
                </button>
              </div>
            </Drawer>
          ) : (
            <Dialog
              open={pollDialogOpen}
              onClose={closePollDialog}
              fullWidth={true}
              maxWidth="sm"
              className={`vh-dialog vh-alert-dialog ${styles['poll-dialog']}`}
            >
              <DialogTitle>투표 설정</DialogTitle>
              <Tooltip title="닫기">
                <button type="button" className="close-button" onClick={closePollDialog}>
                  <CloseRoundedIcon />
                </button>
              </Tooltip>
              <DialogContent className={styles['poll-dialog-content']}>
                {pollDialogMessage && !wordingViolationFields.some((field) => field.startsWith('poll')) ? (
                  <p className="alert error" role="alert">
                    <ErrorOutlineRoundedIcon />
                    <span>{pollDialogMessage}</span>
                  </p>
                ) : null}

                <div className={styles['form-group']}>
                  <div className={styles['form-control']}>
                    <input
                      type="text"
                      value={pollDialog.question}
                      placeholder="투표 질문을 입력해주세요"
                      className={hasWordingViolation('pollQuestion') ? styles['wording-error'] : undefined}
                      aria-invalid={hasWordingViolation('pollQuestion')}
                      onChange={(event) => {
                        const nextQuestion = event.currentTarget.value;

                        setPollDialog((previousPoll) => ({
                          ...previousPoll,
                          question: nextQuestion,
                        }));
                      }}
                    />
                  </div>
                  <FormControlLabel
                    label="항목에 이미지 등록"
                    className="vh-checkbox"
                    control={
                      <Checkbox
                        checked={pollDialog.useOptionThumbnail}
                        onChange={(event) =>
                          setPollDialog((previousPoll) => ({
                            ...previousPoll,
                            useOptionThumbnail: event.target.checked,
                          }))
                        }
                      />
                    }
                  />
                </div>
                {hasWordingViolation('pollQuestion') ? (
                  <p className="alert error" role="alert">
                    <ErrorOutlineRoundedIcon />
                    <span>혐오 표현이 여전히 존재합니다.</span>
                  </p>
                ) : null}

                <div className={styles['poll-options']}>
                  {pollDialog.options.map((option, index) => (
                    <div key={index}>
                      <div className={styles['poll-option']}>
                        <label htmlFor={`poll-option-${index}`}>{index + 1}</label>
                        <div className={styles['form-control']}>
                          <input
                            id={`poll-option-${index}`}
                            placeholder="항목을 입력해주세요"
                            type="text"
                            value={option.label}
                            className={hasWordingViolation(`pollOption${index}`) ? styles['wording-error'] : undefined}
                            aria-invalid={hasWordingViolation(`pollOption${index}`)}
                            onChange={(event) => {
                              updatePollDialogOptionLabel(index, event.currentTarget.value);
                            }}
                          />
                        </div>
                        {pollDialog.useOptionThumbnail ? (
                          <div className={styles['poll-option-image']}>
                            {option.imagePreviewUrl || option.imageUrl ? (
                              <div className={styles['poll-option-image-preview']}>
                                <button type="button" onClick={() => removePollOptionImage(index)}>
                                  <CloseRoundedIcon />
                                </button>
                                <OptimizedImage
                                  src={option.imagePreviewUrl || option.imageUrl}
                                  width={option.imageWidth}
                                  height={option.imageHeight}
                                  sizes="72px"
                                />
                              </div>
                            ) : (
                              <div className={styles['poll-option-image-upload']}>
                                <button type="button">
                                  <label htmlFor={`poll-option-image-${index}`} aria-label="이미지 선택">
                                    <InsertPhotoOutlinedIcon />
                                  </label>
                                </button>
                                <input
                                  id={`poll-option-image-${index}`}
                                  type="file"
                                  accept="image/png,image/jpeg,image/webp"
                                  onChange={(event) => handlePollOptionImageChange(index, event)}
                                />
                              </div>
                            )}
                          </div>
                        ) : null}
                      </div>
                      {hasWordingViolation(`pollOption${index}`) ? (
                        <p className="alert error" role="alert">
                          <ErrorOutlineRoundedIcon />
                          <span>혐오 표현이 여전히 존재합니다.</span>
                        </p>
                      ) : null}
                    </div>
                  ))}
                </div>

                <FormControl className={`${styles['poll-end-type']} vh-form-control`}>
                  <FormLabel id="poll-anonymity-label">투표 방식</FormLabel>
                  <RadioGroup
                    row
                    className="vh-radio"
                    aria-labelledby="poll-anonymity-label"
                    value={pollDialog.anonymity}
                    onChange={(event) =>
                      setPollDialog((previousPoll) => ({
                        ...previousPoll,
                        anonymity: event.target.value as PollAnonymity,
                      }))
                    }
                  >
                    <FormControlLabel value="anonymous" control={<Radio />} label="무기명" />
                    <FormControlLabel value="named" control={<Radio />} label="기명" />
                  </RadioGroup>
                </FormControl>

                <FormControl className={`${styles['poll-end-type']} vh-form-control`}>
                  <FormLabel id="poll-end-type-label">투표 마감 설정</FormLabel>
                  <RadioGroup
                    row
                    className="vh-radio"
                    aria-labelledby="poll-end-type-label"
                    value={pollDialog.endType}
                    onChange={(event) =>
                      setPollDialog((previousPoll) => ({
                        ...previousPoll,
                        endType: event.target.value as PollEndType,
                      }))
                    }
                  >
                    <FormControlLabel value="absolute" control={<Radio />} label="절대 시간 설정" />
                    <FormControlLabel value="relative" control={<Radio />} label="상대 시간 설정" />
                  </RadioGroup>
                </FormControl>

                {pollDialog.endType === 'absolute' ? (
                  <div className={`${styles['poll-setting-end']} ${styles['poll-absolute-end']}`}>
                    <LocalizationProvider dateAdapter={AdapterDateFns} adapterLocale={ko}>
                      <DateTimePicker
                        value={pollDialog.absoluteEndAt}
                        onChange={(value) =>
                          setPollDialog((previousPoll) => ({
                            ...previousPoll,
                            absoluteEndAt: value,
                          }))
                        }
                        ampm={false}
                        views={['year', 'month', 'day', 'hours', 'minutes']}
                        format="yyyy년 MM월 dd일 hh시 m분"
                        slotProps={{
                          textField: {
                            fullWidth: true,
                            size: 'small',
                          },
                        }}
                      />
                    </LocalizationProvider>
                    <span>에 종료</span>
                  </div>
                ) : null}

                {pollDialog.endType === 'relative' ? (
                  <div className={`${styles['poll-setting-end']} ${styles['poll-relative-end']} vh-form-control`}>
                    <Select
                      value={String(pollDialog.relativeDays)}
                      onChange={(event: SelectChangeEvent) =>
                        setPollDialog((previousPoll) => ({
                          ...previousPoll,
                          relativeDays: Number(event.target.value),
                        }))
                      }
                      size="small"
                    >
                      {Array.from({ length: 8 }, (_, index) => (
                        <MenuItem key={index} value={String(index)}>
                          {index}일
                        </MenuItem>
                      ))}
                    </Select>

                    <LocalizationProvider dateAdapter={AdapterDateFns} adapterLocale={ko}>
                      <TimePicker
                        value={pollDialog.relativeTime}
                        className={styles['poll-relative-time-picker']}
                        onChange={(value) =>
                          setPollDialog((previousPoll) => ({
                            ...previousPoll,
                            relativeTime: value,
                          }))
                        }
                        ampm={false}
                        views={['hours', 'minutes']}
                        format="H시간 mm분"
                        slotProps={{
                          textField: {
                            size: 'small',
                          },
                        }}
                      />
                    </LocalizationProvider>
                    <span>후에 종료</span>
                  </div>
                ) : null}
              </DialogContent>
              <DialogActions>
                {isPollEnabled ? (
                  <button type="button" onClick={removePoll} className="danger-button">
                    투표 삭제
                  </button>
                ) : null}
                <button type="button" onClick={closePollDialog} className="cancel-button">
                  취소
                </button>
                <button type="button" onClick={applyPollDialog}>
                  투표 설정
                </button>
              </DialogActions>
            </Dialog>
          )}

          {isMobile ? (
            <Drawer
              anchor="bottom"
              open={drawDialogOpen}
              onClose={closeDrawDialog}
              className={`VhiDrawer-bottom VhiDrawer-bottom-service ${styles['draw-dialog']}`}
              slotProps={{ paper: { 'aria-labelledby': 'board-name-content-id-edit-drawer-title-4' } }}
            >
              <h2 id="board-name-content-id-edit-drawer-title-4">추첨 이벤트 설정</h2>
              <Tooltip title="추첨 이벤트 설정 닫기">
                <button className="close-button" onClick={closeDrawDialog}>
                  <CloseRoundedIcon />
                </button>
              </Tooltip>
              <div className={`VhiDrawer-bottom-content ${styles['draw-dialog-content']}`}>
                {drawDialogMessage ? <DialogContentText>{drawDialogMessage}</DialogContentText> : null}

                <FormControl className={`${styles['draw-end-at']} vh-form-control`}>
                  <FormLabel id="draw-type-label">추첨 방식</FormLabel>
                  <RadioGroup
                    row
                    className="vh-radio"
                    aria-labelledby="draw-type-label"
                    value={drawDialog.type}
                    onChange={(event) =>
                      setDrawDialog((previousDraw) => ({
                        ...previousDraw,
                        type: event.target.value as DrawType,
                        endsAt: event.target.value === 'first_come' ? null : previousDraw.endsAt,
                      }))
                    }
                  >
                    <FormControlLabel value="first_come" control={<Radio />} label="선착순" />
                    <FormControlLabel value="random" control={<Radio />} label="마감 후 무작위 추첨" />
                  </RadioGroup>
                </FormControl>

                <div className={`${styles['form-group']} vh-form-control`}>
                  <NumberField
                    label="당첨 인원수"
                    min={1}
                    value={drawDialog.limit}
                    size="small"
                    onValueChange={(value) =>
                      setDrawDialog((previousDraw) => ({
                        ...previousDraw,
                        limit: typeof value === 'number' && Number.isFinite(value) ? value : 1,
                      }))
                    }
                  />
                </div>

                {drawDialog.type === 'random' ? (
                  <div className={`${styles['draw-setting-end']} ${styles['draw-absolute-end']} vh-form-control`}>
                    <LocalizationProvider dateAdapter={AdapterDateFns} adapterLocale={ko}>
                      <DateTimePicker
                        value={drawDialog.endsAt}
                        onChange={(value) =>
                          setDrawDialog((previousDraw) => ({
                            ...previousDraw,
                            endsAt: value,
                          }))
                        }
                        ampm={false}
                        views={['year', 'month', 'day', 'hours', 'minutes']}
                        format="yyyy년 MM월 dd일 hh시 m분"
                        slotProps={{
                          textField: {
                            fullWidth: true,
                            size: 'small',
                          },
                        }}
                      />
                    </LocalizationProvider>
                    <span>에 마감</span>
                  </div>
                ) : null}
              </div>
              <div className={`drawer-dialog-actions ${isDrawEnabled ? 'complex-buttons' : undefined}`}>
                {isDrawEnabled ? (
                  <>
                    <button type="button" onClick={removeDraw} className="danger-button">
                      추첨 이벤트 삭제
                    </button>
                    <div className="complex-button">
                      <button type="button" onClick={closeDrawDialog} className="cancel-button">
                        취소
                      </button>
                      <button type="button" onClick={applyDrawDialog}>
                        추첨 이벤트 설정
                      </button>
                    </div>
                  </>
                ) : (
                  <>
                    <button type="button" onClick={closeDrawDialog} className="cancel-button">
                      취소
                    </button>
                    <button type="button" onClick={applyDrawDialog}>
                      추첨 이벤트 설정
                    </button>
                  </>
                )}
              </div>
            </Drawer>
          ) : (
            <Dialog
              open={drawDialogOpen}
              onClose={closeDrawDialog}
              fullWidth={true}
              maxWidth="sm"
              className={`vh-dialog vh-alert-dialog ${styles['draw-dialog']}`}
            >
              <DialogTitle>추첨 이벤트 설정</DialogTitle>
              <Tooltip title="닫기">
                <button type="button" className="close-button" onClick={closeDrawDialog}>
                  <CloseRoundedIcon />
                </button>
              </Tooltip>
              <DialogContent className={styles['draw-dialog-content']}>
                {drawDialogMessage ? <DialogContentText>{drawDialogMessage}</DialogContentText> : null}

                <FormControl className={`${styles['draw-end-at']} vh-form-control`}>
                  <FormLabel id="draw-type-label">추첨 방식</FormLabel>
                  <RadioGroup
                    row
                    className="vh-radio"
                    aria-labelledby="draw-type-label"
                    value={drawDialog.type}
                    onChange={(event) =>
                      setDrawDialog((previousDraw) => ({
                        ...previousDraw,
                        type: event.target.value as DrawType,
                        endsAt: event.target.value === 'first_come' ? null : previousDraw.endsAt,
                      }))
                    }
                  >
                    <FormControlLabel value="first_come" control={<Radio />} label="선착순" />
                    <FormControlLabel value="random" control={<Radio />} label="마감 후 무작위 추첨" />
                  </RadioGroup>
                </FormControl>

                <div className={`${styles['form-group']} vh-form-control`}>
                  <NumberField
                    label="당첨 인원수"
                    min={1}
                    value={drawDialog.limit}
                    size="small"
                    onValueChange={(value) =>
                      setDrawDialog((previousDraw) => ({
                        ...previousDraw,
                        limit: typeof value === 'number' && Number.isFinite(value) ? value : 1,
                      }))
                    }
                  />
                </div>

                {drawDialog.type === 'random' ? (
                  <div className={`${styles['draw-setting-end']} ${styles['draw-absolute-end']} vh-form-control`}>
                    <LocalizationProvider dateAdapter={AdapterDateFns} adapterLocale={ko}>
                      <DateTimePicker
                        value={drawDialog.endsAt}
                        onChange={(value) =>
                          setDrawDialog((previousDraw) => ({
                            ...previousDraw,
                            endsAt: value,
                          }))
                        }
                        ampm={false}
                        views={['year', 'month', 'day', 'hours', 'minutes']}
                        format="yyyy년 MM월 dd일 hh시 m분"
                        slotProps={{
                          textField: {
                            fullWidth: true,
                            size: 'small',
                          },
                        }}
                      />
                    </LocalizationProvider>
                    <span>에 마감</span>
                  </div>
                ) : null}
              </DialogContent>
              <DialogActions className={isDrawEnabled ? 'complex-buttons' : undefined}>
                {isDrawEnabled ? (
                  <>
                    <button type="button" onClick={removeDraw} className="danger-button">
                      추첨 이벤트 삭제
                    </button>
                    <div className="complex-button">
                      <button type="button" onClick={closeDrawDialog} className="cancel-button">
                        취소
                      </button>
                      <button type="button" onClick={applyDrawDialog}>
                        추첨 이벤트 설정
                      </button>
                    </div>
                  </>
                ) : (
                  <>
                    <button type="button" onClick={closeDrawDialog} className="cancel-button">
                      취소
                    </button>
                    <button type="button" onClick={applyDrawDialog}>
                      추첨 이벤트 설정
                    </button>
                  </>
                )}
              </DialogActions>
            </Dialog>
          )}

          {isMobile ? (
            <Drawer
              anchor="bottom"
              open={accessDialog.open}
              onClose={accessDialog.onCancel}
              className={`VhiDrawer-bottom VhiDrawer-bottom-service ${styles['poll-dialog']}`}
              slotProps={{ paper: { 'aria-labelledby': 'board-name-content-id-edit-drawer-title-5' } }}
            >
              <h2 id="board-name-content-id-edit-drawer-title-5">{accessDialog.title}</h2>
              <Tooltip title={`${accessDialog.title} 닫기`}>
                <button type="button" className="close-button" onClick={accessDialog.onCancel}>
                  <CloseRoundedIcon />
                </button>
              </Tooltip>
              <div className="VhiDrawer-bottom-content">
                <p style={{ whiteSpace: 'pre-wrap', overflowWrap: 'anywhere' }}>{accessDialog.content}</p>
              </div>
              <div className="drawer-dialog-actions">
                {accessDialog.cancelLabel ? (
                  <button type="button" onClick={accessDialog.onCancel} className="cancel-button">
                    {accessDialog.cancelLabel}
                  </button>
                ) : null}

                <button type="button" onClick={accessDialog.onConfirm}>
                  {accessDialog.confirmLabel}
                </button>
              </div>
            </Drawer>
          ) : (
            <Dialog
              open={accessDialog.open}
              onClose={accessDialog.onCancel}
              maxWidth="xs"
              className="vh-dialog vh-alert-dialog"
            >
              <DialogTitle>{accessDialog.title}</DialogTitle>
              <Tooltip title={`${accessDialog.title} 닫기`}>
                <button type="button" className="close-button" onClick={accessDialog.onCancel}>
                  <CloseRoundedIcon />
                </button>
              </Tooltip>
              <DialogContent>
                <DialogContentText sx={{ whiteSpace: 'pre-wrap', overflowWrap: 'anywhere' }}>
                  {accessDialog.content}
                </DialogContentText>
              </DialogContent>
              <DialogActions>
                {accessDialog.cancelLabel ? (
                  <button type="button" className="cancel-button" onClick={accessDialog.onCancel}>
                    {accessDialog.cancelLabel}
                  </button>
                ) : null}

                <button type="button" onClick={accessDialog.onConfirm}>
                  {accessDialog.confirmLabel}
                </button>
              </DialogActions>
            </Dialog>
          )}

          <PopupMessage
            open={Boolean(alertMessage)}
            message={alertMessage}
            kind="error"
            onClose={() => setAlertMessage('')}
          />
          <FormErrorDialog
            open={Boolean(errorMessage)}
            title="글 수정 오류"
            messages={errorMessage ? [errorMessage] : []}
            onClose={() => setErrorMessage('')}
          />
        </div>
      </div>
    </Container>
  );
}
