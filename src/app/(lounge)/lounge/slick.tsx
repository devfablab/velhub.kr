'use client';

import { type FocusEvent, useEffect, useRef } from 'react';
import ArrowBackIosRoundedIcon from '@mui/icons-material/ArrowBackIosRounded';
import ArrowForwardIosRoundedIcon from '@mui/icons-material/ArrowForwardIosRounded';
import ScheduleRoundedIcon from '@mui/icons-material/ScheduleRounded';
import VisibilityOutlinedIcon from '@mui/icons-material/VisibilityOutlined';
import { Box, Chip, Tooltip } from '@mui/material';
import Slider from 'react-slick';
import { formatDate, formatTimeAgo } from '@/lib/utils';
import Anchor from '@/components/Anchor';
import PostBadgeChips, { hasPostBadgeChips } from '@/components/service/blog/PostBadgeChips';
import ReviewRating from '@/components/service/ReviewRating';
import { SlickProps } from '../page';
import styles from '@/app/page.module.sass';

type ArrowProps = {
  className?: string;
  style?: React.CSSProperties;
  onClick?: React.MouseEventHandler<HTMLButtonElement>;
};

function NextArrow(props: ArrowProps) {
  const { onClick } = props;
  return (
    <div className={`${styles['slick-arrow']} ${styles['slick-next']}`}>
      <Tooltip title="다음 슬라이드 보기">
        <button type="button" onClick={onClick}>
          <ArrowForwardIosRoundedIcon />
        </button>
      </Tooltip>
    </div>
  );
}

function PrevArrow(props: ArrowProps) {
  const { onClick } = props;
  return (
    <div className={`${styles['slick-arrow']} ${styles['slick-prev']}`}>
      <Tooltip title="이전 슬라이드 보기">
        <button type="button" onClick={onClick}>
          <ArrowBackIosRoundedIcon />
        </button>
      </Tooltip>
    </div>
  );
}

function syncSlideAccessibility(container: HTMLElement | null) {
  if (!container) {
    return;
  }

  container.querySelectorAll<HTMLElement>('.slick-slide').forEach((slide) => {
    const isCloned = slide.classList.contains('slick-cloned');

    if (isCloned) {
      slide.setAttribute('aria-hidden', 'true');
    } else {
      slide.removeAttribute('aria-hidden');
    }

    slide.querySelectorAll<HTMLElement>('a, button').forEach((element) => {
      if (isCloned) {
        element.setAttribute('tabindex', '-1');
      } else {
        element.removeAttribute('tabindex');
      }
    });
  });
}

function moveSliderToFocusedSlide(event: FocusEvent<HTMLElement>, slider: Slider | null) {
  const list = event.currentTarget.querySelector<HTMLElement>('.slick-list');

  if (list) {
    list.scrollLeft = 0;
  }

  const slide = (event.target as HTMLElement).closest<HTMLElement>('.slick-slide');

  if (!slider || !slide || slide.classList.contains('slick-active') || slide.classList.contains('slick-cloned')) {
    return;
  }

  const index = Number(slide.dataset.index);

  if (!Number.isNaN(index)) {
    slider.slickGoTo(index);
  }
}

export default function Slick({ sitesCreatedData, sitesHitsData, creatorLibrariesData, postsData, isHub }: SlickProps) {
  const sliderReference = useRef<Slider>(null);
  const containerReference = useRef<HTMLDivElement>(null);

  useEffect(() => {
    syncSlideAccessibility(containerReference.current);
  });

  const settings = {
    className: styles.slider,
    dots: false,
    infinite: true,
    speed: 500,
    slidesToShow: 1,
    slidesToScroll: 1,
    variableWidth: true,
    nextArrow: <NextArrow />,
    prevArrow: <PrevArrow />,
    onInit: () => syncSlideAccessibility(containerReference.current),
    onReInit: () => syncSlideAccessibility(containerReference.current),
    afterChange: () => syncSlideAccessibility(containerReference.current),
  };

  function getYoutubeThumbnailUrl(videoId: string) {
    return `https://i.ytimg.com/vi/${videoId}/hqdefault.jpg`;
  }

  function stripHtmlTags(html: string | null | undefined): string {
    return (html ?? '')
      .replace(/<[^>]*>/g, '')
      .replace(/\s+/g, ' ')
      .trim();
  }

  function getDescriptionFromHTML(html: string | null | undefined): string {
    const text = stripHtmlTags(html);
    return text.slice(0, 160);
  }

  if (sitesCreatedData) {
    return (
      <div
        ref={containerReference}
        className={`${styles.slider} ${styles['slider-created-sites']}`}
        onFocus={(event) => moveSliderToFocusedSlide(event, sliderReference.current)}
      >
        <Slider ref={sliderReference} {...settings}>
          {sitesCreatedData.sites.map((site) => (
            <Anchor key={site.site_key} href={site.site_url}>
              <em>{site.site_type === 'blog' ? '블로그' : '커뮤니티'}</em>
              <strong>{site.site_label}</strong>
              <p>{site.summary}</p>
              <time>{formatDate(site.created_at)} 개설</time>
            </Anchor>
          ))}
        </Slider>
      </div>
    );
  }

  if (sitesHitsData) {
    return (
      <div
        ref={containerReference}
        className={`${styles.slider} ${styles['slider-hits-sites']}`}
        onFocus={(event) => moveSliderToFocusedSlide(event, sliderReference.current)}
      >
        <Slider ref={sliderReference} {...settings}>
          {sitesHitsData.sites.map((site) => (
            <div key={site.site_key}>
              <Anchor
                href={site.site_url}
                style={{
                  background: `${site.promotion_image ? `url(${site.promotion_image})` : 'url(/dummy.webp)'} no-repeat center / cover`,
                }}
              >
                <div>
                  <Chip
                    label={site.site_type === 'blog' ? '블로그' : '커뮤니티'}
                    size="small"
                    className="chip warning"
                  />
                </div>
                <strong>{site.site_label}</strong>
                <p>{site.summary}</p>
                {site.site_type === 'blog' ? (
                  site.post_count ? (
                    <span>{site.post_count.toLocaleString()}개 포스팅</span>
                  ) : null
                ) : site.member_count ? (
                  <span>{site.member_count.toLocaleString()}명 가입</span>
                ) : null}
              </Anchor>
            </div>
          ))}
        </Slider>
      </div>
    );
  }

  if (creatorLibrariesData) {
    return (
      <div
        ref={containerReference}
        className={`${styles.slider} ${styles['slider-hits-sites']}`}
        onFocus={(event) => moveSliderToFocusedSlide(event, sliderReference.current)}
      >
        <Slider ref={sliderReference} {...settings}>
          {creatorLibrariesData.creators.map((creator) => (
            <div key={creator.handleName}>
              <Anchor
                href={`/creator/${creator.handleName}`}
                style={{
                  background: `${creator.coverImage ? `url(${creator.coverImage})` : 'url(/dummy.webp)'} no-repeat center / cover`,
                }}
              >
                <strong>{creator.activityName} 작가</strong>
                <p>{creator.introduction}</p>
                <span>@{creator.handleName}</span>
              </Anchor>
            </div>
          ))}
        </Slider>
      </div>
    );
  }

  if (postsData) {
    return (
      <div
        ref={containerReference}
        className={`${styles.slider} ${styles['slider-thumbnail']} ${styles['slider-posts']}`}
        onFocus={(event) => moveSliderToFocusedSlide(event, sliderReference.current)}
      >
        <Slider ref={sliderReference} {...settings}>
          {postsData.posts.map((post) => (
            <div key={`${post.site_key}-${post.board_key}-${post.slug}`}>
              <Anchor
                href={`${post.site_url}/${post.board_key}/${post.slug}`}
                style={{
                  aspectRatio:
                    post.board_type === 'gallery' || post.board_type === 'feed'
                      ? '1200 / 630'
                      : post.board_type === 'youtube' && post.thumbnail_width && post.thumbnail_height
                        ? `${post.thumbnail_width} / ${post.thumbnail_height}`
                        : post.board_type === 'youtube'
                          ? `1920 / 1080`
                          : 'none',
                  height:
                    post.board_type === 'gallery' || post.board_type === 'feed' || post.board_type === 'youtube'
                      ? 'auto'
                      : '100%',
                  background:
                    post.board_type === 'gallery' || post.board_type === 'feed'
                      ? `${post.image ? `url(${post.image})` : 'url(/dummy.webp)'} no-repeat center / cover`
                      : post.board_type === 'youtube'
                        ? `url(${post.thumbnail_image ? post.thumbnail_image : getYoutubeThumbnailUrl(post.youtube_id)})  no-repeat center / cover`
                        : `${post.promotion_image ? `url(${post.promotion_image})` : 'url(/dummy.webp)'} no-repeat center / cover`,
                }}
              >
                {isHub ? null : <em>{post.site_type === 'blog' ? '블로그' : '커뮤니티'}</em>}
                {hasPostBadgeChips({
                  aiUsage: post.ai_usage,
                  promotionBadge: post.promotion_badge,
                  seriesBadge: post.series_badge,
                }) ? (
                  <Box sx={{ mb: 0 }} className={styles['post-badge-chips']}>
                    <PostBadgeChips
                      aiUsage={post.ai_usage}
                      promotionBadge={post.promotion_badge}
                      seriesBadge={post.series_badge}
                    />
                  </Box>
                ) : null}
                {post.board_type === 'gallery' && (
                  <>
                    <strong>{post.subject}</strong>
                    <p>{getDescriptionFromHTML(post.content_html)}</p>
                  </>
                )}
                {post.board_type === 'youtube' && (
                  <>
                    <strong>{post.subject}</strong>
                    <p>{post.summary}</p>
                  </>
                )}
                {post.board_type === 'feed' && (
                  <>
                    <p>{post.content_simple}</p>
                  </>
                )}
                {(post.board_type === 'basic' || post.board_type === 'blog') && (
                  <>
                    <strong>{post.subject}</strong>
                    <p>{getDescriptionFromHTML(post.content_html)}</p>
                  </>
                )}
                <div className={styles.tail}>
                  <span>{post.site_label}</span>{' '}
                  {isHub ? (
                    <>
                      <VisibilityOutlinedIcon />
                      <span>{post.post_count}</span>
                    </>
                  ) : (
                    <>
                      <ScheduleRoundedIcon />
                      <time>{formatTimeAgo(post.published_at)}</time>
                    </>
                  )}
                  <ReviewRating rating={post.review_rating} valueComponent="span" />
                </div>
              </Anchor>
            </div>
          ))}
        </Slider>
      </div>
    );
  }

  return null;
}
