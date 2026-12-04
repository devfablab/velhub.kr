'use client';

import { type ChangeEvent, type JSX, useMemo, useRef, useState } from 'react';
import { useParams } from 'next/navigation';
import CloseRoundedIcon from '@mui/icons-material/CloseRounded';
import ErrorOutlineRoundedIcon from '@mui/icons-material/ErrorOutlineRounded';
import InfoOutlineRoundedIcon from '@mui/icons-material/InfoOutlineRounded';
import WarningAmberRoundedIcon from '@mui/icons-material/WarningAmberRounded';
import {
  Box,
  Button,
  Checkbox,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  Drawer,
  FormControlLabel,
  InputAdornment,
  Stack,
  styled,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableRow,
  TextField,
  Typography,
  useMediaQuery,
  useTheme,
  Tooltip,
} from '@mui/material';
import { getR2PublicUrl } from '@/lib/clients/r2Public';
import { validateSeriesSubscriptionPrice } from '@/lib/payments/subscriptionPrice';
import { runInputAdornmentAction } from '@/lib/runInputAdornmentAction';
import { formatDateTimeDetail, normalizeText } from '@/lib/utils';
import { IOSSwitch } from '@/components/customUI/CustomizedSwitches';
import FormErrorDialog from '@/components/FormErrorDialog';
import { LoadingIndicator } from '@/components/LoadingIndicator';
import OptimizedImage from '@/components/OptimizedImage';
import PopupMessage from '@/components/PopupMessage';
import ScreenState from '@/components/service/ScreenState';
import Container from '../../../../../menu';
import styles from '@/app/manage.module.sass';

type InputChangeEvent = Parameters<NonNullable<JSX.IntrinsicElements['input']['onChange']>>[0];

type BoardRow = {
  id: string;
  board_key: string;
  board_label: string;
  board_type: string;
  post_type?: 'none' | 'prefix' | 'series';
  is_series_required?: boolean | null;
  site_id: string;
  created_at?: string;
};

type SeriesRow = {
  id: string;
  created_at: string;
  series_key: string;
  series_label: string;
  summary: string | null;
  thumbnail_image: string | null;
  thumbnail_width?: number | null;
  thumbnail_height?: number | null;
  board_id: string;
  site_id: string;
  last_published_at: string | null;
  is_completed: boolean;
  is_subscription?: boolean;
  user_id: string | null;
};

type SeriesUserSearchRow = {
  stigmaId: string;
  email: string;
  userName: string;
  nickname: string;
  isAuthor: boolean;
};

export type SeriesListResponse = {
  board?: BoardRow;
  series?: SeriesRow[];
  error?: string;
};

type SeriesDetailResponse = {
  board?: BoardRow;
  series?: SeriesRow;
  selectedUser?: SeriesUserSearchRow | null;
  error?: string;
};

type SeriesSaveResponse = {
  ok?: boolean;
  series?: SeriesRow;
  error?: string;
};

type SeriesDeleteResponse = {
  ok?: boolean;
  error?: string;
};

type SeriesCheckResponse = {
  ok?: boolean;
  available?: boolean;
  error?: string;
};

type SeriesImageUploadResponse = {
  ok?: boolean;
  thumbnailImage?: string;
  url?: string;
  width?: number | null;
  height?: number | null;
  error?: string;
};

type SeriesUserSearchResponse = {
  users?: SeriesUserSearchRow[];
  error?: string;
};

type DialogMode = 'new' | 'edit' | 'delete' | null;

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

function isValidSeriesKey(value: string) {
  if (value.length < 5 || value.length > 16) {
    return false;
  }

  if (!/[a-z]/.test(value)) {
    return false;
  }

  if (/[^a-z0-9\-_]/.test(value)) {
    return false;
  }

  if (value.startsWith('_') || value.endsWith('_')) {
    return false;
  }

  if (value.includes('__')) {
    return false;
  }

  return true;
}

function getSeriesImageUrl(value: string) {
  const imagePath = normalizeText(value);

  if (!imagePath) {
    return '';
  }

  return getR2PublicUrl('series', imagePath);
}

function buildCheckUrl({
  boardName,
  siteName,
  type,
  value,
  ignoreSeriesName,
}: {
  boardName: string;
  siteName: string;
  type: 'key' | 'label';
  value: string;
  ignoreSeriesName?: string;
}) {
  const searchParams = new URLSearchParams();

  searchParams.set('siteName', siteName);
  searchParams.set('type', type);
  searchParams.set('value', value);

  if (ignoreSeriesName) {
    searchParams.set('ignoreSeriesName', ignoreSeriesName);
  }

  return `/api/boards/${boardName}/series/check?${searchParams.toString()}`;
}

type OptProps = { initialData: SeriesListResponse | null; initialError: string };

export default function Opt({ initialData, initialError }: OptProps) {
  const params = useParams();

  const siteName = normalizeText(params.siteName);
  const boardName = normalizeText(params.boardName).toLowerCase();

  const theme = useTheme();
  const isMobile = useMediaQuery(theme.breakpoints.down('lg'));

  const fileInputReference = useRef<HTMLInputElement | null>(null);

  const [board, setBoard] = useState<BoardRow | null>(initialData?.board ?? null);
  const [seriesList, setSeriesList] = useState<SeriesRow[]>(initialData?.series ?? []);
  const [dialogMode, setDialogMode] = useState<DialogMode>(null);
  const [selectedSeries, setSelectedSeries] = useState<SeriesRow | null>(null);
  const [seriesKey, setSeriesKey] = useState('');
  const [seriesLabel, setSeriesLabel] = useState('');
  const [summary, setSummary] = useState('');
  const [thumbnailImage, setThumbnailImage] = useState('');
  const [thumbnailImageUrl, setThumbnailImageUrl] = useState('');
  const [thumbnailImageSize, setThumbnailImageSize] = useState<{ width: number | null; height: number | null }>({
    width: null,
    height: null,
  });
  const [selectedUser, setSelectedUser] = useState<SeriesUserSearchRow | null>(null);
  const [isCompleted, setIsCompleted] = useState(false);
  const [isSubscriptionChecked, setIsSubscriptionChecked] = useState(false);
  const [subscriptionPrice, setSubscriptionPrice] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isUploadingImage, setIsUploadingImage] = useState(false);
  const [isDeletingImage, setIsDeletingImage] = useState(false);
  const [isCheckingKey, setIsCheckingKey] = useState(false);
  const [isCheckingLabel, setIsCheckingLabel] = useState(false);
  const [isUserDialogOpen, setIsUserDialogOpen] = useState(false);
  const [userSearchKeyword, setUserSearchKeyword] = useState('');
  const [searchedUsers, setSearchedUsers] = useState<SeriesUserSearchRow[]>([]);
  const [isUserSearching, setIsUserSearching] = useState(false);
  const [errorMessage, setErrorMessage] = useState(initialError);
  const [isErrorDialogOpen, setIsErrorDialogOpen] = useState(Boolean(initialError));
  const [dialogErrorMessage, setDialogErrorMessage] = useState('');
  const seriesKeyErrorMessage = dialogErrorMessage.includes('연재 식별자') ? dialogErrorMessage : '';
  const seriesLabelErrorMessage = dialogErrorMessage.includes('연재명') ? dialogErrorMessage : '';
  const dialogAlertMessage = seriesKeyErrorMessage || seriesLabelErrorMessage ? '' : dialogErrorMessage;
  const [dialogHelperMessage, setDialogHelperMessage] = useState('');
  const seriesLabelHelperMessage = dialogHelperMessage.includes('연재명') ? dialogHelperMessage : '';
  const seriesKeyHelperMessage = seriesLabelHelperMessage ? '' : dialogHelperMessage;
  const [snackbarMessage, setSnackbarMessage] = useState('');
  const [snackbarKind, setSnackbarKind] = useState<'info' | 'error'>('info');
  const [isSeriesRequired, setIsSeriesRequired] = useState(initialData?.board?.is_series_required === true);
  const [isSeriesRequiredSaving, setIsSeriesRequiredSaving] = useState(false);
  const [isKeyChecked, setIsKeyChecked] = useState(false);
  const [isLabelChecked, setIsLabelChecked] = useState(false);
  const [checkedSeriesKey, setCheckedSeriesKey] = useState('');
  const [checkedSeriesLabel, setCheckedSeriesLabel] = useState('');

  const sortedSeries = useMemo(() => {
    return [...seriesList].sort((a, b) => {
      const aLastPublishedAt = a.last_published_at ? new Date(a.last_published_at).getTime() : 0;
      const bLastPublishedAt = b.last_published_at ? new Date(b.last_published_at).getTime() : 0;

      if (aLastPublishedAt !== bLastPublishedAt) {
        return bLastPublishedAt - aLastPublishedAt;
      }

      return new Date(b.created_at).getTime() - new Date(a.created_at).getTime();
    });
  }, [seriesList]);

  function resetDialogFields() {
    setSeriesKey('');
    setSeriesLabel('');
    setSummary('');
    setThumbnailImage('');
    setThumbnailImageUrl('');
    setThumbnailImageSize({ width: null, height: null });
    setSelectedUser(null);
    setIsCompleted(false);
    setIsSubscriptionChecked(false);
    setSubscriptionPrice('');
    setDialogErrorMessage('');
    setDialogHelperMessage('');
    setIsKeyChecked(false);
    setIsLabelChecked(false);
    setCheckedSeriesKey('');
    setCheckedSeriesLabel('');
    setUserSearchKeyword('');
    setSearchedUsers([]);

    if (fileInputReference.current) {
      fileInputReference.current.value = '';
    }
  }

  function handleOpenNewDialog() {
    setDialogMode('new');
    setSelectedSeries(null);
    resetDialogFields();
  }

  async function handleOpenEditDialog(series: SeriesRow) {
    try {
      setDialogErrorMessage('');
      setDialogHelperMessage('');

      const response = await fetch(`/api/boards/${boardName}/series/${series.series_key}?siteName=${siteName}`, {
        method: 'GET',
        credentials: 'include',
      });

      const result = (await response.json()) as SeriesDetailResponse;

      if (!response.ok) {
        throw new Error(result.error ?? '연재 정보를 불러오지 못했습니다.');
      }

      if (!result.series) {
        throw new Error('연재 정보를 불러오지 못했습니다.');
      }

      const nextThumbnailImage = result.series.thumbnail_image || '';

      setSelectedSeries(result.series);
      setSeriesKey(result.series.series_key);
      setSeriesLabel(result.series.series_label);
      setSummary(result.series.summary || '');
      setThumbnailImage(nextThumbnailImage);
      setThumbnailImageUrl(getSeriesImageUrl(nextThumbnailImage));
      setThumbnailImageSize({
        width: result.series.thumbnail_width ?? null,
        height: result.series.thumbnail_height ?? null,
      });
      setSelectedUser(result.selectedUser ?? null);
      setIsCompleted(result.series.is_completed);
      setIsKeyChecked(true);
      setIsLabelChecked(true);
      setCheckedSeriesKey(result.series.series_key);
      setCheckedSeriesLabel(result.series.series_label);
      setDialogMode('edit');

      if (fileInputReference.current) {
        fileInputReference.current.value = '';
      }
    } catch (unknownError) {
      if (unknownError instanceof Error) {
        setSnackbarKind('error');
        setSnackbarMessage(unknownError.message || '연재 정보를 불러오지 못했습니다.');
      } else {
        setSnackbarKind('error');
        setSnackbarMessage('연재 정보를 불러오지 못했습니다.');
      }
    }
  }

  function handleOpenDeleteDialog(series: SeriesRow) {
    setSelectedSeries(series);
    setDialogMode('delete');
    setDialogErrorMessage('');
    setDialogHelperMessage('');
  }

  function handleCloseDialog() {
    if (isSubmitting || isUploadingImage || isDeletingImage) {
      return;
    }

    setDialogMode(null);
    setSelectedSeries(null);
    resetDialogFields();
  }

  function handleSeriesKeyChange(event: InputChangeEvent) {
    setSeriesKey(event.currentTarget.value);
    setDialogErrorMessage('');
    setDialogHelperMessage('');
    setIsKeyChecked(false);
    setCheckedSeriesKey('');
  }

  function handleSeriesLabelChange(event: InputChangeEvent) {
    const nextValue = event.currentTarget.value;

    setSeriesLabel(nextValue);
    setDialogErrorMessage('');
    setDialogHelperMessage('');

    if (!normalizeText(nextValue)) {
      setIsLabelChecked(true);
      setCheckedSeriesLabel('');
      return;
    }

    setIsLabelChecked(false);
    setCheckedSeriesLabel('');
  }

  function handleSummaryChange(event: InputChangeEvent) {
    setSummary(event.currentTarget.value);
    setDialogErrorMessage('');
    setDialogHelperMessage('');
  }

  function handleIsCompletedChange(event: ChangeEvent<HTMLInputElement>) {
    if (selectedSeries?.is_completed) {
      return;
    }

    setIsCompleted(event.target.checked);
    setDialogErrorMessage('');
    setDialogHelperMessage('');
  }

  function handleUserSearchKeywordChange(event: InputChangeEvent) {
    setUserSearchKeyword(event.currentTarget.value);
  }

  function handleOpenUserDialog() {
    if (!board) {
      return;
    }

    setUserSearchKeyword('');
    setSearchedUsers([]);
    setDialogErrorMessage('');
    setIsUserDialogOpen(true);
  }

  function handleCloseUserDialog() {
    if (isUserSearching) {
      return;
    }

    setIsUserDialogOpen(false);
  }

  const isAuthorRequired =
    (dialogMode === 'edit' && selectedSeries?.is_subscription === true) ||
    (dialogMode === 'new' && isSubscriptionChecked);
  const subscriptionPriceNumber = Number(subscriptionPrice.replace(/[^0-9]/g, ''));
  const subscriptionPriceError =
    dialogMode === 'new' && isSubscriptionChecked && subscriptionPrice
      ? validateSeriesSubscriptionPrice(subscriptionPriceNumber).message
      : '';
  const isSubscriptionReady =
    dialogMode !== 'new' || !isSubscriptionChecked || (Boolean(subscriptionPrice) && !subscriptionPriceError);
  const isSelectedUserAllowed = Boolean(selectedUser) && (!isAuthorRequired || selectedUser?.isAuthor === true);

  function handleIsSubscriptionChange(event: ChangeEvent<HTMLInputElement>) {
    const nextIsSubscription = event.target.checked;

    setIsSubscriptionChecked(nextIsSubscription);
    setDialogErrorMessage('');
    setDialogHelperMessage('');

    if (nextIsSubscription && selectedUser && !selectedUser.isAuthor) {
      setSelectedUser(null);
      setSnackbarKind('info');
      setSnackbarMessage('구독 연재는 작가만 담당자로 지정할 수 있어 담당자 지정을 취소했습니다.');
    }
  }

  function handleSubscriptionPriceChange(event: ChangeEvent<HTMLInputElement>) {
    setSubscriptionPrice(event.target.value.replace(/[^0-9]/g, '').slice(0, 6));
    setDialogErrorMessage('');
    setDialogHelperMessage('');
  }

  function handleSelectUser(user: SeriesUserSearchRow) {
    if (isAuthorRequired && !user.isAuthor) {
      setSnackbarMessage('구독 연재는 작가만 담당자로 지정할 수 있습니다.');
      return;
    }

    setSelectedUser(user);
    setIsUserDialogOpen(false);
  }

  function handleClearUser() {
    setSelectedUser(null);
  }

  async function handleSearchUsers() {
    if (!board) {
      return;
    }

    const keyword = normalizeText(userSearchKeyword);

    if (!keyword) {
      setSearchedUsers([]);
      return;
    }

    try {
      setDialogErrorMessage('');
      setIsUserSearching(true);

      const searchParams = new URLSearchParams();
      searchParams.set('siteName', siteName);
      searchParams.set('query', keyword);

      const response = await fetch(`/api/boards/${board.board_key}/series/users?${searchParams.toString()}`, {
        method: 'GET',
        credentials: 'include',
      });

      const result = (await response.json()) as SeriesUserSearchResponse;

      if (!response.ok) {
        throw new Error(result.error ?? '사용자 검색에 실패했습니다.');
      }

      setSearchedUsers(Array.isArray(result.users) ? result.users : []);
    } catch (unknownError) {
      if (unknownError instanceof Error) {
        setDialogErrorMessage(unknownError.message || '사용자 검색에 실패했습니다.');
      } else {
        setDialogErrorMessage('사용자 검색에 실패했습니다.');
      }
    } finally {
      setIsUserSearching(false);
    }
  }

  async function handleImageFileChange(event: ChangeEvent<HTMLInputElement>) {
    const selectedFile = event.target.files?.[0] ?? null;

    if (!selectedFile || isUploadingImage) {
      event.target.value = '';
      return;
    }

    try {
      setIsUploadingImage(true);
      setDialogErrorMessage('');
      setDialogHelperMessage('');

      const formData = new FormData();
      formData.append('file', selectedFile);

      const response = await fetch('/api/attachment/add/series-image', {
        method: 'POST',
        credentials: 'include',
        body: formData,
      });

      const result = (await response.json()) as SeriesImageUploadResponse;

      if (!response.ok) {
        throw new Error(result.error ?? '연재 이미지 업로드에 실패했습니다.');
      }

      if (!result.thumbnailImage) {
        throw new Error('연재 이미지 업로드에 실패했습니다.');
      }

      setThumbnailImage(result.thumbnailImage);
      setThumbnailImageUrl(result.url ?? '');
      setThumbnailImageSize({ width: result.width ?? null, height: result.height ?? null });

      if (fileInputReference.current) {
        fileInputReference.current.value = '';
      }
    } catch (unknownError) {
      if (unknownError instanceof Error) {
        setDialogErrorMessage(unknownError.message || '연재 이미지 업로드에 실패했습니다.');
      } else {
        setDialogErrorMessage('연재 이미지 업로드에 실패했습니다.');
      }
    } finally {
      setIsUploadingImage(false);
    }
  }

  async function handleDeleteImage() {
    if (!thumbnailImage) {
      return;
    }

    try {
      setIsDeletingImage(true);
      setDialogErrorMessage('');
      setDialogHelperMessage('');

      const response = await fetch('/api/attachment/delete/series-image', {
        method: 'POST',
        credentials: 'include',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          path: thumbnailImage,
        }),
      });

      const result = (await response.json()) as { ok?: boolean; error?: string };

      if (!response.ok) {
        throw new Error(result.error ?? '연재 이미지 삭제에 실패했습니다.');
      }

      setThumbnailImage('');
      setThumbnailImageUrl('');
      setThumbnailImageSize({ width: null, height: null });
      setThumbnailImageSize({ width: null, height: null });

      if (fileInputReference.current) {
        fileInputReference.current.value = '';
      }
    } catch (unknownError) {
      if (unknownError instanceof Error) {
        setDialogErrorMessage(unknownError.message || '연재 이미지 삭제에 실패했습니다.');
      } else {
        setDialogErrorMessage('연재 이미지 삭제에 실패했습니다.');
      }
    } finally {
      setIsDeletingImage(false);
    }
  }

  async function handleCheckSeriesKey() {
    if (!board) {
      return;
    }

    const nextSeriesKey = normalizeText(seriesKey).toLowerCase();

    if (!nextSeriesKey) {
      setDialogErrorMessage('연재 식별자를 입력해주세요.');
      setDialogHelperMessage('');
      return;
    }

    if (!isValidSeriesKey(nextSeriesKey)) {
      setDialogErrorMessage(
        '연재 식별자는 5자 이상 16자 이하여야 하며, 영소문자/숫자/하이픈/언더스코어만 사용할 수 있고, 최소 한 글자의 영문자를 포함해야 합니다.',
      );
      setDialogHelperMessage('');
      setIsKeyChecked(false);
      setCheckedSeriesKey('');
      return;
    }

    try {
      setDialogErrorMessage('');
      setDialogHelperMessage('');
      setIsCheckingKey(true);

      const response = await fetch(
        buildCheckUrl({
          boardName: board.board_key,
          siteName,
          type: 'key',
          value: nextSeriesKey,
          ignoreSeriesName: dialogMode === 'edit' && selectedSeries ? selectedSeries.series_key : '',
        }),
        {
          method: 'GET',
          credentials: 'include',
        },
      );

      const result = (await response.json()) as SeriesCheckResponse;

      if (!response.ok) {
        throw new Error(result.error ?? '연재 식별자 중복 확인에 실패했습니다.');
      }

      if (!result.available) {
        setDialogErrorMessage('이미 존재하는 연재 식별자입니다.');
        setDialogHelperMessage('');
        setIsKeyChecked(false);
        setCheckedSeriesKey('');
        return;
      }

      setDialogErrorMessage('');
      setDialogHelperMessage('사용 가능한 연재 식별자입니다.');
      setIsKeyChecked(true);
      setCheckedSeriesKey(nextSeriesKey);
    } catch (unknownError) {
      if (unknownError instanceof Error) {
        setDialogErrorMessage(unknownError.message || '연재 식별자 중복 확인에 실패했습니다.');
      } else {
        setDialogErrorMessage('연재 식별자 중복 확인에 실패했습니다.');
      }

      setDialogHelperMessage('');
      setIsKeyChecked(false);
      setCheckedSeriesKey('');
    } finally {
      setIsCheckingKey(false);
    }
  }

  async function handleCheckSeriesLabel() {
    if (!board) {
      return;
    }

    const nextSeriesLabel = normalizeText(seriesLabel);

    if (!nextSeriesLabel) {
      setIsLabelChecked(true);
      setCheckedSeriesLabel('');
      setDialogErrorMessage('');
      setDialogHelperMessage('연재명을 입력하지 않으면 식별자 기준으로 자동 등록됩니다.');
      return;
    }

    try {
      setDialogErrorMessage('');
      setDialogHelperMessage('');
      setIsCheckingLabel(true);

      const response = await fetch(
        buildCheckUrl({
          boardName: board.board_key,
          siteName,
          type: 'label',
          value: nextSeriesLabel,
          ignoreSeriesName: dialogMode === 'edit' && selectedSeries ? selectedSeries.series_key : '',
        }),
        {
          method: 'GET',
          credentials: 'include',
        },
      );

      const result = (await response.json()) as SeriesCheckResponse;

      if (!response.ok) {
        throw new Error(result.error ?? '연재명 중복 확인에 실패했습니다.');
      }

      if (!result.available) {
        setDialogErrorMessage('이미 존재하는 연재명입니다.');
        setDialogHelperMessage('');
        setIsLabelChecked(false);
        setCheckedSeriesLabel('');
        return;
      }

      setDialogErrorMessage('');
      setDialogHelperMessage('사용 가능한 연재명입니다.');
      setIsLabelChecked(true);
      setCheckedSeriesLabel(nextSeriesLabel);
    } catch (unknownError) {
      if (unknownError instanceof Error) {
        setDialogErrorMessage(unknownError.message || '연재명 중복 확인에 실패했습니다.');
      } else {
        setDialogErrorMessage('연재명 중복 확인에 실패했습니다.');
      }

      setDialogHelperMessage('');
      setIsLabelChecked(false);
      setCheckedSeriesLabel('');
    } finally {
      setIsCheckingLabel(false);
    }
  }

  async function handleSubmit() {
    if (!board || isSubmitting) {
      return;
    }

    const nextSeriesKey = normalizeText(seriesKey).toLowerCase();
    const nextSeriesLabel = normalizeText(seriesLabel);

    if (!nextSeriesKey) {
      setDialogErrorMessage('연재 식별자를 입력해주세요.');
      setDialogHelperMessage('');
      return;
    }

    if (!isKeyChecked || checkedSeriesKey !== nextSeriesKey) {
      setDialogErrorMessage('연재 식별자 중복 검사를 해주세요.');
      setDialogHelperMessage('');
      return;
    }

    if (nextSeriesLabel) {
      if (!isLabelChecked || checkedSeriesLabel !== nextSeriesLabel) {
        setDialogErrorMessage('연재명 중복 검사를 해주세요.');
        setDialogHelperMessage('');
        return;
      }
    }

    try {
      setDialogErrorMessage('');
      setDialogHelperMessage('');
      setIsSubmitting(true);

      const requestBody = {
        siteName,
        seriesKey: nextSeriesKey,
        seriesLabel: nextSeriesLabel || null,
        summary,
        thumbnailImage,
        userId: selectedUser?.stigmaId || null,
        isCompleted,
        isSubscription: dialogMode === 'new' ? isSubscriptionChecked : undefined,
        subscriptionPrice: dialogMode === 'new' && isSubscriptionChecked ? subscriptionPriceNumber : undefined,
      };

      if (dialogMode === 'new') {
        const response = await fetch(`/api/boards/${board.board_key}/series/new`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
          },
          credentials: 'include',
          body: JSON.stringify(requestBody),
        });

        const result = (await response.json()) as SeriesSaveResponse;

        if (!response.ok) {
          throw new Error(result.error ?? '연재 추가에 실패했습니다.');
        }

        if (!result.series) {
          throw new Error('연재 추가에 실패했습니다.');
        }

        setSeriesList((previousSeries) => [result.series as SeriesRow, ...previousSeries]);
        setDialogMode(null);
        setSelectedSeries(null);
        resetDialogFields();
        setSnackbarKind('info');
        setSnackbarMessage('연재가 등록되었습니다.');
        return;
      }

      if (dialogMode === 'edit' && selectedSeries) {
        const response = await fetch(`/api/boards/${board.board_key}/series/${selectedSeries.series_key}/edit`, {
          method: 'PATCH',
          headers: {
            'Content-Type': 'application/json',
          },
          credentials: 'include',
          body: JSON.stringify(requestBody),
        });

        const result = (await response.json()) as SeriesSaveResponse;

        if (!response.ok) {
          throw new Error(result.error ?? '연재 수정에 실패했습니다.');
        }

        if (!result.series) {
          throw new Error('연재 수정에 실패했습니다.');
        }

        setSeriesList((previousSeries) =>
          previousSeries.map((series) => (series.id === result.series?.id ? (result.series as SeriesRow) : series)),
        );

        setDialogMode(null);
        setSelectedSeries(null);
        resetDialogFields();
        setSnackbarKind('info');
        setSnackbarMessage('연재가 수정되었습니다.');
      }
    } catch (unknownError) {
      if (unknownError instanceof Error) {
        setDialogErrorMessage(unknownError.message || '연재 저장에 실패했습니다.');
      } else {
        setDialogErrorMessage('연재 저장에 실패했습니다.');
      }
    } finally {
      setIsSubmitting(false);
    }
  }

  async function handleSeriesRequiredChange(event: ChangeEvent<HTMLInputElement>) {
    if (!board || isSeriesRequiredSaving) {
      return;
    }

    const nextValue = event.target.checked;

    try {
      setIsSeriesRequiredSaving(true);
      setIsSeriesRequired(nextValue);

      const response = await fetch(`/api/boards/${board.board_key}/series/required`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({ siteName, isRequired: nextValue }),
      });
      const result = (await response.json()) as { error?: string };

      if (!response.ok) {
        throw new Error(result.error ?? '설정을 저장하지 못했습니다.');
      }

      setSnackbarKind('info');
      setSnackbarMessage(
        nextValue ? '글 작성시 연재 선택이 필수가 되었습니다.' : '글 작성시 연재 선택이 선택 사항이 되었습니다.',
      );
    } catch (unknownError) {
      setIsSeriesRequired(!nextValue);
      setSnackbarKind('error');
      setSnackbarMessage(
        unknownError instanceof Error && unknownError.message ? unknownError.message : '설정을 저장하지 못했습니다.',
      );
    } finally {
      setIsSeriesRequiredSaving(false);
    }
  }

  async function handleDelete() {
    if (!board || !selectedSeries || isSubmitting) {
      return;
    }

    try {
      setDialogErrorMessage('');
      setDialogHelperMessage('');
      setIsSubmitting(true);

      const response = await fetch(
        `/api/boards/${board.board_key}/series/${selectedSeries.series_key}/delete?siteName=${siteName}`,
        {
          method: 'DELETE',
          credentials: 'include',
        },
      );

      const result = (await response.json()) as SeriesDeleteResponse;

      if (!response.ok) {
        throw new Error(result.error ?? '연재 삭제에 실패했습니다.');
      }

      setSeriesList((previousSeries) => previousSeries.filter((series) => series.id !== selectedSeries.id));
      setDialogMode(null);
      setSelectedSeries(null);
      resetDialogFields();
      setSnackbarKind('info');
      setSnackbarMessage('연재가 삭제되었습니다.');
    } catch (unknownError) {
      if (unknownError instanceof Error) {
        setDialogErrorMessage(unknownError.message || '연재 삭제에 실패했습니다.');
      } else {
        setDialogErrorMessage('연재 삭제에 실패했습니다.');
      }
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <Container pageTitle="콘텐츠 관리" pageBack={`/${siteName}/manage/contents/posts/c/${boardName}`} menu="contents">
      <div className={`container ${styles.container}`}>
        <div className={`content ${styles.content} ${styles['content-manage']} ${styles.Content}`}>
          {isMobile ? (
            <Typography variant="h6" component="h2" sx={{ p: 2 }}>
              연재 관리
            </Typography>
          ) : null}
          <Stack direction="row" justifyContent="space-between" alignItems="center" sx={{ p: 2, pb: 0 }}>
            {seriesList.length > 0 ? (
              <FormControlLabel
                control={
                  <IOSSwitch
                    sx={{ m: 1 }}
                    checked={isSeriesRequired}
                    disabled={isSeriesRequiredSaving}
                    onChange={(event) => void handleSeriesRequiredChange(event)}
                  />
                }
                label="글 작성시 연재 선택 필수"
              />
            ) : (
              <span />
            )}
            <button type="button" className="button small action" onClick={handleOpenNewDialog}>
              연재 추가
            </button>
          </Stack>

          {errorMessage ? <ScreenState kind="error">{errorMessage}</ScreenState> : null}
          <FormErrorDialog
            open={isErrorDialogOpen}
            title={null}
            messages={errorMessage ? [errorMessage] : []}
            onClose={() => setIsErrorDialogOpen(false)}
          />

          {sortedSeries.length === 0 ? (
            <ScreenState>등록된 연재가 없습니다.</ScreenState>
          ) : (
            <div className={`paper paper-p0 ${styles.paper}`}>
              <Table size="small">
                <TableHead>
                  <TableRow>
                    <TableCell>식별자</TableCell>
                    <TableCell>연재명</TableCell>
                    <TableCell>완결</TableCell>
                    <TableCell sx={{ whiteSpace: 'nowrap' }}>마지막 연재</TableCell>
                    <TableCell>생성일</TableCell>
                    <TableCell />
                  </TableRow>
                </TableHead>

                <TableBody>
                  {sortedSeries.map((series) => (
                    <TableRow key={series.id}>
                      <TableCell sx={{ whiteSpace: 'nowrap' }}>{series.series_key}</TableCell>
                      <TableCell sx={{ whiteSpace: 'nowrap' }}>{series.series_label}</TableCell>
                      <TableCell sx={{ whiteSpace: 'nowrap' }}>{series.is_completed ? '완결' : '연재중'}</TableCell>
                      <TableCell sx={{ whiteSpace: 'nowrap' }}>
                        {series.last_published_at ? formatDateTimeDetail(series.last_published_at) : ''}
                      </TableCell>
                      <TableCell sx={{ whiteSpace: 'nowrap' }}>{formatDateTimeDetail(series.created_at)}</TableCell>

                      <TableCell align="right">
                        <Stack direction="row" gap={1} justifyContent="flex-end">
                          <button
                            type="button"
                            className="button small cancel"
                            onClick={() => handleOpenEditDialog(series)}
                          >
                            수정
                          </button>
                          <button
                            type="button"
                            className="button small danger"
                            onClick={() => handleOpenDeleteDialog(series)}
                          >
                            삭제
                          </button>
                        </Stack>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          )}

          {isMobile ? (
            <Drawer
              anchor="bottom"
              open={dialogMode === 'new' || dialogMode === 'edit'}
              onClose={handleCloseDialog}
              className="VhiDrawer-bottom VhiDrawer-bottom-service"
              slotProps={{ paper: { 'aria-labelledby': 'manage-contents-posts-c-board-name-series-drawer-title' } }}
            >
              <h2 id="manage-contents-posts-c-board-name-series-drawer-title">
                {dialogMode === 'new' ? '연재 추가' : '연재 수정'}
              </h2>
              <Tooltip title="닫기">
                <button
                  type="button"
                  className="close-button"
                  onClick={handleCloseDialog}
                  disabled={isSubmitting || isUploadingImage || isDeletingImage}
                >
                  <CloseRoundedIcon />
                </button>
              </Tooltip>
              <div className="VhiDrawer-bottom-content">
                <form
                  id="mobile-community-series-form"
                  onSubmit={(event) => {
                    event.preventDefault();
                    void handleSubmit();
                  }}
                >
                  <Stack gap={2} sx={{ pt: 1 }}>
                    <Stack gap={1}>
                      <Typography variant="subtitle2">연재 식별자 *</Typography>

                      <TextField
                        value={seriesKey}
                        onChange={handleSeriesKeyChange}
                        onKeyDown={(event) => runInputAdornmentAction(event, handleCheckSeriesKey, isCheckingKey)}
                        fullWidth
                        required
                        error={Boolean(seriesKeyErrorMessage)}
                        helperText={seriesKeyErrorMessage || seriesKeyHelperMessage || undefined}
                        size="small"
                        slotProps={{
                          htmlInput: { 'aria-label': '연재 식별자' },
                          input: {
                            endAdornment: (
                              <InputAdornment position="end">
                                <button
                                  type="button"
                                  className="button small action"
                                  onClick={handleCheckSeriesKey}
                                  disabled={isCheckingKey}
                                >
                                  {isCheckingKey ? <LoadingIndicator size={20} /> : null}
                                  중복 확인
                                </button>
                              </InputAdornment>
                            ),
                          },
                        }}
                      />
                    </Stack>

                    <Stack gap={1}>
                      <Typography variant="subtitle2">연재명</Typography>

                      <TextField
                        value={seriesLabel}
                        onChange={handleSeriesLabelChange}
                        onKeyDown={(event) => runInputAdornmentAction(event, handleCheckSeriesLabel, isCheckingLabel)}
                        fullWidth
                        error={Boolean(seriesLabelErrorMessage)}
                        helperText={seriesLabelErrorMessage || seriesLabelHelperMessage || undefined}
                        size="small"
                        slotProps={{
                          htmlInput: { 'aria-label': '연재명' },
                          input: {
                            endAdornment: (
                              <InputAdornment position="end">
                                <button
                                  type="button"
                                  className="button small action"
                                  onClick={handleCheckSeriesLabel}
                                  disabled={isCheckingLabel}
                                >
                                  {isCheckingLabel ? <LoadingIndicator size={20} /> : null}
                                  중복 확인
                                </button>
                              </InputAdornment>
                            ),
                          },
                        }}
                      />
                    </Stack>

                    <Stack gap={1}>
                      <Typography variant="subtitle2">연재 설명</Typography>

                      <TextField
                        value={summary}
                        onChange={handleSummaryChange}
                        fullWidth
                        multiline
                        minRows={3}
                        size="small"
                        slotProps={{ htmlInput: { 'aria-label': '연재 설명' } }}
                      />
                    </Stack>

                    <Stack gap={1} direction="column">
                      <Stack gap={1} direction="row" justifyContent="space-between" sx={{ width: '100%' }}>
                        <Typography variant="subtitle2">연재 썸네일 이미지</Typography>

                        <Stack direction="row" gap={1}>
                          <Button component="label" className="button small action" disabled={isUploadingImage}>
                            {isUploadingImage ? <LoadingIndicator size={20} /> : null}
                            이미지 선택
                            <VisuallyHiddenInput
                              ref={fileInputReference}
                              type="file"
                              accept="image/*"
                              onChange={handleImageFileChange}
                            />
                          </Button>

                          {thumbnailImage ? (
                            <button
                              type="button"
                              className="button small danger"
                              onClick={handleDeleteImage}
                              disabled={isDeletingImage}
                            >
                              {isDeletingImage ? <LoadingIndicator size={20} /> : null}
                              이미지 삭제
                            </button>
                          ) : null}
                        </Stack>
                      </Stack>

                      {thumbnailImageUrl ? (
                        <OptimizedImage
                          src={thumbnailImageUrl}
                          width={thumbnailImageSize.width}
                          height={thumbnailImageSize.height}
                          sizes="320px"
                          alt="연재 썸네일"
                          style={{ maxWidth: 320, width: '100%', height: 'auto', display: 'block', borderRadius: 4 }}
                        />
                      ) : null}
                    </Stack>

                    <div className={`paper ${styles['paper-sub']}`} style={{ marginTop: 12 }}>
                      <Stack gap={1}>
                        {selectedUser ? (
                          <Stack gap={0.5}>
                            {selectedUser.userName ? (
                              <Box>
                                <Typography variant="subtitle2">활동명</Typography>
                                <Typography variant="body2">{selectedUser.userName}</Typography>
                              </Box>
                            ) : null}
                            {selectedUser.nickname ? (
                              <Box>
                                <Typography variant="subtitle2">닉네임</Typography>
                                <Typography variant="body2">{selectedUser.nickname}</Typography>
                              </Box>
                            ) : null}
                          </Stack>
                        ) : (
                          <p className="alert warning">
                            <WarningAmberRoundedIcon />
                            <span>연재 담당 유저가 지정되지 않았습니다.</span>
                          </p>
                        )}
                        {dialogMode === 'new' && (
                          <Stack gap={1}>
                            <FormControlLabel
                              control={
                                <Checkbox checked={isSubscriptionChecked} onChange={handleIsSubscriptionChange} />
                              }
                              label="구독 연재"
                            />
                            {isSubscriptionChecked ? (
                              <>
                                <p className="alert info">
                                  <InfoOutlineRoundedIcon />
                                  <span>구독 연재는 작가로 승인된 구성원만 담당자로 지정할 수 있습니다.</span>
                                </p>
                                <Typography variant="subtitle2">월 구독 가격 *</Typography>
                                <TextField
                                  value={subscriptionPrice ? Number(subscriptionPrice).toLocaleString('ko-KR') : ''}
                                  onChange={handleSubscriptionPriceChange}
                                  size="small"
                                  fullWidth
                                  slotProps={{
                                    htmlInput: {
                                      inputMode: 'numeric',
                                      'aria-label': '월 구독 가격',
                                      style: { textAlign: 'right' },
                                    },
                                    input: { endAdornment: <InputAdornment position="end">원</InputAdornment> },
                                  }}
                                  error={Boolean(subscriptionPriceError)}
                                  helperText={
                                    subscriptionPriceError || '7,000원부터 100,000원까지 1,000원 단위로 입력해 주세요.'
                                  }
                                />
                              </>
                            ) : null}
                          </Stack>
                        )}
                        <Stack direction="column" gap={1}>
                          {selectedUser ? (
                            <>
                              <Typography variant="subtitle2">연재 담당 작가 취소</Typography>
                              <button type="button" className="button small danger" onClick={handleClearUser}>
                                유저 지정 취소
                              </button>
                            </>
                          ) : (
                            <>
                              <Typography variant="subtitle2">연재 담당 작가 지정</Typography>
                              <button type="button" className="button small action" onClick={handleOpenUserDialog}>
                                유저 검색
                              </button>
                            </>
                          )}
                        </Stack>
                      </Stack>

                      {dialogMode !== 'new' && (
                        <Stack direction="row" gap={1} alignItems="center">
                          <FormControlLabel
                            control={<Checkbox checked={isCompleted} onChange={handleIsCompletedChange} />}
                            label="완결"
                          />
                          {isCompleted && (
                            <p className="alert warning">
                              <WarningAmberRoundedIcon />
                              <span>완결 처리된 연재는 다시 연재중으로 변경할 수 없습니다.</span>
                            </p>
                          )}
                        </Stack>
                      )}
                    </div>

                    {dialogAlertMessage ? (
                      <p className="alert error" role="alert">
                        <ErrorOutlineRoundedIcon />
                        <span>{dialogAlertMessage}</span>
                      </p>
                    ) : null}
                  </Stack>
                </form>
              </div>
              <div className="drawer-dialog-actions">
                <button
                  type="button"
                  className="cancel-button"
                  onClick={handleCloseDialog}
                  disabled={isSubmitting || isUploadingImage || isDeletingImage}
                >
                  취소
                </button>
                <button
                  type="submit"
                  form="mobile-community-series-form"
                  disabled={
                    isSubmitting ||
                    isUploadingImage ||
                    isDeletingImage ||
                    !isSelectedUserAllowed ||
                    !isSubscriptionReady
                  }
                >
                  {isSubmitting ? <LoadingIndicator size={20} /> : null}
                  저장
                </button>
              </div>
            </Drawer>
          ) : (
            <Dialog
              open={dialogMode === 'new' || dialogMode === 'edit'}
              onClose={handleCloseDialog}
              fullWidth
              maxWidth="sm"
              className="vh-dialog vh-alert-dialog"
            >
              <DialogTitle>{dialogMode === 'new' ? '연재 추가' : '연재 수정'}</DialogTitle>
              <Tooltip title="닫기">
                <button
                  type="button"
                  className="close-button"
                  onClick={handleCloseDialog}
                  disabled={isSubmitting || isUploadingImage || isDeletingImage}
                >
                  <CloseRoundedIcon />
                </button>
              </Tooltip>
              <DialogContent>
                <form
                  id="desktop-community-series-form"
                  onSubmit={(event) => {
                    event.preventDefault();
                    void handleSubmit();
                  }}
                >
                  <Stack gap={2} sx={{ pt: 1 }}>
                    {dialogAlertMessage ? (
                      <p className="alert error" role="alert">
                        <ErrorOutlineRoundedIcon />
                        <span>{dialogAlertMessage}</span>
                      </p>
                    ) : null}

                    <Stack gap={1}>
                      <Typography variant="subtitle2">연재 식별자 *</Typography>
                      <TextField
                        value={seriesKey}
                        onChange={handleSeriesKeyChange}
                        onKeyDown={(event) => runInputAdornmentAction(event, handleCheckSeriesKey, isCheckingKey)}
                        fullWidth
                        required
                        error={Boolean(seriesKeyErrorMessage)}
                        helperText={seriesKeyErrorMessage || seriesKeyHelperMessage || undefined}
                        size="small"
                        slotProps={{
                          htmlInput: { 'aria-label': '연재 식별자' },
                          input: {
                            endAdornment: (
                              <InputAdornment position="end">
                                <button
                                  type="button"
                                  className="button small action"
                                  onClick={handleCheckSeriesKey}
                                  disabled={isCheckingKey}
                                >
                                  {isCheckingKey ? <LoadingIndicator size={20} /> : null}
                                  중복 확인
                                </button>
                              </InputAdornment>
                            ),
                          },
                        }}
                      />
                    </Stack>

                    <Stack gap={1}>
                      <Typography variant="subtitle2">연재명</Typography>
                      <TextField
                        value={seriesLabel}
                        onChange={handleSeriesLabelChange}
                        onKeyDown={(event) => runInputAdornmentAction(event, handleCheckSeriesLabel, isCheckingLabel)}
                        fullWidth
                        error={Boolean(seriesLabelErrorMessage)}
                        helperText={seriesLabelErrorMessage || seriesLabelHelperMessage || undefined}
                        size="small"
                        slotProps={{
                          htmlInput: { 'aria-label': '연재명' },
                          input: {
                            endAdornment: (
                              <InputAdornment position="end">
                                <button
                                  type="button"
                                  className="button small action"
                                  onClick={handleCheckSeriesLabel}
                                  disabled={isCheckingLabel}
                                >
                                  {isCheckingLabel ? <LoadingIndicator size={20} /> : null}
                                  중복 확인
                                </button>
                              </InputAdornment>
                            ),
                          },
                        }}
                      />
                    </Stack>

                    <Stack gap={1}>
                      <Typography variant="subtitle2">연재 설명</Typography>
                      <TextField
                        value={summary}
                        onChange={handleSummaryChange}
                        fullWidth
                        multiline
                        minRows={3}
                        size="small"
                        slotProps={{ htmlInput: { 'aria-label': '연재 설명' } }}
                      />
                    </Stack>

                    <Stack gap={1} direction="column">
                      <Stack gap={1} direction="row" justifyContent="space-between" sx={{ width: '100%' }}>
                        <Typography variant="subtitle2">연재 썸네일 이미지</Typography>

                        <Stack direction="row" gap={1}>
                          <Button component="label" className="button small action" disabled={isUploadingImage}>
                            {isUploadingImage ? <LoadingIndicator size={20} /> : null}
                            이미지 선택
                            <VisuallyHiddenInput
                              ref={fileInputReference}
                              type="file"
                              accept="image/*"
                              onChange={handleImageFileChange}
                            />
                          </Button>

                          {thumbnailImage ? (
                            <button
                              type="button"
                              className="button small danger"
                              onClick={handleDeleteImage}
                              disabled={isDeletingImage}
                            >
                              {isDeletingImage ? <LoadingIndicator size={20} /> : null}
                              이미지 삭제
                            </button>
                          ) : null}
                        </Stack>
                      </Stack>

                      {thumbnailImageUrl ? (
                        <OptimizedImage
                          src={thumbnailImageUrl}
                          width={thumbnailImageSize.width}
                          height={thumbnailImageSize.height}
                          sizes="320px"
                          alt="연재 썸네일"
                          style={{ maxWidth: 320, width: '100%', height: 'auto', display: 'block', borderRadius: 4 }}
                        />
                      ) : null}
                    </Stack>

                    <div className={`paper ${styles['paper-sub']}`} style={{ marginTop: 12 }}>
                      <Stack gap={1}>
                        {selectedUser ? (
                          <Stack gap={0.5}>
                            {selectedUser.userName ? (
                              <Box>
                                <Typography variant="subtitle2">활동명</Typography>
                                <Typography variant="body2">{selectedUser.userName}</Typography>
                              </Box>
                            ) : null}
                            {selectedUser.nickname ? (
                              <Box>
                                <Typography variant="subtitle2">닉네임</Typography>
                                <Typography variant="body2">{selectedUser.nickname}</Typography>
                              </Box>
                            ) : null}
                          </Stack>
                        ) : (
                          <>
                            <p className="alert warning">
                              <WarningAmberRoundedIcon />
                              <span>연재 담당 유저를 반드시 지정해 주세요.</span>
                            </p>
                            <p className="alert info">
                              <InfoOutlineRoundedIcon />
                              <span>구독 연재는 반드시 여부를 체크하고 유저를 검색해주세요.</span>
                            </p>
                            <p className="alert error">
                              <ErrorOutlineRoundedIcon />
                              <span>구독 연재는 작가로 등록된 유저만 지정 가능합니다.</span>
                            </p>
                          </>
                        )}
                        {dialogMode === 'new' && (
                          <Stack gap={1}>
                            <FormControlLabel
                              control={
                                <Checkbox checked={isSubscriptionChecked} onChange={handleIsSubscriptionChange} />
                              }
                              label="구독 연재"
                            />
                            {isSubscriptionChecked ? (
                              <>
                                <Typography variant="subtitle2">월 구독 가격 *</Typography>
                                <TextField
                                  value={subscriptionPrice ? Number(subscriptionPrice).toLocaleString('ko-KR') : ''}
                                  onChange={handleSubscriptionPriceChange}
                                  size="small"
                                  fullWidth
                                  slotProps={{
                                    htmlInput: {
                                      inputMode: 'numeric',
                                      'aria-label': '월 구독 가격',
                                      style: { textAlign: 'right' },
                                    },
                                    input: { endAdornment: <InputAdornment position="end">원</InputAdornment> },
                                  }}
                                  error={Boolean(subscriptionPriceError)}
                                  helperText={
                                    subscriptionPriceError || '7,000원부터 100,000원까지 1,000원 단위로 입력해 주세요.'
                                  }
                                />
                              </>
                            ) : null}
                          </Stack>
                        )}
                        <Stack direction="column" gap={1}>
                          {selectedUser ? (
                            <>
                              <Typography variant="subtitle2">연재 담당 유저 취소</Typography>
                              <button type="button" className="button small danger" onClick={handleClearUser}>
                                유저 지정 취소
                              </button>
                            </>
                          ) : (
                            <>
                              <Typography variant="subtitle2">연재 담당 유저 지정</Typography>
                              <button type="button" className="button small action" onClick={handleOpenUserDialog}>
                                유저 검색
                              </button>
                            </>
                          )}
                        </Stack>
                      </Stack>

                      {dialogMode !== 'new' && (
                        <Stack direction="row" gap={1} alignItems="center">
                          <FormControlLabel
                            control={<Checkbox checked={isCompleted} onChange={handleIsCompletedChange} />}
                            label="완결"
                          />

                          {isCompleted && (
                            <p className="alert warning">
                              <WarningAmberRoundedIcon />
                              <span>완결 처리된 연재는 다시 연재중으로 변경할 수 없습니다.</span>
                            </p>
                          )}
                        </Stack>
                      )}
                    </div>

                    {dialogAlertMessage ? (
                      <p className="alert error" role="alert">
                        <ErrorOutlineRoundedIcon />
                        <span>{dialogAlertMessage}</span>
                      </p>
                    ) : null}
                  </Stack>
                </form>
              </DialogContent>
              <DialogActions>
                <button
                  type="button"
                  className="cancel-button"
                  onClick={handleCloseDialog}
                  disabled={isSubmitting || isUploadingImage || isDeletingImage}
                >
                  취소
                </button>
                <button
                  type="submit"
                  form="desktop-community-series-form"
                  disabled={
                    isSubmitting ||
                    isUploadingImage ||
                    isDeletingImage ||
                    !isSelectedUserAllowed ||
                    !isSubscriptionReady
                  }
                >
                  {isSubmitting ? <LoadingIndicator size={20} /> : null}
                  저장
                </button>
              </DialogActions>
            </Dialog>
          )}

          {isMobile ? (
            <Drawer
              anchor="bottom"
              open={dialogMode === 'delete'}
              onClose={handleCloseDialog}
              className="VhiDrawer-bottom VhiDrawer-bottom-service"
              slotProps={{ paper: { 'aria-labelledby': 'manage-contents-posts-c-board-name-series-drawer-title-2' } }}
            >
              <h2 id="manage-contents-posts-c-board-name-series-drawer-title-2">연재 삭제</h2>
              <Tooltip title="닫기">
                <button type="button" className="close-button" onClick={handleCloseDialog} disabled={isSubmitting}>
                  <CloseRoundedIcon />
                </button>
              </Tooltip>
              <div className="VhiDrawer-bottom-content">
                <form
                  id="mobile-community-series-delete-form"
                  onSubmit={(event) => {
                    event.preventDefault();
                    void handleDelete();
                  }}
                >
                  <Stack gap={2} sx={{ pt: 1 }}>
                    <Typography variant="body2">해당 연재를 삭제하시겠습니까?</Typography>

                    {dialogAlertMessage ? (
                      <p className="alert error" role="alert">
                        <ErrorOutlineRoundedIcon />
                        <span>{dialogAlertMessage}</span>
                      </p>
                    ) : null}
                  </Stack>
                </form>
              </div>
              <div className="drawer-dialog-actions">
                <button type="button" className="cancel-button" onClick={handleCloseDialog} disabled={isSubmitting}>
                  취소
                </button>
                <button
                  type="submit"
                  form="mobile-community-series-delete-form"
                  className="danger-button"
                  disabled={isSubmitting}
                >
                  {isSubmitting ? <LoadingIndicator size={20} /> : null}
                  삭제
                </button>
              </div>
            </Drawer>
          ) : (
            <Dialog
              open={dialogMode === 'delete'}
              onClose={handleCloseDialog}
              fullWidth
              maxWidth="xs"
              className="vh-dialog vh-alert-dialog"
            >
              <DialogTitle>연재 삭제</DialogTitle>
              <Tooltip title="닫기">
                <button type="button" className="close-button" onClick={handleCloseDialog} disabled={isSubmitting}>
                  <CloseRoundedIcon />
                </button>
              </Tooltip>
              <DialogContent>
                <form
                  id="desktop-community-series-delete-form"
                  onSubmit={(event) => {
                    event.preventDefault();
                    void handleDelete();
                  }}
                >
                  <Stack gap={2} sx={{ pt: 1 }}>
                    <Typography variant="body2">해당 연재를 삭제하시겠습니까?</Typography>

                    {dialogAlertMessage ? (
                      <p className="alert error" role="alert">
                        <ErrorOutlineRoundedIcon />
                        <span>{dialogAlertMessage}</span>
                      </p>
                    ) : null}
                  </Stack>
                </form>
              </DialogContent>
              <DialogActions>
                <button type="button" className="cancel-button" onClick={handleCloseDialog} disabled={isSubmitting}>
                  취소
                </button>
                <button
                  type="submit"
                  form="desktop-community-series-delete-form"
                  className="danger-button"
                  disabled={isSubmitting}
                >
                  {isSubmitting ? <LoadingIndicator size={20} /> : null}
                  삭제
                </button>
              </DialogActions>
            </Dialog>
          )}

          {isMobile ? (
            <Drawer
              anchor="bottom"
              open={isUserDialogOpen}
              onClose={handleCloseUserDialog}
              className="VhiDrawer-bottom VhiDrawer-bottom-service"
              slotProps={{ paper: { 'aria-labelledby': 'manage-contents-posts-c-board-name-series-drawer-title-3' } }}
            >
              <h2 id="manage-contents-posts-c-board-name-series-drawer-title-3">사용자 검색</h2>
              <Tooltip title="닫기">
                <button
                  type="button"
                  className="close-button"
                  onClick={handleCloseUserDialog}
                  disabled={isUserSearching}
                >
                  <CloseRoundedIcon />
                </button>
              </Tooltip>
              <div className="VhiDrawer-bottom-content">
                <form
                  onSubmit={(event) => {
                    event.preventDefault();
                    void handleSearchUsers();
                  }}
                >
                  <Stack gap={2} sx={{ pt: 1 }}>
                    <Stack direction="row" gap={1} alignItems="center">
                      <TextField
                        placeholder="이메일, 활동명, 닉네임 검색"
                        value={userSearchKeyword}
                        onChange={handleUserSearchKeywordChange}
                        fullWidth
                        size="small"
                      />
                      <button type="submit" className="button medium submit" disabled={isUserSearching}>
                        {isUserSearching ? <LoadingIndicator size={20} /> : null}
                        검색
                      </button>
                    </Stack>

                    <div className={`paper paper-p0 ${styles.paper}`}>
                      <Table>
                        <TableHead>
                          <TableRow>
                            <TableCell sx={{ whiteSpace: 'nowrap', textAlign: 'center' }}>활동명</TableCell>
                            <TableCell sx={{ whiteSpace: 'nowrap', textAlign: 'center' }}>닉네임</TableCell>
                            <TableCell sx={{ whiteSpace: 'nowrap', textAlign: 'center' }}>선택</TableCell>
                          </TableRow>
                        </TableHead>
                        <TableBody>
                          {searchedUsers.map((user) => (
                            <TableRow key={user.stigmaId}>
                              <TableCell sx={{ whiteSpace: 'nowrap', textAlign: 'center' }}>{user.userName}</TableCell>
                              <TableCell sx={{ whiteSpace: 'nowrap', textAlign: 'center' }}>{user.nickname}</TableCell>
                              <TableCell sx={{ whiteSpace: 'nowrap', textAlign: 'center' }}>
                                <button
                                  type="button"
                                  className="button small action"
                                  onClick={() => handleSelectUser(user)}
                                  disabled={isAuthorRequired && !user.isAuthor}
                                >
                                  선택
                                </button>
                              </TableCell>
                            </TableRow>
                          ))}

                          {searchedUsers.length === 0 ? (
                            <TableRow>
                              <TableCell colSpan={4} sx={{ whiteSpace: 'nowrap', textAlign: 'center' }}>
                                검색 결과가 없습니다.
                              </TableCell>
                            </TableRow>
                          ) : null}
                        </TableBody>
                      </Table>
                    </div>
                  </Stack>
                </form>
              </div>
              <div className="drawer-dialog-actions">
                <button type="button" onClick={handleCloseUserDialog} disabled={isUserSearching}>
                  닫기
                </button>
              </div>
            </Drawer>
          ) : (
            <Dialog
              open={isUserDialogOpen}
              onClose={handleCloseUserDialog}
              fullWidth
              maxWidth="md"
              className="vh-dialog vh-alert-dialog"
            >
              <DialogTitle>사용자 검색</DialogTitle>
              <Tooltip title="닫기">
                <button
                  type="button"
                  className="close-button"
                  onClick={handleCloseUserDialog}
                  disabled={isUserSearching}
                >
                  <CloseRoundedIcon />
                </button>
              </Tooltip>
              <DialogContent>
                <form
                  onSubmit={(event) => {
                    event.preventDefault();
                    void handleSearchUsers();
                  }}
                >
                  <Stack gap={2} sx={{ pt: 1 }}>
                    <Stack direction="row" gap={1} alignItems="center">
                      <TextField
                        placeholder="이메일, 활동명, 닉네임 검색"
                        value={userSearchKeyword}
                        onChange={handleUserSearchKeywordChange}
                        fullWidth
                        size="small"
                      />
                      <button type="submit" className="button medium submit" disabled={isUserSearching}>
                        {isUserSearching ? <LoadingIndicator size={20} /> : null}
                        검색
                      </button>
                    </Stack>

                    <div className={`paper paper-p0 ${styles.paper}`}>
                      <Table>
                        <TableHead>
                          <TableRow>
                            <TableCell sx={{ whiteSpace: 'nowrap' }}>활동명</TableCell>
                            <TableCell sx={{ whiteSpace: 'nowrap' }}>닉네임</TableCell>
                            <TableCell sx={{ whiteSpace: 'nowrap', textAlign: 'center' }}>작가 여부</TableCell>
                            <TableCell sx={{ whiteSpace: 'nowrap', textAlign: 'center' }}>선택</TableCell>
                          </TableRow>
                        </TableHead>
                        <TableBody>
                          {searchedUsers.map((user) => (
                            <TableRow key={user.stigmaId}>
                              <TableCell>{user.userName}</TableCell>
                              <TableCell>{user.nickname}</TableCell>
                              <TableCell sx={{ whiteSpace: 'nowrap', textAlign: 'center' }}>
                                {user.isAuthor ? (
                                  <span style={{ color: 'var(--color-green)' }}>O</span>
                                ) : (
                                  <span style={{ color: 'var(--color-red)' }}>X</span>
                                )}
                              </TableCell>
                              <TableCell sx={{ whiteSpace: 'nowrap', textAlign: 'center' }}>
                                <button
                                  type="button"
                                  className="button small action"
                                  onClick={() => handleSelectUser(user)}
                                  disabled={isAuthorRequired && !user.isAuthor}
                                >
                                  선택
                                </button>
                              </TableCell>
                            </TableRow>
                          ))}

                          {searchedUsers.length === 0 ? (
                            <TableRow>
                              <TableCell colSpan={5} sx={{ whiteSpace: 'nowrap', textAlign: 'center' }}>
                                검색 결과가 없습니다.
                              </TableCell>
                            </TableRow>
                          ) : null}
                        </TableBody>
                      </Table>
                    </div>
                  </Stack>
                </form>
              </DialogContent>
              <DialogActions>
                <button type="button" onClick={handleCloseUserDialog} disabled={isUserSearching}>
                  닫기
                </button>
              </DialogActions>
            </Dialog>
          )}

          <PopupMessage
            open={Boolean(snackbarMessage)}
            message={snackbarMessage}
            onClose={() => setSnackbarMessage('')}
            kind={snackbarKind}
          />
        </div>
      </div>
    </Container>
  );
}
