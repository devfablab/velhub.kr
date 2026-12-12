'use client';

import { useRef, useState } from 'react';
import CloseRoundedIcon from '@mui/icons-material/CloseRounded';
import DeleteOutlineRoundedIcon from '@mui/icons-material/DeleteOutlineRounded';
import EditRoundedIcon from '@mui/icons-material/EditRounded';
import ErrorOutlineRoundedIcon from '@mui/icons-material/ErrorOutlineRounded';
import InfoOutlineRoundedIcon from '@mui/icons-material/InfoOutlineRounded';
import PushPinOutlinedIcon from '@mui/icons-material/PushPinOutlined';
import SubdirectoryArrowRightRoundedIcon from '@mui/icons-material/SubdirectoryArrowRightRounded';
import ThumbDownAltRoundedIcon from '@mui/icons-material/ThumbDownAltRounded';
import ThumbDownOffAltRoundedIcon from '@mui/icons-material/ThumbDownOffAltRounded';
import ThumbUpAltRoundedIcon from '@mui/icons-material/ThumbUpAltRounded';
import ThumbUpOffAltRoundedIcon from '@mui/icons-material/ThumbUpOffAltRounded';
import {
  Chip,
  Dialog,
  DialogActions,
  DialogContent,
  DialogContentText,
  DialogTitle,
  Drawer,
  useMediaQuery,
  useTheme,
  Tooltip,
} from '@mui/material';
import type { ReportTargetType } from '@/lib/reports/guidelines';
import type { SiteEmoticon } from '@/lib/service/emoticon';
import { formatDateTimeDetail } from '@/lib/utils';
import CommentForm, { type CommentImageChange } from '@/components/comments/CommentForm';
import CommentText from '@/components/comments/CommentText';
import Avatar from '@/components/customUI/Avatar';
import { LoadingIndicator } from '@/components/LoadingIndicator';
import OptimizedImage from '@/components/OptimizedImage';
import MoreMenu, { type ReportMenuItem } from '../buttons/MoreMenu';
import CommunityMemberMenu from '../service/community/CommunityMemberMenu';
import styles from '@/app/comments.module.sass';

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

type ConfirmAction = 'delete' | 'blind' | 'unblind' | 'pin' | 'unpin' | null;

type PollChoice = {
  option_index: number;
  label: string;
};

export type CommentData = {
  id: string;
  created_at: string;
  parent_id: string | null;
  reply_to_id: string | null;
  reply_to_author_name: string;
  content: string | null;
  is_deleted: boolean;
  deleted_at: string | null;
  is_blinded: boolean;
  is_wording_blinded?: boolean;
  is_pinned: boolean;
  donation_amount: number | null;
  image_url?: string;
  image_width?: number | null;
  image_height?: number | null;
  is_locked: boolean;
  blinded_at: string | null;
  blinded_message: string | null;
  author_name: string;
  author_avatar_url: string;
  author_membership_badge_url?: string | null;
  author_membership_badge_width?: number | null;
  author_membership_badge_height?: number | null;
  author_level: AuthorLevel | null;
  author_role: AuthorRole;
  author_manage_roles: AuthorManageRole[];
  author_manage_icon: AuthorManageIcon | null;
  is_author: boolean;
  is_me: boolean;
  can_edit: boolean;
  can_delete: boolean;
  can_blind: boolean;
  can_unblind: boolean;
  can_pin: boolean;
  poll_choice: PollChoice | null;
  like_count: number;
  is_liked: boolean;
  dislike_count: number;
  is_disliked: boolean;
  author_can_use_emoticon?: boolean;
  replies: CommentData[];
};

type Props = {
  siteName: string;
  boardName: string;
  contentId: string;
  isStaff: string;
  isCommunity: boolean;
  boardLabel: string;
  reportTargetType?: ReportTargetType;
  isCommentLikeEnabled?: boolean;
  isCommentDislikeEnabled?: boolean;
  canInteract?: boolean;
  comment: CommentData;
  depth?: 0 | 1;
  activeReplyTargetId: string;
  isSubmitting: boolean;
  avatarUrl: string;
  avatarAlt: string;
  myPollChoiceLabel: string;
  canUploadImage?: boolean;
  emoticons?: SiteEmoticon[];
  canUseEmoticon?: boolean;
  getVideoCurrentTime?: () => number | null;
  onVideoTimestampClick?: (seconds: number) => void;
  onReplyClick: (comment: CommentData) => void;
  onCancelReply: () => void;
  onCreateReply: (parentId: string, content: string, image: CommentImageChange) => Promise<string | void>;
  onEdit: (commentId: string, content: string, image: CommentImageChange) => Promise<string | void>;
  onDelete: (commentId: string) => Promise<void>;
  onBlind: (commentId: string) => Promise<void>;
  onUnblind: (commentId: string) => Promise<void>;
  onLike: (commentId: string) => Promise<void>;
  onDislike: (commentId: string) => Promise<void>;
  pinnedCommentId: string;
  onPin: (commentId: string, isPinned: boolean) => Promise<void>;
};

function formatDateTime(value: string) {
  return formatDateTimeDetail(value);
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

export default function CommentItem({
  siteName,
  boardName,
  contentId,
  isStaff,
  isCommunity,
  boardLabel,
  reportTargetType = 'comment',
  isCommentLikeEnabled = true,
  isCommentDislikeEnabled = false,
  canInteract = true,
  comment,
  depth = 0,
  activeReplyTargetId,
  isSubmitting,
  avatarUrl,
  avatarAlt,
  myPollChoiceLabel,
  canUploadImage = false,
  emoticons = [],
  canUseEmoticon = false,
  getVideoCurrentTime,
  onVideoTimestampClick,
  onReplyClick,
  onCancelReply,
  onCreateReply,
  onEdit,
  onDelete,
  onBlind,
  onUnblind,
  onLike,
  onDislike,
  pinnedCommentId,
  onPin,
}: Props) {
  const [isEditing, setIsEditing] = useState(false);
  const [confirmAction, setConfirmAction] = useState<ConfirmAction>(null);
  const [isReacting, setIsReacting] = useState(false);
  const isReactingRef = useRef(false);

  const roleLabel = getAuthorRoleLabel(comment.author_role);
  const hiddenNotice =
    comment.content === null && !comment.is_wording_blinded
      ? comment.is_deleted
        ? '삭제된 댓글입니다.'
        : comment.is_blinded
          ? '숨겨진 댓글입니다.'
          : ''
      : '';
  const isReplyFormOpen = activeReplyTargetId === comment.id;

  const theme = useTheme();
  const isNotMobile = useMediaQuery(theme.breakpoints.up('lg'));
  const isMobile = !isNotMobile;

  const confirmDialog = (() => {
    if (confirmAction === 'delete') {
      return {
        title: '댓글 삭제',
        content: '정말로 댓글을 삭제하시겠습니까?\n삭제된 댓글은 매니저만 복구할 수 있습니다.',
        cancelLabel: '취소',
        confirmLabel: '삭제',
        confirmClassName: 'delete-button',
        onConfirm: async () => {
          setConfirmAction(null);
          await onDelete(comment.id);
        },
      };
    }

    if (confirmAction === 'blind') {
      return {
        title: '댓글 숨김',
        content: '정말로 댓글을 숨김 처리하시겠습니까?',
        cancelLabel: '취소',
        confirmLabel: '숨김',
        confirmClassName: '',
        onConfirm: async () => {
          setConfirmAction(null);
          await onBlind(comment.id);
        },
      };
    }

    if (confirmAction === 'unblind') {
      return {
        title: '댓글 숨김 취소',
        content: '정말로 댓글 숨김을 취소하시겠습니까?',
        cancelLabel: '취소',
        confirmLabel: '숨김 취소',
        confirmClassName: '',
        onConfirm: async () => {
          setConfirmAction(null);
          await onUnblind(comment.id);
        },
      };
    }

    if (confirmAction === 'pin') {
      return {
        title: '댓글 고정',
        content:
          pinnedCommentId && pinnedCommentId !== comment.id
            ? '이미 고정된 댓글이 있습니다.\n기존 댓글을 내리고 이 댓글을 상단에 고정하시겠어요?'
            : '해당 댓글을 상단에 고정하시겠어요?',
        cancelLabel: '취소',
        confirmLabel: '고정',
        confirmClassName: '',
        onConfirm: async () => {
          setConfirmAction(null);
          await onPin(comment.id, true);
        },
      };
    }

    if (confirmAction === 'unpin') {
      return {
        title: '댓글 고정 취소',
        content: '댓글 고정이 취소됩니다.\n고정을 취소하시겠어요?',
        cancelLabel: '닫기',
        confirmLabel: '고정 취소',
        confirmClassName: '',
        onConfirm: async () => {
          setConfirmAction(null);
          await onPin(comment.id, false);
        },
      };
    }

    return {
      title: '',
      content: '',
      cancelLabel: '취소',
      confirmLabel: '',
      confirmClassName: '',
      onConfirm: async () => undefined,
    };
  })();

  const canReact =
    canInteract && !comment.is_deleted && !comment.is_blinded && (isCommentLikeEnabled || isCommentDislikeEnabled);
  const canReply = canInteract && depth === 0 && !comment.is_deleted && !comment.is_blinded;
  const commentMenuItems: ReportMenuItem[] = [
    ...(comment.can_pin
      ? [
          {
            label: comment.is_pinned ? '댓글 고정 취소' : '댓글 고정',
            icon: <PushPinOutlinedIcon fontSize="small" />,
            disabled: isSubmitting,
            onClick: () => setConfirmAction(comment.is_pinned ? 'unpin' : 'pin'),
          },
        ]
      : []),
    ...(comment.can_edit
      ? [
          {
            label: '수정',
            icon: <EditRoundedIcon fontSize="small" />,
            disabled: isSubmitting || isEditing,
            onClick: () => setIsEditing(true),
          },
        ]
      : []),
    ...(comment.can_delete || isStaff
      ? [
          {
            label: '삭제',
            icon: <DeleteOutlineRoundedIcon fontSize="small" />,
            disabled: isSubmitting,
            onClick: () => setConfirmAction('delete'),
          },
        ]
      : []),
  ];

  async function handleEdit(content: string, image: CommentImageChange) {
    const submitError = await onEdit(comment.id, content, image);

    if (!submitError) {
      setIsEditing(false);
    }

    return submitError;
  }

  async function handleReplySubmit(content: string, image: CommentImageChange) {
    return onCreateReply(comment.id, content, image);
  }

  async function handleLike() {
    if (isReactingRef.current) {
      return;
    }

    try {
      isReactingRef.current = true;
      setIsReacting(true);
      await onLike(comment.id);
    } finally {
      isReactingRef.current = false;
      setIsReacting(false);
    }
  }

  async function handleDislike() {
    if (isReactingRef.current) {
      return;
    }

    try {
      isReactingRef.current = true;
      setIsReacting(true);
      await onDislike(comment.id);
    } finally {
      isReactingRef.current = false;
      setIsReacting(false);
    }
  }

  return (
    <div className={`${styles['comment-item']} ${depth === 1 ? styles['comment-reply-item'] : ''}`}>
      <Avatar
        src={comment.author_avatar_url || '/broken-image.jpg'}
        alt={comment.author_name}
        sx={{ width: 28, height: 28, position: 'relative', top: 5 }}
      />
      <div className={styles['comment-detail']}>
        <div className={styles['comment-author-info']}>
          <cite>
            {isCommunity ? (
              <CommunityMemberMenu
                siteName={siteName}
                name={comment.author_name}
                boardName={boardName}
                boardLabel={boardLabel}
              />
            ) : (
              comment.author_name
            )}
          </cite>
          {comment.author_membership_badge_url ? (
            <OptimizedImage
              className={styles['membership-fan-badge']}
              src={comment.author_membership_badge_url}
              width={comment.author_membership_badge_width}
              height={comment.author_membership_badge_height}
              sizes="16px"
              alt="멤버십팬 배지"
            />
          ) : null}

          {roleLabel ? (
            <span className={styles['author-manager']}>
              <span>{roleLabel}</span>
              {comment.author_manage_icon?.iconUrl ? (
                <img src={comment.author_manage_icon.iconUrl} alt={roleLabel} />
              ) : null}
            </span>
          ) : comment.author_level ? (
            <span className={styles['author-lv']}>
              <span>{comment.author_level.name}</span>
              {comment.author_level.iconUrl ? (
                <img src={comment.author_level.iconUrl} alt={comment.author_level.name} />
              ) : null}
            </span>
          ) : null}

          {comment.is_author ? <span className={styles['author-type']}>글 작성자</span> : null}
          {comment.is_me ? <span className={styles['author-type']}>본인</span> : null}
          {comment.is_pinned ? <span className={styles['author-type']}>댓글 고정됨</span> : null}
          {isStaff ? (
            <>
              {comment.is_deleted ? <span className={styles['comment-status']}>삭제된 댓글</span> : null}
              {comment.is_locked ? <span className={styles['comment-status']}>복구 불가</span> : null}
            </>
          ) : null}
          {canInteract ? (
            <MoreMenu
              targetType={reportTargetType}
              siteName={siteName}
              boardName={boardName}
              contentId={contentId}
              commentId={comment.id}
              menuItems={commentMenuItems}
            />
          ) : null}
        </div>

        {isEditing ? (
          <CommentForm
            defaultValue={comment.content ?? ''}
            submitLabel="수정"
            isSubmitting={isSubmitting}
            canUploadImage={canUploadImage}
            emoticons={emoticons}
            canUseEmoticon={canUseEmoticon}
            defaultImageUrl={comment.image_url ?? ''}
            onSubmit={handleEdit}
            onCancel={() => setIsEditing(false)}
            avatarUrl={avatarUrl}
            avatarAlt={avatarAlt}
            pollChoiceLabel={comment.poll_choice?.label}
            getVideoCurrentTime={getVideoCurrentTime}
          />
        ) : (
          <div className={styles['comment-content']}>
            {comment.parent_id && comment.reply_to_author_name ? (
              <strong className={styles['reply-to']}>{comment.reply_to_author_name} </strong>
            ) : null}
            {comment.is_me && comment.is_wording_blinded ? (
              <div className="paper" style={{ marginBottom: '7px' }}>
                <p className="alert error" role="alert">
                  <ErrorOutlineRoundedIcon />
                  <span>워딩 프로파일러에 의해 댓글이 비공개 처리되었습니다. 혐오 표현은 사용하실 수 없어요.</span>
                </p>
              </div>
            ) : null}
            {hiddenNotice ? (
              <div className="paper" style={{ marginBottom: '7px' }}>
                <p className="alert info">
                  <InfoOutlineRoundedIcon />
                  <span>{hiddenNotice}</span>
                </p>
              </div>
            ) : null}
            {comment.donation_amount ? (
              <Chip
                label={`후원 ${comment.donation_amount.toLocaleString()}원`}
                size="small"
                className="chip success"
                sx={{ mb: 1 }}
              />
            ) : null}
            {comment.content ? (
              <p>
                <CommentText
                  value={comment.content}
                  emoticons={comment.author_can_use_emoticon ? emoticons : undefined}
                  onTimestampClick={onVideoTimestampClick}
                />
              </p>
            ) : null}
            {comment.image_url ? (
              <OptimizedImage
                className={styles['comment-image']}
                src={comment.image_url}
                width={comment.image_width}
                height={comment.image_height}
                sizes="(max-width: 807px) 50vw, 404px"
                alt="댓글 이미지"
              />
            ) : null}
            {comment.poll_choice ? <blockquote>선택한 항목: {comment.poll_choice.label}</blockquote> : null}
          </div>
        )}

        {comment.blinded_message ? (
          <div className="paper" style={{ marginBottom: '7px' }}>
            <p className="alert error" role="alert">
              <ErrorOutlineRoundedIcon />
              <span>{comment.blinded_message}</span>
            </p>
          </div>
        ) : null}

        <div className={styles.options}>
          <time>{formatDateTime(comment.created_at)}</time>

          {canReact || canReply ? (
            <div className={styles.reactions}>
              {canReact && isCommentLikeEnabled ? (
                <Tooltip title={comment.is_liked ? '좋아요 취소' : '좋아요'}>
                  <button
                    type="button"
                    onClick={() => void handleLike()}
                    disabled={isSubmitting || isReacting}
                    className={comment.is_liked ? styles.active : undefined}
                    aria-pressed={Boolean(comment.is_liked)}
                  >
                    {comment.is_liked ? <ThumbUpAltRoundedIcon /> : <ThumbUpOffAltRoundedIcon />}
                  </button>
                </Tooltip>
              ) : null}

              {canReact && isCommentDislikeEnabled ? (
                <Tooltip title={comment.is_disliked ? '싫어요 취소' : '싫어요'}>
                  <button
                    type="button"
                    onClick={() => void handleDislike()}
                    disabled={isSubmitting || isReacting}
                    className={comment.is_disliked ? styles.active : undefined}
                    aria-pressed={Boolean(comment.is_disliked)}
                  >
                    {comment.is_disliked ? <ThumbDownAltRoundedIcon /> : <ThumbDownOffAltRoundedIcon />}
                  </button>
                </Tooltip>
              ) : null}

              {canReply ? (
                <Tooltip title="답글 달기">
                  <button type="button" onClick={() => onReplyClick(comment)} disabled={isSubmitting}>
                    <SubdirectoryArrowRightRoundedIcon />
                  </button>
                </Tooltip>
              ) : null}
            </div>
          ) : null}
        </div>

        {isReplyFormOpen ? (
          <CommentForm
            replyTargetName={comment.author_name}
            submitLabel="답글 등록"
            isSubmitting={isSubmitting}
            canUploadImage={canUploadImage}
            emoticons={emoticons}
            canUseEmoticon={canUseEmoticon}
            onSubmit={handleReplySubmit}
            onCancel={onCancelReply}
            avatarUrl={avatarUrl}
            avatarAlt={avatarAlt}
            pollChoiceLabel={myPollChoiceLabel}
            getVideoCurrentTime={getVideoCurrentTime}
          />
        ) : null}

        {depth === 0 && comment.replies.length > 0 ? (
          <div className={styles['comment-replies']}>
            {comment.replies.map((reply) => (
              <CommentItem
                siteName={siteName}
                boardName={boardName}
                contentId={contentId}
                isStaff={isStaff}
                isCommunity={isCommunity}
                boardLabel={boardLabel}
                reportTargetType={reportTargetType}
                isCommentLikeEnabled={isCommentLikeEnabled}
                isCommentDislikeEnabled={isCommentDislikeEnabled}
                canInteract={canInteract}
                key={reply.id}
                comment={reply}
                depth={1}
                activeReplyTargetId={activeReplyTargetId}
                isSubmitting={isSubmitting}
                onReplyClick={onReplyClick}
                onCancelReply={onCancelReply}
                onCreateReply={onCreateReply}
                onEdit={onEdit}
                onDelete={onDelete}
                onBlind={onBlind}
                onUnblind={onUnblind}
                onLike={onLike}
                onDislike={onDislike}
                pinnedCommentId={pinnedCommentId}
                onPin={onPin}
                avatarUrl={avatarUrl}
                avatarAlt={avatarAlt}
                myPollChoiceLabel={myPollChoiceLabel}
                canUploadImage={canUploadImage}
                emoticons={emoticons}
                canUseEmoticon={canUseEmoticon}
                getVideoCurrentTime={getVideoCurrentTime}
                onVideoTimestampClick={onVideoTimestampClick}
              />
            ))}
          </div>
        ) : null}
      </div>

      {isMobile ? (
        <Drawer
          anchor="bottom"
          open={Boolean(confirmAction)}
          onClose={() => setConfirmAction(null)}
          className="VhiDrawer-bottom VhiDrawer-bottom-service"
          slotProps={{ paper: { 'aria-labelledby': 'components-comments-comment-item-drawer-title' } }}
        >
          <h2 id="components-comments-comment-item-drawer-title">{confirmDialog.title}</h2>
          <Tooltip title={`${confirmDialog.title} 닫기`}>
            <button type="button" className="close-button" onClick={() => setConfirmAction(null)}>
              <CloseRoundedIcon />
            </button>
          </Tooltip>
          <div className="VhiDrawer-bottom-content">
            <p style={{ whiteSpace: 'pre-wrap', overflowWrap: 'anywhere' }}>{confirmDialog.content}</p>
          </div>
          <div className="drawer-dialog-actions">
            <button type="button" onClick={() => setConfirmAction(null)} className="cancel-button">
              {confirmDialog.cancelLabel}
            </button>
            <button
              type="button"
              onClick={() => void confirmDialog.onConfirm()}
              disabled={isSubmitting}
              className={confirmDialog.confirmClassName || undefined}
            >
              {isSubmitting ? <LoadingIndicator size={20} /> : null}
              {confirmDialog.confirmLabel}
            </button>
          </div>
        </Drawer>
      ) : (
        <Dialog
          open={Boolean(confirmAction)}
          onClose={() => setConfirmAction(null)}
          fullWidth
          maxWidth="xs"
          className="vh-dialog vh-alert-dialog"
        >
          <DialogTitle>{confirmDialog.title}</DialogTitle>
          <Tooltip title={`${confirmDialog.title} 닫기`}>
            <button type="button" className="close-button" onClick={() => setConfirmAction(null)}>
              <CloseRoundedIcon />
            </button>
          </Tooltip>
          <DialogContent>
            <DialogContentText sx={{ whiteSpace: 'pre-wrap', overflowWrap: 'anywhere' }}>
              {confirmDialog.content}
            </DialogContentText>
          </DialogContent>
          <DialogActions>
            <button type="button" onClick={() => setConfirmAction(null)} className="cancel-button">
              {confirmDialog.cancelLabel}
            </button>
            <button
              type="button"
              onClick={() => void confirmDialog.onConfirm()}
              disabled={isSubmitting}
              className={confirmDialog.confirmClassName || undefined}
            >
              {isSubmitting ? <LoadingIndicator size={20} /> : null}
              {confirmDialog.confirmLabel}
            </button>
          </DialogActions>
        </Dialog>
      )}
    </div>
  );
}
