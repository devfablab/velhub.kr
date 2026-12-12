'use client';

import { useMemo } from 'react';
import Giscus from '@giscus/react';
import SmsOutlinedIcon from '@mui/icons-material/SmsOutlined';
import { DiscussionEmbed } from 'disqus-react';
import type { SiteGuidelineDialogData } from '@/lib/site/siteGuidelines.server';
import CommentList from '@/components/comments/CommentList';
import type { CommentsResponse } from '@/components/comments/CommentList';
import { ReviewPanel } from '@/components/comments/ReviewList';
import Avatar from '@/components/customUI/Avatar';
import SiteGuidelineActions from '../buttons/SiteGuidelineActions';
import { useSiteHeader } from '@/app/(site)/[siteName]/SiteHeaderContext';
import styles from '@/app/comments.module.sass';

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

type Props = {
  siteName: string;
  boardName: string;
  contentId: string;
  isCommentEnabled: boolean;
  commentProvider?: CommentProvider | null;
  giscusSettings?: GiscusSettings | null;
  themeMode?: 'light' | 'dark' | null;
  title?: string | null;
  slug?: string | null;
  getVideoCurrentTime?: () => number | null;
  onVideoTimestampClick?: (seconds: number) => void;
  initialData?: CommentsResponse | null;
  isPostDonationAvailable?: boolean;
  canViewSubscriptionComments?: boolean;
  canWriteSubscriptionComments?: boolean;
  guidelineDialogData?: SiteGuidelineDialogData | null;
  reviewVersion?: number;
};

const DISQUS_SHORTNAME = process.env.NEXT_PUBLIC_DISQUS_SHORTNAME ?? '';

export default function Comment({
  siteName,
  boardName,
  contentId,
  isCommentEnabled,
  commentProvider,
  giscusSettings,
  themeMode,
  title,
  slug,
  getVideoCurrentTime,
  onVideoTimestampClick,
  initialData,
  isPostDonationAvailable = false,
  canViewSubscriptionComments = true,
  canWriteSubscriptionComments = true,
  guidelineDialogData,
  reviewVersion = 0,
}: Props) {
  const siteHeader = useSiteHeader();
  const disqusUrl = useMemo(() => {
    if (typeof window === 'undefined') {
      return '';
    }

    return `${window.location.origin}/${siteName}/${boardName}/${slug}`;
  }, [siteName, boardName, slug]);

  const reviewProps = { siteName, boardName, contentId, reviewVersion };
  const reviewPanel = <ReviewPanel {...reviewProps} />;

  const isExternalProvider = boardName === 'b' && (commentProvider === 'giscus' || commentProvider === 'disqus');

  if (isExternalProvider && !canWriteSubscriptionComments) {
    return reviewPanel;
  }

  if (!canViewSubscriptionComments) {
    return (
      <ReviewPanel {...reviewProps}>
        <section className={`${styles['comment-section']} paper`}>
          <div className={styles['comment-headline']}>
            <strong>
              <span>댓글</span>
            </strong>
          </div>
          {isCommentEnabled ? (
            <div className={styles.textarea}>
              <Avatar
                src={siteHeader?.avatar || '/broken-image.jpg'}
                alt={siteHeader?.nickname || siteHeader?.userName || '알 수 없음'}
                sx={{ width: 28, height: 28, position: 'absolute', top: 12, left: 12 }}
              />
              <p>구독하시면 댓글을 남기실 수 있습니다.</p>
              <div className={styles.options}>
                <div className={styles.submit}>등록</div>
              </div>
            </div>
          ) : null}
          <div className={styles['comment-items']}>
            <p className={styles['comment-0']}>
              <SmsOutlinedIcon sx={{ width: 57, height: 57 }} />
              <span>구독하시면 댓글을 보실 수 있습니다.</span>
            </p>
          </div>
        </section>
      </ReviewPanel>
    );
  }

  if (boardName === 'b') {
    if (commentProvider === 'velhub') {
      return (
        <CommentList
          siteName={siteName}
          boardName={boardName}
          contentId={contentId}
          contentSlug={slug ?? contentId}
          isCommentEnabled={isCommentEnabled}
          getVideoCurrentTime={getVideoCurrentTime}
          onVideoTimestampClick={onVideoTimestampClick}
          initialData={initialData}
          isPostDonationAvailable={isPostDonationAvailable}
          guidelineDialogData={guidelineDialogData}
          reviewVersion={reviewVersion}
        />
      );
    }

    if (commentProvider === 'giscus') {
      if (!giscusSettings?.repo || !giscusSettings.repoId || !giscusSettings.category || !giscusSettings.categoryId) {
        return reviewPanel;
      }

      return (
        <ReviewPanel {...reviewProps}>
          <div className="paper">
            <SiteGuidelineActions siteName={siteName} data={guidelineDialogData} />
            <Giscus
              id="comments"
              repo={giscusSettings.repo as `${string}/${string}`}
              repoId={giscusSettings.repoId}
              category={giscusSettings.category}
              categoryId={giscusSettings.categoryId}
              mapping="pathname"
              strict={giscusSettings.strict}
              reactionsEnabled={giscusSettings.reactionsEnabled}
              emitMetadata={giscusSettings.emitMetadata}
              inputPosition={giscusSettings.inputPosition}
              theme={themeMode === 'dark' ? 'dark' : 'light'}
              lang="ko"
              loading="lazy"
            />
          </div>
        </ReviewPanel>
      );
    }

    if (commentProvider === 'disqus' && (themeMode === 'dark' || themeMode === 'light') && title) {
      if (!DISQUS_SHORTNAME || !disqusUrl) {
        return reviewPanel;
      }

      return (
        <ReviewPanel {...reviewProps}>
          <div className="paper" style={{ colorScheme: themeMode }}>
            <SiteGuidelineActions siteName={siteName} data={guidelineDialogData} />
            <DiscussionEmbed
              shortname={DISQUS_SHORTNAME}
              config={{
                url: disqusUrl,
                identifier: `${siteName}/${boardName}/${slug}`,
                title,
                language: 'ko',
              }}
            />
          </div>
        </ReviewPanel>
      );
    }
  }

  return (
    <CommentList
      siteName={siteName}
      boardName={boardName}
      contentId={contentId}
      contentSlug={slug ?? contentId}
      isCommentEnabled={isCommentEnabled}
      getVideoCurrentTime={getVideoCurrentTime}
      onVideoTimestampClick={onVideoTimestampClick}
      initialData={initialData}
      isPostDonationAvailable={isPostDonationAvailable}
      guidelineDialogData={guidelineDialogData}
      reviewVersion={reviewVersion}
    />
  );
}
