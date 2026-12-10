'use client';

import { type CSSProperties, type FocusEvent, useEffect, useRef, useState } from 'react';
import ArrowBackIosRoundedIcon from '@mui/icons-material/ArrowBackIosRounded';
import ArrowForwardIosRoundedIcon from '@mui/icons-material/ArrowForwardIosRounded';
import ArrowForwardRoundedIcon from '@mui/icons-material/ArrowForwardRounded';
import ChatBubbleOutlineRoundedIcon from '@mui/icons-material/ChatBubbleOutlineRounded';
import MenuBookRoundedIcon from '@mui/icons-material/MenuBookRounded';
import ScheduleRoundedIcon from '@mui/icons-material/ScheduleRounded';
import { Typography, useMediaQuery, useTheme, Tooltip, Box, Chip } from '@mui/material';
import Slider from 'react-slick';
import type { PostListItem } from '@/lib/board/getPostList';
import { formatTimeAgo } from '@/lib/utils';
import Anchor from '@/components/Anchor';
import MoreMenu from '@/components/buttons/MoreMenu';
import Avatar from '@/components/customUI/Avatar';
import { LoadingIndicator } from '@/components/LoadingIndicator';
import OptimizedImage from '@/components/OptimizedImage';
import BlogAdReportButton from '@/components/service/blog/BlogAdReportButton';
import PostBadgeChips, { hasPostBadgeChips } from '@/components/service/blog/PostBadgeChips';
import SiteProfile from '@/components/service/blog/SiteProfile';
import ReviewRating from '@/components/service/ReviewRating';
import ScreenState from '@/components/service/ScreenState';
import Container from './menu';
import styles from '@/app/board.module.sass';

type RowValue = string | number | boolean | null;

type SitesInfo = {
  sites: {
    updated_at: RowValue;
    updated_by: RowValue;
  };
};

type BlogInfo = {
  created_at: RowValue;
  comment_provider: RowValue;
};

type BoardType = 'basic' | 'gallery' | 'youtube' | 'feed' | 'page';

type BoardRow = {
  id: string;
  board_key: string;
  board_label: string;
  board_type: BoardType;
  markdown_status: string | null;
  post_type: 'none' | 'prefix' | 'series' | null;
  is_active: boolean;
  sort_order: number | null;
};

export type BlogHomePost = {
  id: string;
  slug: string;
  subject: string;
  summary: string | null;
  contentHtml: string | null;
  thumbnailImageUrl: string | null;
  thumbnailWidth: number | null;
  thumbnailHeight: number | null;
  publishedAt: string | null;
  postCount: number;
  likeCount: number;
  authorName: string;
  authorAvatarUrl: string | null;
  aiUsage?: string | null;
  promotionBadge?: string | null;
  seriesBadge?: string | null;
};

export type BlogHomeNoticePost = {
  id: string;
  content: string;
  createdAt: string;
  authorName: string;
  authorAvatarUrl: string | null;
  images: { url: string; width: number | null; height: number | null }[];
};

export type BlogHomeCommunityPost = BlogHomeNoticePost & {
  slug: string;
  commentCount: number;
};

export type BlogHomeData = {
  recommendedPosts: BlogHomePost[];
  popularPosts: BlogHomePost[];
  communityPosts: BlogHomeCommunityPost[];
  notice?: { title: string; posts: BlogHomeNoticePost[] } | null;
};

export type BlogHomeCategory = {
  id: string;
  key: string;
  label: string;
  summary: string | null;
  imageUrl: string | null;
  imageWidth: number | null;
  imageHeight: number | null;
};

export type BlogHomeSeries = {
  id: string;
  key: string;
  label: string;
  summary: string | null;
  imageUrl: string | null;
  imageWidth: number | null;
  imageHeight: number | null;
  publishedAt: string | null;
  isCompleted: boolean;
};

export type BlogHomeAd = {
  id: string;
  productName: string;
  price: number | null;
  shopName: string;
  thumbnailUrl: string;
  thumbnailWidth: number | null;
  thumbnailHeight: number | null;
  linkUrl: string;
  domain: string;
};

type Props = {
  siteName: string;
  board?: BoardRow | null;
  sitesInfo: SitesInfo;
  blogInfo: BlogInfo;
  hasPublishedPosts?: boolean;
  homeData?: BlogHomeData | null;
  categories?: BlogHomeCategory[];
  series?: BlogHomeSeries[];
  ads?: BlogHomeAd[];
  communityTitle?: string;
};

type SliderArrowProps = {
  className?: string;
  onClick?: () => void;
  direction: 'next' | 'previous';
};

function SliderArrow({ direction, onClick }: Pick<SliderArrowProps, 'direction' | 'onClick'>) {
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

function BlogPostNextArrow({ onClick }: Pick<SliderArrowProps, 'onClick'>) {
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

function BlogPostPrevArrow({ onClick }: Pick<SliderArrowProps, 'onClick'>) {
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

function getContentDescription(contentHtml: string | null) {
  const plainText = (contentHtml ?? '')
    .replace(/<script[\s\S]*?<\/script>/gi, ' ')
    .replace(/<style[\s\S]*?<\/style>/gi, ' ')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&nbsp;/gi, ' ')
    .replace(/&amp;/gi, '&')
    .replace(/&lt;/gi, '<')
    .replace(/&gt;/gi, '>')
    .replace(/&quot;/gi, '"')
    .replace(/&#(?:39|x27);/gi, "'")
    .replace(/\s+/g, ' ')
    .trim();

  return Array.from(plainText).slice(0, 327).join('');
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

function BlogPostCarousel({ posts, siteName }: { posts: BlogHomePost[]; siteName: string }) {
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
    nextArrow: <BlogPostNextArrow />,
    prevArrow: <BlogPostPrevArrow />,
    onInit: () => syncSlideAccessibility(containerReference.current),
    onReInit: () => syncSlideAccessibility(containerReference.current),
    afterChange: () => syncSlideAccessibility(containerReference.current),
  };

  return (
    <div
      ref={containerReference}
      className={`${styles.slider} ${styles['slider-thumbnail']}`}
      onFocus={(event) => moveSliderToFocusedSlide(event, sliderReference.current)}
    >
      <Slider ref={sliderReference} {...settings}>
        {posts.map((post) => (
          <div key={post.id}>
            <Anchor
              href={`/${siteName}/b/${post.slug}`}
              style={{
                background: `url(${post.thumbnailImageUrl ?? '/dummy.webp'}) no-repeat center / cover`,
              }}
            >
              <Box sx={{ mb: 0.5 }} className={styles['post-badge-chips']}>
                <PostBadgeChips
                  aiUsage={post.aiUsage}
                  promotionBadge={post.promotionBadge}
                  seriesBadge={post.seriesBadge}
                />
              </Box>
              <strong>{post.subject}</strong>
              <p>{getContentDescription(post.contentHtml)}</p>
              <div className={styles.tail}>
                <span>{post.authorName}</span>
                {post.publishedAt ? (
                  <>
                    <ScheduleRoundedIcon />
                    <time dateTime={post.publishedAt}>{formatTimeAgo(post.publishedAt)}</time>
                  </>
                ) : null}
              </div>
            </Anchor>
          </div>
        ))}
      </Slider>
    </div>
  );
}

function BlogCommunityCarousel({
  posts,
  siteName,
}: {
  posts: (BlogHomeNoticePost & Partial<Pick<BlogHomeCommunityPost, 'slug' | 'commentCount'>>)[];
  siteName: string;
}) {
  const containerReference = useRef<HTMLDivElement | null>(null);
  const sliderReference = useRef<Slider>(null);
  const [contentHeight, setContentHeight] = useState<number | null>(null);
  const [truncatedPostIds, setTruncatedPostIds] = useState<string[]>([]);
  const theme = useTheme();
  const isSmallUp = useMediaQuery(theme.breakpoints.up('sm'));
  const hasImages = posts.some((post) => post.images.length > 0);

  useEffect(() => {
    function updateContentHeight() {
      const container = containerReference.current;

      if (!container) {
        return;
      }

      container.style.removeProperty('--blog-community-card-height');

      if (!hasImages) {
        const cards = container.querySelectorAll<HTMLElement>('[data-blog-home-community-card]');
        const nextHeight = Math.max(...Array.from(cards, (card) => card.scrollHeight), 0);
        if (nextHeight) {
          container.style.setProperty('--blog-community-card-height', `${nextHeight}px`);
        }
        setContentHeight(nextHeight || null);
      } else {
        setContentHeight(null);
      }

      const nextTruncatedPostIds = Array.from(container.querySelectorAll<HTMLElement>('[data-blog-community-content]'))
        .filter((content) => content.scrollHeight > content.clientHeight)
        .map((content) => content.dataset.blogCommunityContent ?? '')
        .filter(Boolean);

      setTruncatedPostIds((previousPostIds) =>
        previousPostIds.length === nextTruncatedPostIds.length &&
        previousPostIds.every((postId, index) => postId === nextTruncatedPostIds[index])
          ? previousPostIds
          : nextTruncatedPostIds,
      );
    }

    const frame = window.requestAnimationFrame(updateContentHeight);
    window.addEventListener('resize', updateContentHeight);

    return () => {
      window.cancelAnimationFrame(frame);
      window.removeEventListener('resize', updateContentHeight);
    };
  }, [hasImages, posts, truncatedPostIds]);

  useEffect(() => {
    syncSlideAccessibility(containerReference.current);
  });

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
    <div
      ref={containerReference}
      className={`${styles['blog-community-slider']} ${hasImages ? styles['blog-community-slider-image'] : ''}`}
      style={contentHeight ? ({ '--blog-community-card-height': `${contentHeight}px` } as CSSProperties) : undefined}
      onFocus={(event) => moveSliderToFocusedSlide(event, sliderReference.current)}
    >
      <Slider ref={sliderReference} {...settings}>
        {posts.map((post) => (
          <div key={post.id} className={styles['blog-home-community-slide']}>
            <Anchor
              href={post.slug ? `/${siteName}/community-on-blog/${post.slug}` : `/${siteName}/notice`}
              className={styles['blog-home-community-card']}
              data-blog-home-community-card
            >
              <div className={styles['blog-home-community-meta']}>
                <Avatar
                  src={post.authorName ? post.authorAvatarUrl || '/broken-image.jpg' : undefined}
                  alt={post.authorName}
                />
                <span>
                  <strong>{post.authorName}</strong>
                  <small>
                    <time dateTime={post.createdAt}>{formatTimeAgo(post.createdAt)}</time>
                  </small>
                </span>
              </div>
              <div className={styles['blog-home-community-body']}>
                <p data-blog-community-content={post.id}>{post.content}</p>
                <span
                  className={`${styles['blog-home-community-more']} ${truncatedPostIds.includes(post.id) ? '' : styles.hidden}`}
                >
                  자세히 알아보기
                </span>
                {post.images.length ? (
                  <div className={`${styles['content-images']} ${styles['blog-home-community-images']}`}>
                    {post.images.map((image) => (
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
              {post.slug ? (
                <div className={styles['blog-home-community-actions']}>
                  <span>
                    <ChatBubbleOutlineRoundedIcon />
                    {post.commentCount ?? 0}
                  </span>
                </div>
              ) : null}
            </Anchor>
            {post.slug ? (
              <div className={styles['blog-home-community-report']}>
                <MoreMenu targetType="blog_community_post" siteName={siteName} contentId={post.slug} />
              </div>
            ) : null}
          </div>
        ))}
      </Slider>
    </div>
  );
}

type BlogRecentPostsResponse = {
  contents?: PostListItem[];
};

function BlogRecentPosts({ boardName, siteName }: { boardName: string; siteName: string }) {
  const [posts, setPosts] = useState<PostListItem[] | null>(null);

  useEffect(() => {
    const controller = new AbortController();

    async function loadRecentPosts() {
      try {
        const response = await fetch(
          `/api/boards/${encodeURIComponent(boardName)}?${new URLSearchParams({
            siteName,
            page: '1',
            size: '9',
            includePin: 'false',
          }).toString()}`,
          { signal: controller.signal },
        );

        if (!response.ok) {
          return;
        }

        const data = (await response.json()) as BlogRecentPostsResponse;
        setPosts(Array.isArray(data.contents) ? data.contents : []);
      } catch (error) {
        if (!(error instanceof DOMException && error.name === 'AbortError')) {
          setPosts([]);
        }
      }
    }

    void loadRecentPosts();

    return () => controller.abort();
  }, [boardName, siteName]);

  return (
    <section className={styles['blog-home-list-section']}>
      <h2>최근 글</h2>
      <div className={styles['see-more']}>
        <Anchor href={`/${siteName}/${boardName}`}>
          <span>더보기</span>
          <ArrowForwardRoundedIcon />
        </Anchor>
      </div>
      <div className={`paper ${styles['blog-home-recent']}`} aria-busy={posts === null}>
        {posts === null ? (
          <div className={styles['blog-home-recent-loading']}>
            <LoadingIndicator size={26} />
          </div>
        ) : (
          <div className={styles['blog-items']}>
            {posts.map((post) => (
              <Anchor href={`/${siteName}/${boardName}/${post.slug}`} key={post.id}>
                <div className={styles.thumbnail}>
                  <span>{post.published_status === 'draft' ? <em>(임시글)</em> : null}</span>
                  {post.thumbnail_image_url ? (
                    <OptimizedImage
                      src={post.thumbnail_image_url}
                      width={post.thumbnail_width ?? 1200}
                      height={post.thumbnail_height ?? 630}
                      sizes="(max-width: 575px) 100vw, 270px"
                    />
                  ) : (
                    <div className={styles.dummy}>
                      <MenuBookRoundedIcon />
                    </div>
                  )}
                </div>
                <div className={styles.info}>
                  <div className={styles.subject}>
                    {hasPostBadgeChips({
                      aiUsage: post.ai_usage,
                      promotionBadge: post.promotion_badge,
                      seriesBadge: post.series_badge,
                    }) ? (
                      <Box sx={{ mb: 0.5 }} className={styles['post-badge-chips']}>
                        <PostBadgeChips
                          aiUsage={post.ai_usage}
                          promotionBadge={post.promotion_badge}
                          seriesBadge={post.series_badge}
                        />
                      </Box>
                    ) : null}
                    <strong>{post.series_label ? `[${post.series_label}] ${post.subject}` : post.subject}</strong>
                    <span>{post.summary}</span>
                  </div>
                  <div className={styles.author}>{post.author_name}</div>
                  <div className={styles.tail}>
                    <time>{formatTimeAgo(post.published_at ?? post.created_at)}</time>
                    {post.comment_count > 0 ? <span>댓글 {post.comment_count}</span> : null}
                    <span>조회 {post.post_count}</span>
                    <ReviewRating rating={post.review_rating} variant="text" />
                  </div>
                </div>
              </Anchor>
            ))}
          </div>
        )}
      </div>
    </section>
  );
}

export default function Blog(props: Props) {
  if (props.board === null || props.board === undefined || props.hasPublishedPosts === false) {
    return (
      <Container>
        <div className="container">
          <div className={`content ${styles.content} ${styles['blog-content']} `}>
            <SiteProfile />
            <ScreenState>출간된 글이 없습니다. 😭</ScreenState>
          </div>
        </div>
      </Container>
    );
  }
  return (
    <Container>
      <div className="container">
        <div className={`content ${styles.content} ${styles['blog-content']} `}>
          <SiteProfile />
          {props.homeData?.recommendedPosts.length ? (
            <section className={styles['blog-home-slider-section']}>
              <h2>추천 게시물</h2>
              <BlogPostCarousel posts={props.homeData.recommendedPosts} siteName={props.siteName} />
            </section>
          ) : null}

          {props.homeData?.popularPosts.length ? (
            <section className={styles['blog-home-slider-section']}>
              <h2>인기 게시물</h2>
              <BlogPostCarousel posts={props.homeData.popularPosts} siteName={props.siteName} />
            </section>
          ) : null}

          {props.homeData?.notice?.posts.length ? (
            <section className={styles['blog-home-slider-section']}>
              <h2>{props.homeData.notice.title}</h2>
              <BlogCommunityCarousel posts={props.homeData.notice.posts} siteName={props.siteName} />
            </section>
          ) : null}

          {props.homeData?.communityPosts.length ? (
            <section className={styles['blog-home-slider-section']}>
              <h2>{`${props.communityTitle || props.siteName} 커뮤니티`}</h2>
              <BlogCommunityCarousel posts={props.homeData.communityPosts} siteName={props.siteName} />
            </section>
          ) : null}

          {props.ads?.length ? (
            <div className={`paper ${styles['blog-ads']}`}>
              {props.ads[0]?.shopName ? (
                <Typography variant="subtitle2">
                  {props.ads[0].shopName} ({props.ads[0].domain}) 제공
                </Typography>
              ) : null}
              <div className={styles['blog-ad-items']}>
                {props.ads.map((ad) => (
                  <div key={ad.id} className={`paper ${styles['blog-ad-item']}`}>
                    <Anchor href={ad.linkUrl}>
                      <OptimizedImage
                        src={ad.thumbnailUrl}
                        width={ad.thumbnailWidth}
                        height={ad.thumbnailHeight}
                        sizes="52px"
                      />
                      <span>
                        <strong>{ad.productName}</strong>
                        {ad.price ? <em>{ad.price.toLocaleString('ko-KR')}원</em> : null}
                      </span>
                    </Anchor>
                    <BlogAdReportButton siteName={props.siteName} adId={ad.id} targetType="ad" />
                  </div>
                ))}
              </div>
            </div>
          ) : null}

          {props.categories?.length ? (
            <section className={styles['blog-home-list-section']}>
              <h2>카테고리</h2>
              <div className="paper">
                <div className={`${styles['category-items']} ${styles['blog-items']}`}>
                  {props.categories.map((category) => (
                    <Anchor href={`/${props.siteName}/c/${category.key}`} key={category.id}>
                      <div className={styles.thumbnail}>
                        {category.imageUrl ? (
                          <OptimizedImage
                            src={category.imageUrl}
                            width={category.imageWidth}
                            height={category.imageHeight}
                            sizes="(max-width: 575px) 100vw, 270px"
                          />
                        ) : (
                          <div className={styles.dummy}>
                            <MenuBookRoundedIcon />
                          </div>
                        )}
                      </div>
                      <div className={styles.info}>
                        <strong>{category.label}</strong>
                        {category.summary ? <p>{category.summary}</p> : null}
                      </div>
                    </Anchor>
                  ))}
                </div>
              </div>
            </section>
          ) : null}

          {props.series?.length ? (
            <section className={styles['blog-home-list-section']}>
              <h2>연재</h2>
              <div className="paper">
                <div className={`${styles['series-items']} ${styles['blog-items']}`}>
                  {props.series.map((series) => (
                    <Anchor href={`/${props.siteName}/s/${series.key}`} key={series.id}>
                      <div className={styles.thumbnail}>
                        {series.imageUrl ? (
                          <OptimizedImage
                            src={series.imageUrl}
                            width={series.imageWidth}
                            height={series.imageHeight}
                            sizes="(max-width: 575px) 100vw, 270px"
                          />
                        ) : (
                          <div className={styles.dummy}>
                            <MenuBookRoundedIcon />
                          </div>
                        )}
                      </div>
                      <div className={styles.info}>
                        {series.isCompleted ? (
                          <div>
                            <Chip size="small" className="chip another warning" label="완결" />
                          </div>
                        ) : null}
                        <strong>{series.label}</strong>
                        {series.summary ? <p>{series.summary}</p> : null}
                        {series.publishedAt ? <time>{formatTimeAgo(series.publishedAt)}</time> : null}
                      </div>
                    </Anchor>
                  ))}
                </div>
              </div>
            </section>
          ) : null}

          <BlogRecentPosts boardName={props.board.board_key} siteName={props.siteName} />
        </div>
      </div>
    </Container>
  );
}
