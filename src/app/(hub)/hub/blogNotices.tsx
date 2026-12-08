'use client';

import { type CSSProperties, type FocusEvent, useEffect, useRef, useState } from 'react';
import ArrowBackIosRoundedIcon from '@mui/icons-material/ArrowBackIosRounded';
import ArrowForwardIosRoundedIcon from '@mui/icons-material/ArrowForwardIosRounded';
import { Tooltip, useMediaQuery, useTheme } from '@mui/material';
import Slider from 'react-slick';
import { formatTimeAgo } from '@/lib/utils';
import Anchor from '@/components/Anchor';
import AppIconAvatar from '@/components/customUI/AppIconAvatar';
import OptimizedImage from '@/components/OptimizedImage';
import styles from '@/app/hub.module.sass';

export type HubBlogNotice = {
  id: string;
  href: string;
  content: string;
  createdAt: string;
  siteName: string;
  siteImage: string | null;
  images: { url: string; width: number | null; height: number | null }[];
};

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

function SliderArrow({ direction, onClick }: { direction: 'next' | 'previous'; onClick?: () => void }) {
  const isNext = direction === 'next';

  return (
    <div className={`${styles['slick-arrow']} ${isNext ? styles['slick-next'] : styles['slick-prev']}`}>
      <Tooltip title={isNext ? '다음 게시물 보기' : '이전 게시물 보기'}>
        <button type="button" onClick={onClick}>
          {isNext ? <ArrowForwardIosRoundedIcon /> : <ArrowBackIosRoundedIcon />}
        </button>
      </Tooltip>
    </div>
  );
}

export default function BlogNotices({ notices }: { notices: HubBlogNotice[] }) {
  const containerReference = useRef<HTMLDivElement | null>(null);
  const sliderReference = useRef<Slider>(null);
  const [contentHeight, setContentHeight] = useState<number | null>(null);
  const [truncatedNoticeIds, setTruncatedNoticeIds] = useState<string[]>([]);
  const theme = useTheme();
  const isSmallUp = useMediaQuery(theme.breakpoints.up('sm'));
  const hasImages = notices.some((notice) => notice.images.length > 0);

  useEffect(() => {
    function updateContentHeight() {
      const container = containerReference.current;

      if (!container) {
        return;
      }

      container.style.removeProperty('--blog-community-card-height');

      if (!hasImages) {
        const cards = container.querySelectorAll<HTMLElement>('[data-blog-notice-card]');
        const nextHeight = Math.max(...Array.from(cards, (card) => card.scrollHeight), 0);
        if (nextHeight) {
          container.style.setProperty('--blog-community-card-height', `${nextHeight}px`);
        }
        setContentHeight(nextHeight || null);
      } else {
        setContentHeight(null);
      }

      const nextTruncatedNoticeIds = Array.from(container.querySelectorAll<HTMLElement>('[data-blog-notice-content]'))
        .filter((content) => content.scrollHeight > content.clientHeight)
        .map((content) => content.dataset.blogNoticeContent ?? '')
        .filter(Boolean);

      setTruncatedNoticeIds((previousNoticeIds) =>
        previousNoticeIds.length === nextTruncatedNoticeIds.length &&
        previousNoticeIds.every((noticeId, index) => noticeId === nextTruncatedNoticeIds[index])
          ? previousNoticeIds
          : nextTruncatedNoticeIds,
      );
    }

    const frame = window.requestAnimationFrame(updateContentHeight);
    window.addEventListener('resize', updateContentHeight);

    return () => {
      window.cancelAnimationFrame(frame);
      window.removeEventListener('resize', updateContentHeight);
    };
  }, [hasImages, notices, truncatedNoticeIds]);

  useEffect(() => {
    syncSlideAccessibility(containerReference.current);
  });

  if (notices.length === 0) {
    return null;
  }

  const settings = {
    className: styles.slider,
    dots: false,
    infinite: false,
    speed: 350,
    slidesToShow: isSmallUp ? 2.14 : 1.07,
    slidesToScroll: 1,
    nextArrow: <SliderArrow direction="next" />,
    prevArrow: <SliderArrow direction="previous" />,
    onInit: () => syncSlideAccessibility(containerReference.current),
    onReInit: () => syncSlideAccessibility(containerReference.current),
    afterChange: () => syncSlideAccessibility(containerReference.current),
  };

  return (
    <section className={`paper ${styles.paper} ${styles['blog-notices']}`}>
      <h2>블로그 최근 소식</h2>
      <div
        ref={containerReference}
        className={`${styles['blog-community-slider']} ${hasImages ? styles['blog-community-slider-image'] : ''}`}
        style={contentHeight ? ({ '--blog-community-card-height': `${contentHeight}px` } as CSSProperties) : undefined}
        onFocus={(event) => moveSliderToFocusedSlide(event, sliderReference.current)}
      >
        <Slider ref={sliderReference} {...settings}>
          {notices.map((notice) => (
            <div key={notice.id} className={styles['blog-home-community-slide']}>
              <Anchor href={notice.href} className={styles['blog-home-community-card']} data-blog-notice-card>
                <div className={styles['blog-home-community-meta']}>
                  <div>
                    <AppIconAvatar site="blog" src={notice.siteImage} alt="" size={34} />
                  </div>
                  <span>
                    <strong>{notice.siteName}</strong>
                    <small>
                      <time dateTime={notice.createdAt}>{formatTimeAgo(notice.createdAt)}</time>
                    </small>
                  </span>
                </div>
                <div className={styles['blog-home-community-body']}>
                  <p data-blog-notice-content={notice.id}>{notice.content}</p>
                  <span
                    className={`${styles['blog-home-community-more']} ${truncatedNoticeIds.includes(notice.id) ? '' : styles.hidden}`}
                  >
                    자세히 알아보기
                  </span>
                  {notice.images.length ? (
                    <div className={`${styles['content-images']} ${styles['blog-home-community-images']}`}>
                      {notice.images.map((image) => (
                        <div key={image.url} className={styles['content-thumbnail-image']}>
                          <OptimizedImage
                            src={image.url}
                            width={image.width}
                            height={image.height}
                            sizes="(max-width: 599px) 93vw, 380px"
                          />
                        </div>
                      ))}
                    </div>
                  ) : null}
                </div>
              </Anchor>
            </div>
          ))}
        </Slider>
      </div>
    </section>
  );
}
