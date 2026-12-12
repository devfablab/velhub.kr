'use client';

import { type ReactNode, useEffect, useState } from 'react';
import ErrorOutlineRoundedIcon from '@mui/icons-material/ErrorOutlineRounded';
import StarHalfRoundedIcon from '@mui/icons-material/StarHalfRounded';
import StarRoundedIcon from '@mui/icons-material/StarRounded';
import { Tooltip } from '@mui/material';
import { formatDateTimeDetail } from '@/lib/utils';
import styles from '@/app/comments.module.sass';

export type ReviewItem = {
  id: string;
  createdAt: string;
  rating: number;
  content: string;
  isMine: boolean;
  isWordingBlinded: boolean;
  profileName?: string | null;
};

export function useReviews({
  siteName,
  boardName,
  contentId,
  reviewVersion,
}: {
  siteName: string;
  boardName: string;
  contentId: string;
  reviewVersion?: number;
}) {
  const isEnabled = reviewVersion !== undefined;
  const [reviews, setReviews] = useState<ReviewItem[]>([]);
  const [canView, setCanView] = useState(false);

  useEffect(() => {
    if (!isEnabled || !siteName) {
      return;
    }

    let isActive = true;

    fetch(`/api/boards/${boardName}/${contentId}/reviews?siteName=${encodeURIComponent(siteName)}`, {
      credentials: 'include',
      cache: 'no-store',
    })
      .then((response) =>
        response.ok ? (response.json() as Promise<{ canView?: boolean; reviews?: ReviewItem[] }>) : null,
      )
      .then((result) => {
        if (!isActive) return;

        setCanView(result?.canView === true);
        setReviews(Array.isArray(result?.reviews) ? result.reviews : []);
      })
      .catch(() => undefined);

    return () => {
      isActive = false;
    };
  }, [boardName, contentId, isEnabled, reviewVersion, siteName]);

  return { reviews, canView: isEnabled && canView };
}

export function ReviewPanel({
  siteName,
  boardName,
  contentId,
  reviewVersion,
  children,
}: {
  siteName: string;
  boardName: string;
  contentId: string;
  reviewVersion?: number;
  children?: ReactNode;
}) {
  const { reviews, canView } = useReviews({ siteName, boardName, contentId, reviewVersion });
  const [isShowingReviews, setIsShowingReviews] = useState(false);
  const hasComments = Boolean(children);
  const isReviewVisible = canView && (isShowingReviews || !hasComments);

  if (!canView) {
    return children ?? null;
  }

  return (
    <>
      <section className={`${styles['comment-section']} paper`}>
        <div className={styles['comment-items']}>
          <div className={styles['comment-items-sorting']}>
            {hasComments ? (
              <button
                type="button"
                className={`button small ${isReviewVisible ? 'action' : 'submit'}`}
                onClick={() => setIsShowingReviews(false)}
              >
                댓글보기
              </button>
            ) : null}
            <button
              type="button"
              className={`button small ${isReviewVisible ? 'submit' : 'action'}`}
              onClick={() => setIsShowingReviews(true)}
            >
              리뷰보기
            </button>
          </div>
          {isReviewVisible ? <ReviewList reviews={reviews} /> : null}
        </div>
      </section>
      {hasComments ? <div style={{ display: isReviewVisible ? 'none' : undefined }}>{children}</div> : null}
    </>
  );
}

export default function ReviewList({ reviews }: { reviews: ReviewItem[] }) {
  if (reviews.length === 0) {
    return (
      <p className={styles['comment-0']}>
        <StarHalfRoundedIcon sx={{ width: 57, height: 57 }} />
        <span>아직 남은 리뷰가 없습니다.</span>
      </p>
    );
  }

  return reviews.map((review) => (
    <div key={review.id} className={styles['comment-item']}>
      <div className={styles['comment-detail']}>
        <div className={styles['comment-author-info']}>
          <cite>익명</cite>
          <span className={styles['author-type']}>리뷰 작성자</span>
          <Tooltip title="평점" enterTouchDelay={0}>
            <span className={styles['author-lv']}>
              <StarRoundedIcon fontSize="small" sx={{ color: 'warning.main' }} />
              <span>{review.rating.toFixed(1)}</span>
            </span>
          </Tooltip>
          {review.isMine ? (
            <span className={styles['author-type']}>
              {review.profileName ? `${review.profileName} 프로필로 작성` : '본인'}
            </span>
          ) : null}
        </div>
        <div className={styles['comment-content']}>
          {review.isMine && review.isWordingBlinded ? (
            <div className="paper" style={{ marginBottom: '7px' }}>
              <p className="alert error" role="alert">
                <ErrorOutlineRoundedIcon />
                <span>워딩 프로파일러에 의해 리뷰가 비공개 처리되었습니다. 혐오 표현은 사용하실 수 없어요.</span>
              </p>
            </div>
          ) : null}
          <p>{review.content}</p>
        </div>
        <div className={styles.options}>
          <time>{formatDateTimeDetail(review.createdAt)}</time>
        </div>
      </div>
    </div>
  ));
}
