import type { ReactNode } from 'react';
import ScheduleRoundedIcon from '@mui/icons-material/ScheduleRounded';
import { Box, Chip, useMediaQuery, useTheme } from '@mui/material';
import type { HubPostDisplay } from '@/lib/service/hub/postDisplay';
import { formatTimeAgo } from '@/lib/utils';
import Anchor from '@/components/Anchor';
import AppIconAvatar from '@/components/customUI/AppIconAvatar';
import Avatar from '@/components/customUI/Avatar';
import OptimizedImage from '@/components/OptimizedImage';
import PostBadgeChips from '@/components/service/blog/PostBadgeChips';
import styles from '@/app/hub.module.sass';

type Props = {
  post: HubPostDisplay;
  date: string;
  dateLabel: string;
  description?: string | null;
  onClick?: () => void;
  badges?: ReactNode;
  showSiteType?: boolean;
};

function getYoutubeThumbnailUrl(videoId: string) {
  return `https://i.ytimg.com/vi/${videoId}/hqdefault.jpg`;
}

function getDescriptionFromHtml(html: string | null) {
  return (html ?? '')
    .replace(/<[^>]*>/g, '')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 160);
}

function getDescription(post: HubPostDisplay, description?: string | null) {
  if (description) return description;
  if (post.boardType === 'youtube') return post.summary;
  if (post.boardType === 'feed') return post.contentSimple;

  return getDescriptionFromHtml(post.contentHtml);
}

function getThumbnail(post: HubPostDisplay) {
  if (post.boardType === 'youtube') {
    if (post.thumbnailImage) {
      return { url: post.thumbnailImage, width: post.thumbnailWidth, height: post.thumbnailHeight };
    }

    return post.youtubeId ? { url: getYoutubeThumbnailUrl(post.youtubeId), width: null, height: null } : null;
  }

  if (post.boardType === 'gallery' || post.boardType === 'feed') {
    return post.image ? { url: post.image, width: post.imageWidth, height: post.imageHeight } : null;
  }

  return post.thumbnailImage
    ? { url: post.thumbnailImage, width: post.thumbnailWidth, height: post.thumbnailHeight }
    : null;
}

export default function HubPostListItem({ post, date, dateLabel, description, onClick, badges, showSiteType }: Props) {
  const thumbnail = getThumbnail(post);
  const content = getDescription(post, description);
  const authorName = post.authorName.trim();
  const authorImage = post.authorImage || '/broken-image.jpg';
  const theme = useTheme();
  const isMobile = useMediaQuery(theme.breakpoints.down('md'));

  const item = (
    <>
      <div className={styles.description}>
        {showSiteType ? (
          <Box sx={{ mb: 1 }}>
            <Chip label={post.siteType === 'blog' ? '블로그' : '커뮤니티'} size="small" className="chip success" />
          </Box>
        ) : null}
        <div className={styles.info}>
          <div>
            <PostBadgeChips
              aiUsage={post.aiUsage}
              promotionBadge={post.promotionBadge}
              seriesBadge={post.seriesBadge}
            />
          </div>
          {post.boardType === 'feed' ? null : <strong>{post.subject}</strong>}
          {content ? <p>{content}</p> : null}
          {badges}
        </div>
        <div className={styles.tail}>
          <div className={styles['tail-author']}>
            <Avatar src={authorImage} alt={authorName} sx={{ width: 24, height: 24 }} />
            <strong>{authorName}</strong>
            <ScheduleRoundedIcon />
            <time aria-label={dateLabel}>{formatTimeAgo(date)}</time>
          </div>
          <div className={styles['tail-site']}>
            <AppIconAvatar site={post.siteType} src={post.siteImage} alt="" size={24} />
            <strong>{post.siteName}</strong>
          </div>
        </div>
      </div>
      {thumbnail ? (
        <div className={styles.thumbnail}>
          <OptimizedImage
            src={thumbnail.url}
            width={thumbnail.width}
            height={thumbnail.height}
            sizes={isMobile ? '709px' : '172px'}
          />
        </div>
      ) : null}
    </>
  );

  return (
    <li className={styles.item}>
      {onClick ? (
        <button
          type="button"
          className={`${styles['description-item']} ${styles['description-item-mini']} paper`}
          onClick={onClick}
        >
          {item}
        </button>
      ) : (
        <Anchor href={post.href} className={`${styles['description-item']} ${styles['description-item-mini']} paper`}>
          {item}
        </Anchor>
      )}
    </li>
  );
}
