'use client';

import { useEffect, useRef, useState } from 'react';
import { useParams, useRouter, useSearchParams } from 'next/navigation';
import ArrowBackIosRoundedIcon from '@mui/icons-material/ArrowBackIosRounded';
import ArrowBackRoundedIcon from '@mui/icons-material/ArrowBackRounded';
import ArrowForwardIosRoundedIcon from '@mui/icons-material/ArrowForwardIosRounded';
import ArrowForwardRoundedIcon from '@mui/icons-material/ArrowForwardRounded';
import CloseRoundedIcon from '@mui/icons-material/CloseRounded';
import DeleteOutlineRoundedIcon from '@mui/icons-material/DeleteOutlineRounded';
import EditNoteRoundedIcon from '@mui/icons-material/EditNoteRounded';
import ErrorOutlineRoundedIcon from '@mui/icons-material/ErrorOutlineRounded';
import ExpandMoreRoundedIcon from '@mui/icons-material/ExpandMoreRounded';
import FavoriteBorderRoundedIcon from '@mui/icons-material/FavoriteBorderRounded';
import FavoriteRoundedIcon from '@mui/icons-material/FavoriteRounded';
import ListAltOutlinedIcon from '@mui/icons-material/ListAltOutlined';
import PushPinRoundedIcon from '@mui/icons-material/PushPinRounded';
import TurnedInNotRoundedIcon from '@mui/icons-material/TurnedInNotRounded';
import TurnedInRoundedIcon from '@mui/icons-material/TurnedInRounded';
import VisibilityOutlinedIcon from '@mui/icons-material/VisibilityOutlined';
import {
  Accordion,
  AccordionDetails,
  AccordionSummary,
  CircularProgress,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  Drawer,
  TextField,
  useMediaQuery,
  useTheme,
  Tooltip,
} from '@mui/material';
import { getNotFoundPageMessage } from '@/lib/pageError';
import type { LinkPreviewData } from '@/lib/service/getLinkPreview';
import type { SiteGuidelineDialogData } from '@/lib/site/siteGuidelines.server';
import { formatDateSimple, formatDateTimeDetail, formatDateTimeFull, maskEmail, normalizeText } from '@/lib/utils';
import Anchor from '@/components/Anchor';
import MoreMenu, { type ReportMenuItem } from '@/components/buttons/MoreMenu';
import PostPurchaseButton from '@/components/buttons/PostPurchaseButton';
import SubscriptionButton from '@/components/buttons/SubscriptionButton';
import type { SubscriptionStatusResponse } from '@/components/buttons/SubscriptionButton';
import Comment from '@/components/comments/Comment';
import type { CommentsResponse } from '@/components/comments/CommentList';
import Avatar from '@/components/customUI/Avatar';
import ErrorScreen from '@/components/ErrorScreen';
import { LoadingIndicator } from '@/components/LoadingIndicator';
import OptimizedImage, { getCollageSizes } from '@/components/OptimizedImage';
import PopupMessage from '@/components/PopupMessage';
import CommunityMemberMenu from '@/components/service/community/CommunityMemberMenu';
import PostCountTableList from '@/components/service/community/PostCountTableList';
import RecentTableList from '@/components/service/community/RecentTableList';
import SiteInfo from '@/components/service/community/SiteInfo';
import TableList from '@/components/service/community/TableList';
import UserInfo from '@/components/service/community/UserInfo';
import EmbeddedContentHtml from '@/components/service/EmbeddedContentHtml';
import LinkPreview from '@/components/service/LinkPreview';
import ReviewRating from '@/components/service/ReviewRating';
import YoutubeEmbed, { type YoutubePlayerHandle } from '@/components/service/YoutubeEmbed';
import YoutubeTimestampText from '@/components/service/YoutubeTimestampText';
import Container from '../../menu';
import styles from '@/app/board.module.sass';

type Props = {
  isCommunity: boolean;
  initialData: ContentResponse | null;
  initialError: string;
  initialPoll: PollResponse | null;
  initialPollError: string;
  initialComments: CommentsResponse | null;
  initialSubscriptionStatus: SubscriptionStatusResponse | null;
  initialLinkPreviews: Record<string, LinkPreviewData | null>;
  guidelineDialogData: SiteGuidelineDialogData | null;
};

type BoardInfo = {
  id: string;
  board_key: string;
  board_label: string;
  board_type: 'basic' | 'gallery' | 'youtube' | 'feed' | 'page' | 'blog';
  markdown_status: string;
  site_id: string;
  post_type: 'none' | 'prefix' | 'series' | null;
  is_subscription: boolean | null;
};

type PostImage = {
  path: string;
  url: string;
  width: number | null;
  height: number | null;
};

type AuthorRole =
  'owner' | 'community-manager' | 'board-manager' | 'board-general-manager' | 'board-assistant-manager' | 'member';

type AuthorManageRole = {
  role: Exclude<AuthorRole, 'owner' | 'member'>;
  boardId: string | null;
};

type AuthorManageIcon = {
  role: Exclude<AuthorRole, 'member'>;
  icon: string | null;
  iconUrl: string;
};

type AuthorLevel = {
  id: string;
  lv: number;
  name: string;
  icon: string | null;
  iconUrl: string;
};

type PollOption = {
  id: number;
  label: string;
  image: {
    path: string;
    url: string;
    width: number | null;
    height: number | null;
  } | null;
};

type PollData = {
  question: string;
  creator_id: string;
  endType: 'absolute' | 'relative';
  endsAt: string;
  options: PollOption[];
};

type PostActions = {
  isLiked: boolean;
  isSaved: boolean;
  likeCount: number;
};

type PostActionResponse = {
  ok?: boolean;
  isLiked?: boolean;
  isSaved?: boolean;
  likeCount?: number;
  error?: string;
};

type PostContent = {
  id: string;
  slug: string;
  subject: string;
  summary: string | null;
  content_html: string | null;
  content_markdown: string | null;
  content_simple: string | null;
  edited_at: string | null;
  thumbnail_image: string | null;
  thumbnail_image_url: string;
  thumbnail_width: number | null;
  thumbnail_height: number | null;
  youtube_url: string | null;
  youtube_id: string | null;
  youtube_created_at: string | null;
  images: PostImage[] | null;
  poll: PollData | null;
  hashtags: unknown;
  idx: number;
  series_idx: number | null;
  created_at: string;
  is_closed: boolean;
  is_locked?: boolean;
  closed_message: string | null;
  published_status: 'draft' | 'published' | 'unknown';
  published_at: string | null;
  is_comment: boolean;
  post_count: number;
  review_rating?: number | null;
  is_pin: boolean;
  author_name: string;
  author_avatar_url: string;
  author_level: AuthorLevel | null;
  author_role: AuthorRole;
  author_manage_roles: AuthorManageRole[];
  author_manage_icon: AuthorManageIcon | null;
  closed_by_name: string;
  prefix_label: string | null;
  is_purchase_required: boolean;
  purchase_post_price: number;
  has_subscription_series: boolean;
  has_purchase_post: boolean;
  can_view_paid_content: boolean;
  can_view_subscription_comments: boolean;
  can_write_subscription_comments: boolean;
  board_series_count: number;
  is_post_donation_available: boolean;
  attachments?: Array<{
    file_name: string;
    file_size: number;
    id: string;
    storage_path: string;
    url: string;
  }>;
};

type SeriesItem = {
  id: string;
  series_key: string;
  series_label: string;
  is_completed: boolean;
  is_subscription: boolean | null;
};

type DrawWinner = {
  id: string;
  comment_id: string;
  draw_order: number;
  author_name: string;
  author_email: string;
  author_avatar_url: string;
};

type AdjacentPost = {
  slug: string;
  subject: string;
  href: string;
};

type DrawInfo = {
  draw_type: 'first_come' | 'random';
  draw_limit: number | null;
  draw_ends_at: string | null;
  draw_count: number;
  is_completed: boolean;
  can_view_draws: boolean;
  winners: DrawWinner[];
};

type SeriesContentItem = {
  id: string;
  slug: string;
  subject: string;
  series_idx: number;
  href: string;
};

export type ContentResponse = {
  board: BoardInfo;
  content?: PostContent;
  series?: SeriesItem | null;
  seriesContents?: SeriesContentItem[];
  previousPost?: AdjacentPost | null;
  nextPost?: AdjacentPost | null;
  selectedCategory?: SelectedCategory | null;
  postActions?: PostActions;
  draw?: DrawInfo | null;
  isAuthor: boolean;
  isStaff: boolean;
  canManageContent?: boolean;
  error?: string;
};

type SelectedCategory = {
  category_key: string;
  category_label: string;
};

type PollResultOption = {
  id: number;
  option_index: number;
  label: string;
  image: {
    path: string;
    url: string;
    width: number | null;
    height: number | null;
  } | null;
  count: number;
  percent: number;
  is_selected: boolean;
};

type PollResult = {
  total_count: number;
  selected_option_index: number | null;
  is_ended: boolean;
  options: PollResultOption[];
};

export type PollResponse = {
  ok?: boolean;
  total_count?: number;
  selected_option_index?: number | null;
  is_ended?: boolean;
  options?: PollResultOption[];
  error?: string;
};

function normalizeHashtags(value: unknown) {
  if (Array.isArray(value)) {
    return value.filter((item): item is string => typeof item === 'string' && Boolean(normalizeText(item)));
  }

  if (typeof value === 'string') {
    const normalizedValue = normalizeText(value);

    if (!normalizedValue) {
      return [];
    }

    try {
      const parsedValue = JSON.parse(normalizedValue);

      if (Array.isArray(parsedValue)) {
        return parsedValue.filter((item): item is string => typeof item === 'string' && Boolean(normalizeText(item)));
      }
    } catch {
      return [normalizedValue];
    }

    return [normalizedValue];
  }

  return [];
}

function getAuthorRoleLabel(role: AuthorRole) {
  if (role === 'owner') {
    return '운영자';
  }

  if (role === 'community-manager') {
    return '커뮤니티 매니저';
  }

  if (role === 'board-manager') {
    return '전체 게시판 매니저';
  }

  if (role === 'board-general-manager') {
    return '개별 게시판 총괄 매니저';
  }

  if (role === 'board-assistant-manager') {
    return '개별 게시판 부 매니저';
  }

  return '';
}

function extractUrls(value: string) {
  const matchedUrls = value.match(/https?:\/\/[^\s<>"']+/g) ?? [];

  return Array.from(new Set(matchedUrls.map((url) => url.replace(/[),.!?]+$/g, '').trim()).filter(Boolean)));
}

export default function Opt({
  isCommunity,
  initialData,
  initialError,
  initialPoll,
  initialPollError,
  initialComments,
  initialSubscriptionStatus,
  initialLinkPreviews,
  guidelineDialogData,
}: Props) {
  const theme = useTheme();
  const params = useParams();
  const searchParams = useSearchParams();
  const siteName = normalizeText(params.siteName);
  const boardName = normalizeText(searchParams.get('boardName')).toLowerCase();
  const contentId = normalizeText(searchParams.get('contentId'));

  const [board] = useState<BoardInfo | null>(initialData?.board ?? null);
  const content = initialData?.content ?? null;
  const [series] = useState<SeriesItem | null>(initialData?.series ?? null);
  const previousPost = initialData?.previousPost ?? null;
  const nextPost = initialData?.nextPost ?? null;
  const [seriesContents] = useState<SeriesContentItem[]>(initialData?.seriesContents ?? []);
  const [isAuthor] = useState(initialData?.isAuthor ?? false);
  const [isStaff] = useState(initialData?.isStaff ?? false);
  const [canManageContent] = useState(initialData?.canManageContent === true);
  const errorMessage = initialError;

  const [galleryViewerOpen, setGalleryViewerOpen] = useState(false);
  const [galleryViewerIndex, setGalleryViewerIndex] = useState(0);

  const [pollResult, setPollResult] = useState<PollResult | null>(() =>
    initialPoll
      ? {
          total_count: initialPoll.total_count ?? 0,
          selected_option_index: initialPoll.selected_option_index ?? null,
          is_ended: initialPoll.is_ended === true,
          options: initialPoll.options ?? [],
        }
      : null,
  );
  const [isSubmittingPoll, setIsSubmittingPoll] = useState(false);
  const [pollErrorMessage, setPollErrorMessage] = useState(initialPollError);
  const [draw] = useState<DrawInfo | null>(initialData?.draw ?? null);

  const [postCount, setPostCount] = useState(content?.post_count ?? 0);
  const contentPublishedStatus = content?.published_status;

  useEffect(() => {
    if (contentPublishedStatus !== 'published' || !boardName || !contentId) {
      return;
    }

    let isActive = true;

    fetch(`/api/boards/${boardName}/${contentId}/count?siteName=${siteName}`, { method: 'PATCH' })
      .then((response) => (response.ok ? (response.json() as Promise<{ postCount?: number }>) : null))
      .then((result) => {
        if (isActive && typeof result?.postCount === 'number') {
          setPostCount(result.postCount);
        }
      })
      .catch(() => undefined);

    return () => {
      isActive = false;
    };
  }, [boardName, contentId, contentPublishedStatus, siteName]);
  const router = useRouter();
  const [subscriptionMenuItem, setSubscriptionMenuItem] = useState<ReportMenuItem | null>(null);
  const [purchaseMenuItem, setPurchaseMenuItem] = useState<ReportMenuItem | null>(null);
  const [isLiked, setIsLiked] = useState(initialData?.postActions?.isLiked === true);
  const [isSaved, setIsSaved] = useState(initialData?.postActions?.isSaved === true);
  const [likeCount, setLikeCount] = useState(initialData?.postActions?.likeCount ?? 0);
  const [isTogglingLike, setIsTogglingLike] = useState(false);
  const [isTogglingSave, setIsTogglingSave] = useState(false);
  const [postActionErrorMessage, setPostActionErrorMessage] = useState('');
  const youtubePlayerReference = useRef<YoutubePlayerHandle | null>(null);
  const [deleteDialogOpen, setDeleteDialogOpen] = useState(false);
  const [deleteReason, setDeleteReason] = useState('');
  const [isDeletingPost, setIsDeletingPost] = useState(false);
  const [deleteErrorMessage, setDeleteErrorMessage] = useState('');
  const [currentTime] = useState(() => Date.now());

  const isNotMobile = useMediaQuery(theme.breakpoints.up('lg'));
  const isMobile = !isNotMobile;

  function isPastDateTime(value: string) {
    const date = new Date(value);

    if (Number.isNaN(date.getTime())) {
      return false;
    }

    return date.getTime() <= currentTime;
  }

  function openGalleryViewer(index: number) {
    setGalleryViewerIndex(index);
    setGalleryViewerOpen(true);
  }

  function closeGalleryViewer() {
    setGalleryViewerOpen(false);
  }

  function showPreviousGalleryImage() {
    if (!content?.images || content.images.length === 0) {
      return;
    }

    setGalleryViewerIndex((previousIndex) => {
      const previousImageIndex = previousIndex - 1;

      return previousImageIndex < 0 ? content.images!.length - 1 : previousImageIndex;
    });
  }

  function showNextGalleryImage() {
    if (!content?.images || content.images.length === 0) {
      return;
    }

    setGalleryViewerIndex((previousIndex) => (previousIndex + 1) % content.images!.length);
  }

  async function togglePostLike() {
    if (isTogglingLike) {
      return;
    }

    try {
      setIsTogglingLike(true);
      setPostActionErrorMessage('');

      const response = await fetch(`/api/boards/${boardName}/${contentId}/like?siteName=${siteName}`, {
        method: 'PATCH',
        credentials: 'include',
      });

      const result = (await response.json()) as PostActionResponse;

      if (!response.ok) {
        throw new Error(result.error ?? '좋아요를 처리하지 못했습니다.');
      }

      setIsLiked(result.isLiked === true);
      setLikeCount(typeof result.likeCount === 'number' ? result.likeCount : 0);
    } catch (unknownError) {
      if (unknownError instanceof Error) {
        setPostActionErrorMessage(unknownError.message || '좋아요를 처리하지 못했습니다.');
      } else {
        setPostActionErrorMessage('좋아요를 처리하지 못했습니다.');
      }
    } finally {
      setIsTogglingLike(false);
    }
  }

  async function togglePostSave() {
    if (isTogglingSave) {
      return;
    }

    try {
      setIsTogglingSave(true);
      setPostActionErrorMessage('');

      const response = await fetch(`/api/boards/${boardName}/${contentId}/save?siteName=${siteName}`, {
        method: 'PATCH',
        credentials: 'include',
      });

      const result = (await response.json()) as PostActionResponse;

      if (!response.ok) {
        throw new Error(result.error ?? '글 저장을 처리하지 못했습니다.');
      }

      setIsSaved(result.isSaved === true);
    } catch (unknownError) {
      if (unknownError instanceof Error) {
        setPostActionErrorMessage(unknownError.message || '글 저장을 처리하지 못했습니다.');
      } else {
        setPostActionErrorMessage('글 저장을 처리하지 못했습니다.');
      }
    } finally {
      setIsTogglingSave(false);
    }
  }

  const listHref = board ? `/${siteName}/${board.board_key}` : `/${siteName}/board`;

  async function deletePost() {
    if (isDeletingPost) return;

    const requiresDeleteReason = canManageContent && !isAuthor;

    if (requiresDeleteReason && deleteReason.trim().length < 10) {
      setDeleteErrorMessage('삭제 사유를 10자 이상 입력해주세요.');
      return;
    }

    try {
      setIsDeletingPost(true);
      setDeleteErrorMessage('');

      const response = await fetch(`/api/boards/${boardName}/${contentId}/delete?siteName=${siteName}`, {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
        },
        credentials: 'include',
        body: JSON.stringify({
          action: 'close',
          closedMessage: requiresDeleteReason ? deleteReason.trim() : undefined,
        }),
      });

      const result = (await response.json()) as {
        error?: string;
      };

      if (!response.ok) {
        throw new Error(result.error ?? '글을 삭제하지 못했습니다.');
      }

      window.location.assign(listHref);
    } catch (unknownError) {
      if (unknownError instanceof Error) {
        setDeleteErrorMessage(unknownError.message || '글을 삭제하지 못했습니다.');
      } else {
        setDeleteErrorMessage('글을 삭제하지 못했습니다.');
      }
      setIsDeletingPost(false);
    }
  }

  async function submitPoll(optionIndex: number) {
    if (isSubmittingPoll) {
      return;
    }

    try {
      setIsSubmittingPoll(true);
      setPollErrorMessage('');

      const response = await fetch(`/api/boards/${boardName}/${content?.id}/poll`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        credentials: 'include',
        body: JSON.stringify({
          siteName,
          optionIndex,
        }),
      });

      const result = (await response.json()) as PollResponse;

      if (!response.ok) {
        throw new Error(result.error ?? '투표에 참여하지 못했습니다.');
      }

      setPollResult({
        total_count: typeof result.total_count === 'number' ? result.total_count : 0,
        selected_option_index: typeof result.selected_option_index === 'number' ? result.selected_option_index : null,
        is_ended: result.is_ended === true,
        options: Array.isArray(result.options) ? result.options : [],
      });
    } catch (unknownError) {
      if (unknownError instanceof Error) {
        setPollErrorMessage(unknownError.message || '투표에 참여하지 못했습니다.');
      } else {
        setPollErrorMessage('투표에 참여하지 못했습니다.');
      }
    } finally {
      setIsSubmittingPoll(false);
    }
  }

  function getPollOptionResult(optionIndex: number) {
    return pollResult?.options.find((option) => option.option_index === optionIndex) ?? null;
  }

  if (errorMessage || !board || !content) {
    return (
      <ErrorScreen
        message={getNotFoundPageMessage(errorMessage)}
        linkLabel="홈으로 돌아가기"
        backLink={`/${siteName}`}
        errorCode={404}
      />
    );
  }

  const canEdit = (isAuthor && !content.is_closed) || (canManageContent && !content.is_locked);
  const canDelete = (isAuthor || canManageContent) && !content.is_closed && !content.is_locked;
  const requiresDeleteReason = canManageContent && !isAuthor;
  const isBasicBoard = board.board_type === 'basic';
  const isGalleryBoard = board.board_type === 'gallery';
  const isYoutubeBoard = board.board_type === 'youtube';
  const isFeedBoard = board.board_type === 'feed';
  const hashtags = normalizeHashtags(content.hashtags);
  const authorRoleLabel = getAuthorRoleLabel(content.author_role);
  const feedLinkPreviewUrls = isFeedBoard && content.content_simple ? extractUrls(content.content_simple) : [];
  const isSubscriptionSeriesPost = series?.is_subscription === true;
  const editSearchParams = new URLSearchParams({ boardName, contentId: content.slug });

  if (series?.series_key) {
    editSearchParams.set('seriesName', series.series_key);
  }

  const editHref = `/${siteName}/board/content/edit?${editSearchParams.toString()}`;

  const canPurchasePost =
    content.published_status === 'published' &&
    (content.is_purchase_required || isSubscriptionSeriesPost) &&
    !content.has_subscription_series &&
    !content.has_purchase_post &&
    !isAuthor &&
    !isStaff;

  const seriesList =
    series && seriesContents.length > 0 ? (
      <div className="paper paper-p0">
        <Accordion disableGutters className={styles['vh-accordion']}>
          <AccordionSummary expandIcon={<ExpandMoreRoundedIcon />}>
            <strong>{series.series_label}</strong>
          </AccordionSummary>
          <AccordionDetails>
            <ol>
              {seriesContents.map((seriesContent) => (
                <li key={seriesContent.id}>
                  <Anchor href={seriesContent.href}>
                    {seriesContent.series_idx}. {seriesContent.subject}
                  </Anchor>
                </li>
              ))}
            </ol>
          </AccordionDetails>
        </Accordion>
      </div>
    ) : null;

  const postActionButtons =
    content.published_status === 'published' ? (
      <>
        {content.can_view_paid_content !== false ? (
          <button
            type="button"
            className={`${styles.button} ${isLiked ? styles.active : ''}`}
            onClick={() => void togglePostLike()}
            disabled={isTogglingLike}
            aria-label={isLiked ? '좋아요 취소' : '좋아요'}
          >
            {isTogglingLike ? (
              <CircularProgress color="inherit" aria-label="좋아요 상태 저장중" size={24} />
            ) : isLiked ? (
              <FavoriteRoundedIcon />
            ) : (
              <FavoriteBorderRoundedIcon />
            )}
            <strong>좋아요</strong>
            {likeCount > 0 ? <em aria-label="좋아요 갯수">{likeCount}</em> : null}
          </button>
        ) : null}
        <button
          type="button"
          className={`${styles.button} ${isSaved ? styles.active : ''}`}
          onClick={() => void togglePostSave()}
          disabled={isTogglingSave}
          aria-label={isSaved ? '저장 취소' : '저장'}
        >
          {isTogglingSave ? (
            <CircularProgress color="inherit" aria-label="저장" size={24} />
          ) : isSaved ? (
            <TurnedInRoundedIcon />
          ) : (
            <TurnedInNotRoundedIcon />
          )}
          <strong>저장</strong>
        </button>
        <PopupMessage
          open={Boolean(postActionErrorMessage)}
          message={postActionErrorMessage}
          onClose={() => setPostActionErrorMessage('')}
          kind="error"
        />
      </>
    ) : null;

  const isPage = board.board_type === 'page';

  const postManageButtons =
    (content.published_status === 'published' || content.published_status === 'unknown') &&
    !isPage &&
    !content.is_locked ? (
      <>
        {isMobile ? (
          <Drawer
            anchor="bottom"
            open={deleteDialogOpen}
            onClose={() => setDeleteDialogOpen(false)}
            className="VhiDrawer-bottom VhiDrawer-bottom-service"
            slotProps={{ paper: { 'aria-labelledby': 'board-content-drawer-title' } }}
          >
            <h2 id="board-content-drawer-title">글 삭제</h2>
            <button type="button" className="close-button" onClick={() => setDeleteDialogOpen(false)}>
              <CloseRoundedIcon />
            </button>
            <div className="VhiDrawer-bottom-content">
              <p>
                정말로 글을 삭제하시겠습니까?
                <br />
                삭제된 글은 매니저만 복구할 수 있습니다.
              </p>
              {requiresDeleteReason ? (
                <TextField
                  autoFocus
                  fullWidth
                  label="삭제 사유"
                  multiline
                  minRows={3}
                  required
                  size="small"
                  value={deleteReason}
                  onChange={(event) => setDeleteReason(event.target.value)}
                  helperText="삭제 사유를 10자 이상 입력해주세요."
                />
              ) : null}
              {deleteErrorMessage ? (
                <p className="alert error" role="alert">
                  <ErrorOutlineRoundedIcon />
                  <span>{deleteErrorMessage}</span>
                </p>
              ) : null}
            </div>
            <div className="drawer-dialog-actions">
              <button type="button" className="cancel-button" onClick={() => setDeleteDialogOpen(false)}>
                취소
              </button>
              <button
                type="button"
                onClick={() => void deletePost()}
                disabled={isDeletingPost}
                className="danger-button"
              >
                {isDeletingPost ? <LoadingIndicator size={20} /> : null}
                {isDeletingPost ? '삭제 중' : '삭제'}
              </button>
            </div>
          </Drawer>
        ) : (
          <Dialog
            open={deleteDialogOpen}
            onClose={() => setDeleteDialogOpen(false)}
            maxWidth="xs"
            className="vh-dialog vh-alert-dialog"
          >
            <DialogTitle className={styles['dialog-title']}>글 삭제</DialogTitle>
            <button type="button" className="close-button" onClick={() => setDeleteDialogOpen(false)}>
              <CloseRoundedIcon />
            </button>
            <DialogContent className={styles['dialog-content']}>
              <p>
                정말로 글을 삭제하시겠습니까?
                <br />
                삭제된 글은 매니저만 복구할 수 있습니다.
              </p>
              {requiresDeleteReason ? (
                <TextField
                  autoFocus
                  fullWidth
                  label="삭제 사유"
                  multiline
                  minRows={3}
                  required
                  size="small"
                  value={deleteReason}
                  onChange={(event) => setDeleteReason(event.target.value)}
                  helperText="삭제 사유를 10자 이상 입력해주세요."
                />
              ) : null}
              {deleteErrorMessage ? (
                <p className="alert error" role="alert">
                  <ErrorOutlineRoundedIcon />
                  <span>{deleteErrorMessage}</span>
                </p>
              ) : null}
            </DialogContent>
            <DialogActions>
              <button type="button" className="cancel-button" onClick={() => setDeleteDialogOpen(false)}>
                취소
              </button>
              <button
                type="button"
                onClick={() => void deletePost()}
                disabled={isDeletingPost}
                className="danger-button"
              >
                {isDeletingPost ? <LoadingIndicator size={20} /> : null}
                {isDeletingPost ? '삭제 중' : '삭제'}
              </button>
            </DialogActions>
          </Dialog>
        )}
      </>
    ) : null;

  const subscriptionButtons =
    content.published_status === 'published' && content.is_purchase_required && !isStaff ? (
      series ? (
        <SubscriptionButton
          siteName={siteName}
          boardName={boardName}
          board={board}
          selectedSeries={{
            series_key: series.series_key,
            series_label: series.series_label,
          }}
          initialStatus={initialSubscriptionStatus}
          onMenuItemChange={setSubscriptionMenuItem}
        />
      ) : null
    ) : null;

  const postPurchaseButton = canPurchasePost ? (
    <PostPurchaseButton
      siteName={siteName}
      boardName={boardName}
      contentId={content.slug}
      price={content.purchase_post_price}
      onMenuItemChange={setPurchaseMenuItem}
    />
  ) : null;

  const paidContentMoreButton = canPurchasePost ? (
    <div className={styles.action}>
      <PostPurchaseButton
        siteName={siteName}
        boardName={boardName}
        contentId={content.slug}
        price={content.purchase_post_price}
        buttonText="더 보기"
        buttonClassName="button small action"
        hideButtonIcon
      />
    </div>
  ) : null;

  const paidContentActionButtons =
    subscriptionButtons || postPurchaseButton ? (
      <>
        {subscriptionButtons}
        {postPurchaseButton}
      </>
    ) : null;

  const canManagePost =
    (content.published_status === 'published' || content.published_status === 'unknown') &&
    !isPage &&
    !content.is_locked;

  const postMenuItems: ReportMenuItem[] = [
    ...(canManagePost && canEdit
      ? [
          {
            label: '수정',
            icon: <EditNoteRoundedIcon fontSize="small" />,
            onClick: () => router.push(editHref),
          },
        ]
      : []),
    ...(subscriptionMenuItem ? [subscriptionMenuItem] : []),
    ...(purchaseMenuItem ? [purchaseMenuItem] : []),
    ...(canManagePost && canDelete
      ? [
          {
            label: '삭제',
            icon: <DeleteOutlineRoundedIcon fontSize="small" />,
            onClick: () => {
              setDeleteErrorMessage('');
              setDeleteReason('');
              setDeleteDialogOpen(true);
            },
          },
        ]
      : []),
  ];

  return (
    <Container pageBack={`/${siteName}/board`} pageTitle="글 보기" pageFin>
      <div className="container">
        {isCommunity && !isMobile ? (
          <aside>
            <SiteInfo />
            <TableList />
          </aside>
        ) : null}

        <div className={`${styles.content} content`}>
          {isMobile ? null : (
            <>
              <h2>
                <ListAltOutlinedIcon />
                <span>최신글 보기</span>
              </h2>
              <div className={styles['top-buttons']}>
                <Anchor href={`/${siteName}/board`} className={`${styles.button} button`}>
                  <span>목록</span>
                </Anchor>
                <div className={styles.buttons}>
                  {previousPost ? (
                    <Anchor href={previousPost.href} className="button medium submit">
                      <ArrowBackIosRoundedIcon />
                      <span>이전글</span>
                    </Anchor>
                  ) : null}
                  {nextPost ? (
                    <Anchor href={nextPost.href} className="button medium submit">
                      <span>다음글</span>
                      <ArrowForwardIosRoundedIcon />
                    </Anchor>
                  ) : null}
                </div>
              </div>
            </>
          )}

          <article>
            <div className="paper">
              <header className={styles['content-header']}>
                <div className={styles['content-board-name']}>
                  <Anchor href={`/${siteName}/${board.board_key}`} className={styles['board-link']}>
                    <span>{board.board_label}</span>
                    <ArrowForwardIosRoundedIcon />
                  </Anchor>
                  {canEdit ? (
                    <Anchor href={editHref} className={styles['edit-link']}>
                      <span>글 수정</span>
                      <EditNoteRoundedIcon />
                    </Anchor>
                  ) : null}
                </div>
                <h3>
                  {content.is_pin ? (
                    <i className={styles['pin-icon']} aria-label="상단고정글">
                      <PushPinRoundedIcon />
                    </i>
                  ) : null}
                  {content.is_closed ? (
                    content.closed_message === '정산 정보 오류로 인한 임시 잠금' ? (
                      <small className={styles.error}>정산 오류 </small>
                    ) : (
                      <small className={styles.error}>(삭제글) </small>
                    )
                  ) : null}
                  {content.prefix_label ? <small>[{content.prefix_label}]</small> : null}
                  {series ? (
                    <small>
                      [{series.series_label}
                      {series.is_completed ? ' (완결)' : null}]
                    </small>
                  ) : null}
                  {content.published_status === 'unknown' &&
                  content.published_at &&
                  new Date(content.published_at).getTime() > currentTime ? (
                    <small>(예약글)</small>
                  ) : null}
                  {!isFeedBoard ? <strong>{content.subject}</strong> : null}
                </h3>

                <div className={styles['author-profile']}>
                  <div className={styles.avatar}>
                    <Avatar src={content.author_avatar_url || '/broken-image.jpg'} alt={content.author_name} />
                  </div>
                  <div className={styles.info}>
                    <div className={styles.name}>
                      <cite>
                        <CommunityMemberMenu
                          siteName={siteName}
                          name={content.author_name}
                          boardName={board?.board_key}
                          boardLabel={board?.board_label}
                        />
                      </cite>
                      {authorRoleLabel ? (
                        <em>
                          <span>{authorRoleLabel}</span>
                          {content.author_manage_icon?.iconUrl ? (
                            <img src={content.author_manage_icon.iconUrl} alt={authorRoleLabel} />
                          ) : null}
                        </em>
                      ) : content.author_level ? (
                        <em>
                          <span>{content.author_level.name}</span>
                          {content.author_level.iconUrl ? (
                            <img src={content.author_level.iconUrl} alt={content.author_level.name} />
                          ) : null}
                        </em>
                      ) : null}
                    </div>
                    <div className={styles.datetime}>
                      <span aria-label="게시일">
                        {formatDateTimeDetail(content.published_at || content.created_at)}
                      </span>
                      {content.edited_at ? <span>{`(수정됨)`}</span> : null}
                      <span aria-label="조회수">
                        <VisibilityOutlinedIcon /> {postCount}
                      </span>
                      <ReviewRating rating={content.review_rating} />
                    </div>
                  </div>
                </div>
              </header>
            </div>
            {isGalleryBoard ? (
              <div className={`${styles['board-container']} ${styles['gallery-board']}`}>
                <div className="paper">
                  {content.summary ? <p className={styles['content-summary']}>{content.summary}</p> : null}
                  {content.content_html ? (
                    <>
                      <EmbeddedContentHtml
                        contentHtml={content.content_html}
                        contentMarkdown={content.content_markdown}
                        markdownStatus={board.markdown_status}
                        themeMode={theme.palette.mode === 'dark' ? 'dark' : 'light'}
                        className="viewer"
                      />
                      {paidContentMoreButton}
                    </>
                  ) : null}
                  {content.images && content.images.length > 0 ? (
                    <div className={styles['content-images']}>
                      {content.images.map((image, index) => (
                        <div key={image.path} className={styles['content-thumbnail-image']}>
                          <button type="button" onClick={() => openGalleryViewer(index)}>
                            <OptimizedImage
                              src={image.url}
                              width={image.width}
                              height={image.height}
                              sizes={getCollageSizes(content.images?.length ?? 0)}
                            />
                          </button>
                        </div>
                      ))}
                    </div>
                  ) : null}
                  {content.images && content.images.length > 0 ? (
                    <Dialog
                      open={galleryViewerOpen}
                      onClose={closeGalleryViewer}
                      fullScreen
                      className={`vh-dialog ${styles['gallery-viewer-dialog']}`}
                    >
                      <DialogTitle
                        className={styles['dialog-title']}
                      >{`${galleryViewerIndex + 1}번째 이미지`}</DialogTitle>
                      <DialogContent className={styles['dialog-content']}>
                        <img src={content.images[galleryViewerIndex].url} alt="" />
                      </DialogContent>
                      <DialogActions className={styles['dialog-actions']}>
                        <Tooltip title="이전 이미지">
                          <button
                            type="button"
                            onClick={showPreviousGalleryImage}
                            className={`${styles['control-button']} ${styles['prev-button']}`}
                          >
                            <ArrowBackRoundedIcon />
                          </button>
                        </Tooltip>
                        <Tooltip title="다음 이미지">
                          <button
                            type="button"
                            onClick={showNextGalleryImage}
                            className={`${styles['control-button']} ${styles['next-button']}`}
                          >
                            <ArrowForwardRoundedIcon />
                          </button>
                        </Tooltip>
                        <Tooltip title="갤러리 닫기">
                          <button type="button" onClick={closeGalleryViewer} className={styles['close-button']}>
                            <CloseRoundedIcon />
                          </button>
                        </Tooltip>
                      </DialogActions>
                    </Dialog>
                  ) : null}
                  {hashtags.length > 0 ? (
                    <div className={styles['content-tags']}>
                      {hashtags.map((hashtag) => (
                        <span key={hashtag}>{`#${hashtag}`}</span>
                      ))}
                    </div>
                  ) : null}
                </div>
              </div>
            ) : null}
            {isYoutubeBoard && content.youtube_id ? (
              <div className={`${styles['board-container']} ${styles['youtube-board']}`}>
                <div className="paper paper-p0">
                  <YoutubeEmbed
                    ref={youtubePlayerReference}
                    videoId={content.youtube_id}
                    thumbnailImage={content.thumbnail_image ? content.thumbnail_image_url : undefined}
                  />
                </div>
                <div className="paper">
                  <strong>{`유튜브 공개: ${formatDateSimple(content.youtube_created_at)}`}</strong>
                  {content.summary ? (
                    <div className={styles['content-simple']}>
                      <YoutubeTimestampText
                        value={content.summary}
                        onTimestampClick={(seconds) => youtubePlayerReference.current?.seekTo(seconds)}
                      />
                    </div>
                  ) : null}
                  {hashtags.length > 0 ? (
                    <div className={styles['content-tags']}>
                      {hashtags.map((hashtag) => (
                        <span key={hashtag}>{`#${hashtag}`}</span>
                      ))}
                    </div>
                  ) : null}
                </div>
              </div>
            ) : null}
            {isFeedBoard ? (
              <div className={`${styles['board-container']} ${styles['feed-board']}`}>
                <div className="paper">
                  {content.content_simple ? (
                    <div className={styles['content-simple']}>{content.content_simple}</div>
                  ) : null}
                  {feedLinkPreviewUrls.length > 0 ? (
                    <div className={styles['link-previews']}>
                      {feedLinkPreviewUrls.map((url) => (
                        <LinkPreview key={url} href={url} preview={initialLinkPreviews[url] ?? null} />
                      ))}
                    </div>
                  ) : null}

                  {content.images && content.images.length > 0 ? (
                    <div className={styles['content-images']}>
                      {content.images.map((image) => (
                        <div key={image.path} className={styles['content-thumbnail-image']}>
                          <OptimizedImage
                            src={image.url}
                            width={image.width}
                            height={image.height}
                            sizes={getCollageSizes(content.images?.length ?? 0)}
                          />
                        </div>
                      ))}
                    </div>
                  ) : null}
                  {content.images && content.images.length > 0 ? (
                    <div className={styles['content-images']}>
                      {content.images.map((image, index) => (
                        <div key={image.path} className={styles['content-thumbnail-image']}>
                          <button type="button" onClick={() => openGalleryViewer(index)}>
                            <OptimizedImage
                              src={image.url}
                              width={image.width}
                              height={image.height}
                              sizes={getCollageSizes(content.images?.length ?? 0)}
                            />
                          </button>
                        </div>
                      ))}
                    </div>
                  ) : null}
                  {content.images && content.images.length > 0 ? (
                    <Dialog
                      open={galleryViewerOpen}
                      onClose={closeGalleryViewer}
                      fullScreen
                      className={`vh-dialog ${styles['gallery-viewer-dialog']}`}
                    >
                      <DialogTitle
                        className={styles['dialog-title']}
                      >{`${galleryViewerIndex + 1}번째 이미지`}</DialogTitle>
                      <DialogContent className={styles['dialog-content']}>
                        <img src={content.images[galleryViewerIndex].url} alt="" />
                      </DialogContent>
                      <DialogActions className={styles['dialog-actions']}>
                        <Tooltip title="이전 이미지">
                          <button
                            type="button"
                            onClick={showPreviousGalleryImage}
                            className={`${styles['control-button']} ${styles['prev-button']}`}
                          >
                            <ArrowBackRoundedIcon />
                          </button>
                        </Tooltip>
                        <Tooltip title="다음 이미지">
                          <button
                            type="button"
                            onClick={showNextGalleryImage}
                            className={`${styles['control-button']} ${styles['next-button']}`}
                          >
                            <ArrowForwardRoundedIcon />
                          </button>
                        </Tooltip>
                        <Tooltip title="갤러리 닫기">
                          <button type="button" onClick={closeGalleryViewer} className={styles['close-button']}>
                            <CloseRoundedIcon />
                          </button>
                        </Tooltip>
                      </DialogActions>
                    </Dialog>
                  ) : null}
                  {hashtags.length > 0 ? (
                    <div className={styles['content-tags']}>
                      {hashtags.map((hashtag) => (
                        <span key={hashtag}>{`#${hashtag}`}</span>
                      ))}
                    </div>
                  ) : null}
                </div>
              </div>
            ) : null}
            {isBasicBoard ? (
              <div className={`${styles['board-container']} ${styles['basic-board']}`}>
                <div className="paper">
                  {content.content_html ? (
                    <EmbeddedContentHtml
                      contentHtml={content.content_html}
                      contentMarkdown={content.content_markdown}
                      markdownStatus={board.markdown_status}
                      themeMode={theme.palette.mode === 'dark' ? 'dark' : 'light'}
                      className="viewer"
                    />
                  ) : null}
                  {content.attachments && content.attachments.length > 0 ? (
                    <div className={`${styles['content-attachments']} paper`}>
                      <ul>
                        {content.attachments.map((attachment) => (
                          <li key={attachment.id}>
                            <a href={attachment.url} download={attachment.file_name}>
                              <strong>{attachment.file_name}</strong>
                              <span>{`${Math.ceil(attachment.file_size / 1024)}KB`}</span>
                            </a>
                          </li>
                        ))}
                      </ul>
                    </div>
                  ) : null}
                  {hashtags.length > 0 ? (
                    <div className={styles['content-tags']}>
                      {hashtags.map((hashtag) => (
                        <span key={hashtag}>{`#${hashtag}`}</span>
                      ))}
                    </div>
                  ) : null}
                </div>
                {content.poll ? (
                  <div className="paper">
                    <div className={styles['content-poll']}>
                      {(() => {
                        const isPollEnded = isPastDateTime(content.poll.endsAt) || pollResult?.is_ended === true;

                        return (
                          <>
                            <strong>{content.poll.question}</strong>
                            <div className={styles.tail}>
                              <span className={styles.total}>{`${pollResult?.total_count ?? 0}명 투표`}</span>
                              {isPollEnded ? (
                                <span className={styles.end}>(종료됨)</span>
                              ) : (
                                <span className={styles.end}>({formatDateTimeFull(content.poll.endsAt)}에 종료)</span>
                              )}
                              {pollErrorMessage ? <p className={styles.fin}>{pollErrorMessage}</p> : null}
                            </div>

                            <ol>
                              {content.poll.options.map((option, optionIndex) => {
                                const optionResult = getPollOptionResult(optionIndex);

                                const selectedOptionIndex =
                                  typeof pollResult?.selected_option_index === 'number' &&
                                  pollResult.selected_option_index >= 0
                                    ? pollResult.selected_option_index
                                    : null;

                                const hasVoted = selectedOptionIndex !== null;
                                const shouldShowResult = hasVoted || isPollEnded;
                                const count = optionResult?.count ?? 0;
                                const percent = optionResult?.percent ?? 0;
                                const isSelected = selectedOptionIndex === optionIndex;

                                return (
                                  <li key={option.id}>
                                    {shouldShowResult ? (
                                      <div
                                        className={`${styles.option} ${isSelected ? styles.selected : styles['un-selected']}`}
                                      >
                                        <div
                                          className={`${styles.progress} ${option.image ? styles['stack-progress'] : ''}`}
                                        >
                                          <i style={{ width: `${percent}%` }} />
                                        </div>
                                        <div className={styles.label}>
                                          {option.image ? (
                                            <OptimizedImage
                                              src={option.image.url}
                                              width={option.image.width}
                                              height={option.image.height}
                                              sizes="127px"
                                            />
                                          ) : null}
                                          <span>{option.label}</span>
                                        </div>
                                        <span>{`(${count}명) ${percent}%`}</span>
                                      </div>
                                    ) : (
                                      <button
                                        type="button"
                                        onClick={() => void submitPoll(optionIndex)}
                                        disabled={isSubmittingPoll}
                                      >
                                        {isSubmittingPoll ? <LoadingIndicator size={20} /> : null}
                                        <div className={styles.label}>
                                          {option.image ? (
                                            <OptimizedImage
                                              src={option.image.url}
                                              width={option.image.width}
                                              height={option.image.height}
                                              sizes="127px"
                                            />
                                          ) : null}
                                          <span>{option.label}</span>
                                        </div>
                                      </button>
                                    )}
                                  </li>
                                );
                              })}
                            </ol>
                          </>
                        );
                      })()}
                    </div>
                  </div>
                ) : null}
                {draw ? (
                  <div className="paper">
                    <div className={styles['content-draw']}>
                      {draw.is_completed ? (
                        <p className={styles.warning}>추첨 이벤트가 완료되었습니다.</p>
                      ) : draw.draw_type === 'first_come' ? (
                        <p className={styles.info}>{`선착순 ${draw.draw_limit ?? 0}명 추첨 이벤트가 진행중입니다.`}</p>
                      ) : (
                        <p
                          className={styles.info}
                        >{`${draw.draw_ends_at ? formatDateTimeDetail(draw.draw_ends_at) : ''}까지 댓글을 남긴 회원 중 ${
                          draw.draw_limit ?? 0
                        }명을 무작위 추첨합니다.`}</p>
                      )}
                      {!draw.is_completed ? (
                        <p className={styles.warning}>
                          하나의 계정으로 여러번 댓글을 작성하셔도 단 하나의 댓글로만 추첨됩니다. (확률에 영향 없음)
                        </p>
                      ) : null}

                      {draw.can_view_draws && draw.winners.length > 0 ? (
                        <>
                          <p className={styles.info}>당첨자 목록은 글 작성자와 매니저만 보실 수 있어요.</p>
                          <table>
                            <colgroup>
                              <col style={{ width: 100 }} />
                              <col />
                            </colgroup>
                            <thead>
                              <tr>
                                <th scope="col">당첨 번호</th>
                                <th scope="col">당첨자</th>
                              </tr>
                            </thead>
                            <tbody>
                              {draw.winners.map((winner) => (
                                <tr key={winner.id}>
                                  <td>{winner.draw_order}</td>
                                  <td>
                                    <div>
                                      <Avatar
                                        src={winner.author_avatar_url || '/broken-image.jpg'}
                                        alt={winner.author_name}
                                      />
                                      <cite>
                                        {winner.author_name}
                                        {winner.author_email ? ` (${maskEmail(winner.author_email)})` : null}
                                      </cite>
                                    </div>
                                  </td>
                                </tr>
                              ))}
                            </tbody>
                          </table>
                        </>
                      ) : null}
                    </div>
                  </div>
                ) : null}
              </div>
            ) : null}
            <div className="paper">
              <header className={styles['content-header']}>
                <div className={styles['author-profile']}>
                  <div className={styles.avatar}>
                    <Avatar src={content.author_avatar_url || '/broken-image.jpg'} alt={content.author_name} />
                  </div>
                  <div className={styles.info}>
                    <div className={styles.name}>
                      <cite>
                        <CommunityMemberMenu
                          siteName={siteName}
                          name={content.author_name}
                          boardName={board?.board_key}
                          boardLabel={board?.board_label}
                        />
                      </cite>
                      {authorRoleLabel ? (
                        <em>
                          <span>{authorRoleLabel}</span>
                          {content.author_manage_icon?.iconUrl ? (
                            <img src={content.author_manage_icon.iconUrl} alt={authorRoleLabel} />
                          ) : null}
                        </em>
                      ) : content.author_level ? (
                        <em>
                          <span>{content.author_level.name}</span>
                          {content.author_level.iconUrl ? (
                            <img src={content.author_level.iconUrl} alt={content.author_level.name} />
                          ) : null}
                        </em>
                      ) : null}
                    </div>
                    <div className={styles.datetime}>
                      <span aria-label="게시일">
                        {formatDateTimeDetail(content.published_at || content.created_at)}
                      </span>
                      {content.edited_at ? <span>{`(수정됨)`}</span> : null}
                      <span aria-label="조회수">
                        <VisibilityOutlinedIcon /> {postCount}
                      </span>
                      <ReviewRating rating={content.review_rating} />
                    </div>
                  </div>
                  {canEdit ? (
                    <Anchor href={editHref} className={styles['edit-link']}>
                      <span>글 수정</span>
                      <EditNoteRoundedIcon />
                    </Anchor>
                  ) : null}
                </div>
              </header>
            </div>

            <div className={styles.options}>
              <div className={styles.buttons}>
                <div className={styles['button-basics']}>
                  {postActionButtons}
                  {postManageButtons}
                </div>
                <div className={styles['button-purchase']}>
                  {paidContentActionButtons}
                  <MoreMenu
                    targetType="post"
                    siteName={siteName}
                    boardName={boardName}
                    contentId={contentId}
                    menuItems={postMenuItems}
                  />
                </div>
              </div>
            </div>
            {seriesList}
          </article>
          {content.published_status === 'published' ? (
            <Comment
              siteName={siteName}
              boardName={boardName}
              contentId={content.id}
              slug={content.slug}
              isCommentEnabled={content.is_comment !== false}
              getVideoCurrentTime={
                isYoutubeBoard && content.youtube_id
                  ? () => youtubePlayerReference.current?.getCurrentTime() ?? null
                  : undefined
              }
              onVideoTimestampClick={
                isYoutubeBoard && content.youtube_id
                  ? (seconds) => youtubePlayerReference.current?.seekTo(seconds)
                  : undefined
              }
              initialData={initialComments}
              isPostDonationAvailable={content.is_post_donation_available === true}
              canViewSubscriptionComments={content.can_view_subscription_comments}
              canWriteSubscriptionComments={content.can_write_subscription_comments}
              guidelineDialogData={guidelineDialogData}
            />
          ) : null}
        </div>
        {isCommunity && !isMobile ? (
          <aside>
            <UserInfo />
            <PostCountTableList />
            <RecentTableList />
          </aside>
        ) : null}
      </div>
    </Container>
  );
}
