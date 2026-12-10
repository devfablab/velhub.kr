'use client';

import { type JSX, type ReactNode, useState, useTransition } from 'react';
import { useParams, useRouter, useSearchParams } from 'next/navigation';
import ArrowBackIosRoundedIcon from '@mui/icons-material/ArrowBackIosRounded';
import ArrowForwardIosRoundedIcon from '@mui/icons-material/ArrowForwardIosRounded';
import ChevronRightRoundedIcon from '@mui/icons-material/ChevronRightRounded';
import CloseRoundedIcon from '@mui/icons-material/CloseRounded';
import CollectionsOutlinedIcon from '@mui/icons-material/CollectionsOutlined';
import DynamicFeedOutlinedIcon from '@mui/icons-material/DynamicFeedOutlined';
import FormatListNumberedOutlinedIcon from '@mui/icons-material/FormatListNumberedOutlined';
import HowToVoteIcon from '@mui/icons-material/HowToVote';
import ListAltOutlinedIcon from '@mui/icons-material/ListAltOutlined';
import ManageSearchIcon from '@mui/icons-material/ManageSearch';
import MenuBookRoundedIcon from '@mui/icons-material/MenuBookRounded';
import OndemandVideoOutlinedIcon from '@mui/icons-material/OndemandVideoOutlined';
import PushPinRoundedIcon from '@mui/icons-material/PushPinRounded';
import SearchIcon from '@mui/icons-material/Search';
import VisibilityOutlinedIcon from '@mui/icons-material/VisibilityOutlined';
import { FormControl, type SelectChangeEvent, Stack, useMediaQuery, useTheme, Tooltip, Box } from '@mui/material';
import { formatTimeAgo, normalizeText } from '@/lib/utils';
import Anchor from '@/components/Anchor';
import DonationButton from '@/components/buttons/DonationButton';
import type { DonationStatusResponse } from '@/components/buttons/DonationButton';
import FabNew from '@/components/buttons/FabNew';
import MoreMenu from '@/components/buttons/MoreMenu';
import SubscriptionButton from '@/components/buttons/SubscriptionButton';
import type { SubscriptionStatusResponse } from '@/components/buttons/SubscriptionButton';
import OptimizedImage from '@/components/OptimizedImage';
import MenuItem from '@/components/SelectMenuItem';
import Select from '@/components/SelectWithCheck';
import PostBadgeChips, { hasPostBadgeChips } from '@/components/service/blog/PostBadgeChips';
import SiteProfile from '@/components/service/blog/SiteProfile';
import BoardPostCountTableList from '@/components/service/community/BoardPostCountTableList';
import type { BoardPostCountResponse } from '@/components/service/community/BoardPostCountTableList';
import CommunityMemberMenu from '@/components/service/community/CommunityMemberMenu';
import SiteInfo from '@/components/service/community/SiteInfo';
import TableList from '@/components/service/community/TableList';
import TableListMobile from '@/components/service/community/TableListMobile';
import UserInfo from '@/components/service/community/UserInfo';
import ReviewRating, { formatReviewRating } from '@/components/service/ReviewRating';
import ScreenState from '@/components/service/ScreenState';
import Container from '../menu';
import styles from '@/app/board.module.sass';

type Props = {
  isCommunity: boolean;
  initialData: BoardListResponse | null;
  initialError: string;
  initialPopularPosts: BoardPostCountResponse | null;
  initialSubscriptionStatus: SubscriptionStatusResponse | null;
  initialDonationStatus: DonationStatusResponse | null;
  seriesOptions: SelectedSeries[];
  pageSizeOptions: number[];
  defaultPageSize: number;
};

type BoardItem = {
  id: string;
  board_key: string;
  board_label: string;
  board_type: 'basic' | 'gallery' | 'youtube' | 'feed' | 'page' | 'blog';
  post_type?: 'none' | 'prefix' | 'series' | null;
  is_active?: boolean;
};

type PostImage = {
  path: string;
  url: string;
  width: number | null;
  height: number | null;
};

type PostItem = {
  id: string;
  ai_usage?: string | null;
  promotion_badge?: string | null;
  series_badge?: string | null;
  idx: number;
  series_idx: number | null;
  slug: string;
  subject: string;
  summary: string;
  content_simple: string | null;
  created_at: string;
  author_name: string;
  post_count: number;
  review_rating?: number | null;
  is_pin: boolean;
  board_key: string;
  board_label: string;
  prefix_label: string | null;
  series_key: string | null;
  is_closed: boolean;
  series_label: string | null;
  is_poll: boolean;
  published_at: string | null;
  published_status: 'draft' | 'published';
  comment_count: number;
  search_title_matched: boolean;
  search_content_matched: boolean;
  search_content: string;
  thumbnail_image_url: string | null;
  thumbnail_width: number;
  thumbnail_height: number;
  images: PostImage[] | null;
  youtube_id: string | null;
};

type SelectedSeries = {
  series_key: string;
  series_label: string;
};

export type BoardListResponse = {
  board: BoardItem;
  contents?: PostItem[];
  page?: number;
  size?: number;
  totalCount?: number;
  totalPage?: number;
  blogType?: string | null;
  keyword?: string;
  selectedSeries?: SelectedSeries | null;
  actions?: {
    canPinPost?: boolean;
    canWritePost?: boolean;
  };
  error?: string;
};

type BoardViewType = 'default' | 'list';

type FormSubmitEvent = Parameters<NonNullable<JSX.IntrinsicElements['form']['onSubmit']>>[0];

const PAGER_SIZE = 10;

const YOUTUBE_THUMBNAIL_QUALITIES = ['maxresdefault', 'sddefault', 'hqdefault', 'mqdefault', 'default'];

function renderHighlightedText(value: string, keyword: string) {
  const normalizedKeyword = normalizeText(keyword);

  if (!normalizedKeyword) {
    return value;
  }

  const result: ReactNode[] = [];
  const lowerValue = value.toLowerCase();
  const lowerKeyword = normalizedKeyword.toLowerCase();
  let currentIndex = 0;
  let matchedIndex = lowerValue.indexOf(lowerKeyword);

  while (matchedIndex !== -1) {
    if (matchedIndex > currentIndex) {
      result.push(value.slice(currentIndex, matchedIndex));
    }

    result.push(
      <strong key={`${matchedIndex}-${currentIndex}`}>
        {value.slice(matchedIndex, matchedIndex + normalizedKeyword.length)}
      </strong>,
    );

    currentIndex = matchedIndex + normalizedKeyword.length;
    matchedIndex = lowerValue.indexOf(lowerKeyword, currentIndex);
  }

  if (currentIndex < value.length) {
    result.push(value.slice(currentIndex));
  }

  return result;
}

function parsePage(value: string | null) {
  const parsedValue = Number(value);

  if (!Number.isFinite(parsedValue) || parsedValue < 1) {
    return 1;
  }

  return Math.floor(parsedValue);
}

function getPageNumbers(currentPage: number, totalPage: number) {
  const currentGroup = Math.floor((currentPage - 1) / PAGER_SIZE);
  const startPage = currentGroup * PAGER_SIZE + 1;
  const endPage = Math.min(startPage + PAGER_SIZE - 1, totalPage);

  return Array.from({ length: endPage - startPage + 1 }, (_, index) => startPage + index);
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

function getGalleryThumbnail(content: PostItem) {
  const firstImage = content.images?.[0] ?? null;

  if (content.thumbnail_image_url) {
    return {
      url: content.thumbnail_image_url,
      width: content.thumbnail_width ?? 1200,
      height: content.thumbnail_height ?? 630,
    };
  }

  if (firstImage?.url) {
    return {
      url: firstImage.url,
      width: firstImage.width,
      height: firstImage.height,
    };
  }

  return null;
}

function getImageCount(content: PostItem) {
  return Array.isArray(content.images) ? content.images.length : 0;
}

function getYoutubeThumbnailUrl(videoId: string, quality: string) {
  return `https://i.ytimg.com/vi_webp/${videoId}/${quality}.webp`;
}

function truncateText(value: string | null, maxLength: number) {
  const normalizedValue = normalizeText(value);

  if (!normalizedValue) {
    return '';
  }

  if (normalizedValue.length <= maxLength) {
    return normalizedValue;
  }

  return `${normalizedValue.slice(0, maxLength)}…`;
}

function YoutubeThumbnailImage({ content }: { content: PostItem }) {
  const [qualityIndex, setQualityIndex] = useState(0);
  const youtubeThumbnailUrl = content.youtube_id
    ? getYoutubeThumbnailUrl(content.youtube_id, YOUTUBE_THUMBNAIL_QUALITIES[qualityIndex])
    : '';

  if (content.thumbnail_image_url) {
    return (
      <OptimizedImage
        src={content.thumbnail_image_url}
        width={content.thumbnail_width ?? 1200}
        height={content.thumbnail_height ?? 630}
        sizes="(max-width: 575px) 100vw, 270px"
      />
    );
  }

  if (!youtubeThumbnailUrl) {
    return null;
  }

  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src={youtubeThumbnailUrl}
      alt=""
      onLoad={(event) => {
        if (event.currentTarget.naturalWidth <= 120 && qualityIndex < YOUTUBE_THUMBNAIL_QUALITIES.length - 1) {
          setQualityIndex(qualityIndex + 1);
        }
      }}
      onError={() =>
        setQualityIndex((previousIndex) =>
          previousIndex < YOUTUBE_THUMBNAIL_QUALITIES.length - 1 ? previousIndex + 1 : previousIndex,
        )
      }
    />
  );
}

export default function Opt({
  isCommunity,
  initialData,
  initialError,
  initialPopularPosts,
  initialSubscriptionStatus,
  initialDonationStatus,
  seriesOptions,
  pageSizeOptions,
  defaultPageSize,
}: Props) {
  const router = useRouter();
  const params = useParams();
  const searchParams = useSearchParams();
  const siteName = normalizeText(params.siteName);
  const boardName = normalizeText(params.boardName).toLowerCase();

  const initialPage = parsePage(searchParams.get('page'));
  const initialKeyword = normalizeText(searchParams.get('keyword'));
  const authorName = normalizeText(searchParams.get('author'));

  const [board] = useState<BoardItem | null>(initialData?.board ?? null);
  const [contents] = useState<PostItem[]>(initialData?.contents ?? []);
  const [keywordInput, setKeywordInput] = useState(initialKeyword);
  const [isNavigating, startNavigation] = useTransition();
  const [searchKeyword] = useState(initialKeyword);
  const [selectedSeries] = useState<SelectedSeries | null>(initialData?.selectedSeries ?? null);
  const [currentPage] = useState(initialData?.page ?? initialPage);
  const [totalCount] = useState(initialData?.totalCount ?? 0);
  const [totalPage] = useState(initialData?.totalPage ?? 1);
  const pageSize = pageSizeOptions.includes(initialData?.size ?? Number.NaN)
    ? (initialData?.size ?? defaultPageSize)
    : defaultPageSize;
  const [boardViewType, setBoardViewType] = useState<BoardViewType>('default');
  const [canWritePost] = useState(Boolean(initialData?.actions?.canWritePost));
  const [blogType] = useState<string | null>(initialData?.blogType ?? null);
  const [errorMessage] = useState(initialError);
  const theme = useTheme();
  const isNotMobile = useMediaQuery(theme.breakpoints.up('lg'));
  const isNotTablet = useMediaQuery(theme.breakpoints.up('xl'));
  const isMinimal = useMediaQuery(theme.breakpoints.down('sm'));
  const isMobile = !isNotMobile;
  const isTablet = !isNotTablet;

  function renderAuthorName(content: PostItem, ariaLabel?: string) {
    return (
      <cite aria-label={ariaLabel}>
        {isCommunity ? (
          <CommunityMemberMenu
            siteName={siteName}
            name={content.author_name}
            boardName={boardName}
            boardLabel={board?.board_label ?? content.board_label}
          />
        ) : (
          content.author_name
        )}
      </cite>
    );
  }

  function updateRoute(nextPage: number, nextKeyword: string, nextSeriesName = '', nextPageSize = pageSize) {
    const queryParams = new URLSearchParams();

    queryParams.set('size', String(nextPageSize));

    if (nextPage > 1) {
      queryParams.set('page', String(nextPage));
    }

    if (nextKeyword) {
      queryParams.set('keyword', nextKeyword);
    }

    if (nextSeriesName) {
      queryParams.set('seriesName', nextSeriesName);
    }

    if (authorName) {
      queryParams.set('author', authorName);
    }

    const queryString = queryParams.toString();

    startNavigation(() =>
      router.push(queryString ? `/${siteName}/${boardName}?${queryString}` : `/${siteName}/${boardName}`),
    );
  }

  function handleSearchSubmit(event: FormSubmitEvent) {
    event.preventDefault();

    const nextKeyword = normalizeText(keywordInput);
    const nextSeriesName = normalizeText(searchParams.get('seriesName')).toLowerCase();

    updateRoute(1, nextKeyword, nextSeriesName);
  }

  function handlePageClick(nextPage: number) {
    if (nextPage < 1 || nextPage > totalPage || nextPage === currentPage) {
      return;
    }

    const nextSeriesName = normalizeText(searchParams.get('seriesName')).toLowerCase();

    updateRoute(nextPage, searchKeyword, nextSeriesName);
  }

  function handlePageSizeChange(event: SelectChangeEvent) {
    const nextPageSize = Number(event.target.value);

    if (!pageSizeOptions.includes(nextPageSize) || nextPageSize === pageSize) {
      return;
    }

    const nextSeriesName = normalizeText(searchParams.get('seriesName')).toLowerCase();

    updateRoute(1, searchKeyword, nextSeriesName, nextPageSize);
  }

  function handleSeriesChange(event: SelectChangeEvent) {
    const nextSeriesName = normalizeText(event.target.value).toLowerCase();

    if (nextSeriesName === seriesNameParam) {
      return;
    }

    updateRoute(1, searchKeyword, nextSeriesName);
  }

  function handleSeriesClick(seriesKey: string | null) {
    const nextSeriesName = normalizeText(seriesKey).toLowerCase();

    if (!nextSeriesName) {
      return;
    }

    updateRoute(1, searchKeyword, nextSeriesName);
  }

  const isSearchMode = Boolean(searchKeyword || authorName);
  const seriesNameParam = normalizeText(searchParams.get('seriesName')).toLowerCase();
  const hasSeriesOptions = isCommunity && seriesOptions.length > 0;
  const getContentHref = (slug: string) => {
    const contentPath = `/${siteName}/${boardName}/${slug}`;

    return seriesNameParam
      ? `${contentPath}?${new URLSearchParams({ seriesName: seriesNameParam }).toString()}`
      : contentPath;
  };
  const getDisplayIdx = (content: PostItem) =>
    seriesNameParam && typeof content.series_idx === 'number' ? content.series_idx : content.idx;
  const pageNumbers = getPageNumbers(currentPage, totalPage);
  const hasPreviousPager = pageNumbers[0] > 1;
  const hasNextPager = pageNumbers[pageNumbers.length - 1] < totalPage;

  if (errorMessage) {
    return (
      <Container
        pageBack={isSearchMode ? `/${siteName}/${boardName}` : `/${siteName}`}
        pageTitle={
          isSearchMode ? searchKeyword : selectedSeries ? selectedSeries.series_label : board ? board.board_label : ''
        }
      >
        <div className="container">
          <div className={`${styles.content} content`}>
            <ScreenState
              kind="error"
              action={
                errorMessage === '매니저 전용 게시판입니다.' ? (
                  <Anchor className="button medium action" href={`/${siteName}`}>
                    홈 이동
                  </Anchor>
                ) : null
              }
            >
              {errorMessage}
            </ScreenState>
          </div>
        </div>
      </Container>
    );
  }

  return (
    <Container
      pageBack={isSearchMode ? `/${siteName}/${boardName}` : `/${siteName}`}
      pageTitle={
        isSearchMode ? searchKeyword : selectedSeries ? selectedSeries.series_label : board ? board.board_label : ''
      }
    >
      <div className="container">
        {isCommunity && !isMobile ? (
          <aside>
            <SiteInfo />
            <TableList />
          </aside>
        ) : null}

        <div
          className={`${styles.content} content`}
          style={{
            maxWidth: isCommunity ? (isMobile ? 992 : 'none') : 807,
            flex: isMobile ? 'none' : '1 0',
            width: isMobile ? '100%' : 'auto',
          }}
        >
          {isCommunity ? (
            <>
              {isMobile ? (
                <TableListMobile
                  board={board}
                  selectedSeries={selectedSeries}
                  isCommunity={isCommunity}
                  initialSubscriptionStatus={initialSubscriptionStatus}
                  initialDonationStatus={initialDonationStatus}
                  seriesOptions={seriesOptions}
                  selectedSeriesKey={seriesNameParam}
                />
              ) : (
                <h2>
                  {isSearchMode ? (
                    <ManageSearchIcon />
                  ) : board ? (
                    renderBoardTypeIcon(board.board_type)
                  ) : (
                    <ListAltOutlinedIcon />
                  )}
                  {isSearchMode ? (
                    <span>
                      <strong>{searchKeyword}</strong>
                      {` 검색 결과 (${totalCount}건)`}
                    </span>
                  ) : selectedSeries ? (
                    <span>{selectedSeries.series_label}</span>
                  ) : board ? (
                    <span>{board.board_label}</span>
                  ) : null}
                  {selectedSeries &&
                  (board?.board_type === 'basic' || board?.board_type === 'gallery') &&
                  blogType !== 'team' ? (
                    <>
                      <SubscriptionButton
                        siteName={siteName}
                        boardName={boardName}
                        board={board}
                        selectedSeries={selectedSeries}
                        selectedBoard={true}
                        initialStatus={initialSubscriptionStatus}
                      />
                      <DonationButton
                        siteName={siteName}
                        targetType="series"
                        boardName={boardName}
                        seriesName={selectedSeries.series_key}
                        initialStatus={initialDonationStatus}
                      />
                    </>
                  ) : null}
                  <MoreMenu targetType="board" siteName={siteName} boardName={boardName} />
                </h2>
              )}
            </>
          ) : (
            <SiteProfile />
          )}

          <div className={styles['board-search-container']}>
            {hasSeriesOptions ? (
              <FormControl size="small" className={styles['series-select']}>
                <Select
                  value={seriesNameParam}
                  onChange={handleSeriesChange}
                  displayEmpty
                  inputProps={{ 'aria-label': '연재 선택' }}
                >
                  <MenuItem value="">연재 선택</MenuItem>
                  {seriesOptions.map((series) => (
                    <MenuItem key={series.series_key} value={series.series_key}>
                      {series.series_label}
                    </MenuItem>
                  ))}
                </Select>
              </FormControl>
            ) : null}
            <FormControl size="small" className={styles['page-size-select']}>
              <Select
                value={String(pageSize)}
                onChange={handlePageSizeChange}
                inputProps={{ 'aria-label': '페이지당 게시글 수' }}
              >
                {pageSizeOptions.map((sizeOption) => (
                  <MenuItem key={sizeOption} value={String(sizeOption)}>
                    {sizeOption}개씩
                  </MenuItem>
                ))}
              </Select>
            </FormControl>
            <form onSubmit={handleSearchSubmit} className="form">
              <fieldset>
                <legend>게시글 검색</legend>
                <div className={styles['form-group']}>
                  <div className={styles['form-control']}>
                    <input
                      type="search"
                      value={keywordInput}
                      placeholder="검색어를 입력해주세요"
                      onChange={(event) => setKeywordInput(event.currentTarget.value)}
                    />
                  </div>
                  {keywordInput ? (
                    <Tooltip title="검색어 지우기">
                      <button type="button" className={styles['search-reset']} onClick={() => setKeywordInput('')}>
                        <CloseRoundedIcon />
                      </button>
                    </Tooltip>
                  ) : null}
                  <Tooltip title="검색">
                    <button type="submit" className={styles['search-submit']} disabled={isNavigating}>
                      <SearchIcon />
                    </button>
                  </Tooltip>
                </div>
              </fieldset>
            </form>
          </div>

          {!isCommunity && isSearchMode ? <p>{totalCount}개의 포스트를 찾았습니다.</p> : null}

          {!isSearchMode && board?.board_type === 'gallery' ? (
            <div className={styles['select-board-type']}>
              <ul>
                <li>
                  <Tooltip title="갤러리로 보기">
                    <button
                      type="button"
                      className={boardViewType === 'default' ? styles.selected : undefined}
                      onClick={() => setBoardViewType('default')}
                    >
                      <CollectionsOutlinedIcon />
                    </button>
                  </Tooltip>
                </li>
                <li>
                  <Tooltip title="리스트로 보기">
                    <button
                      type="button"
                      className={boardViewType === 'list' ? styles.selected : undefined}
                      onClick={() => setBoardViewType('list')}
                    >
                      <FormatListNumberedOutlinedIcon />
                    </button>
                  </Tooltip>
                </li>
              </ul>
            </div>
          ) : null}

          {!isSearchMode && board?.board_type === 'youtube' ? (
            <div className={styles['select-board-type']}>
              <ul>
                <li>
                  <Tooltip title="유튜브로 보기">
                    <button
                      type="button"
                      className={boardViewType === 'default' ? styles.selected : undefined}
                      onClick={() => setBoardViewType('default')}
                    >
                      <OndemandVideoOutlinedIcon />
                    </button>
                  </Tooltip>
                </li>
                <li>
                  <Tooltip title="리스트로 보기">
                    <button
                      type="button"
                      className={boardViewType === 'list' ? styles.selected : undefined}
                      onClick={() => setBoardViewType('list')}
                    >
                      <FormatListNumberedOutlinedIcon />
                    </button>
                  </Tooltip>
                </li>
              </ul>
            </div>
          ) : null}

          {!isSearchMode && board?.board_type === 'feed' ? (
            <div className={styles['select-board-type']}>
              <ul>
                <li>
                  <Tooltip title="피드로 보기">
                    <button
                      type="button"
                      className={boardViewType === 'default' ? styles.selected : undefined}
                      onClick={() => setBoardViewType('default')}
                    >
                      <DynamicFeedOutlinedIcon />
                    </button>
                  </Tooltip>
                </li>
                <li>
                  <Tooltip title="리스트로 보기">
                    <button
                      type="button"
                      className={boardViewType === 'list' ? styles.selected : undefined}
                      onClick={() => setBoardViewType('list')}
                    >
                      <FormatListNumberedOutlinedIcon />
                    </button>
                  </Tooltip>
                </li>
              </ul>
            </div>
          ) : null}

          {contents.length === 0 ? (
            isSearchMode ? (
              <div className="paper paper-error">검색 결과가 없습니다.</div>
            ) : (
              <ScreenState>첫 글을 써보세요!</ScreenState>
            )
          ) : isSearchMode ? (
            <div className="paper">
              {isMobile ? (
                <ol className="list">
                  {contents.map((content) => (
                    <li key={content.id}>
                      <Anchor href={getContentHref(content.slug)}>
                        <div className="subject">
                          {hasPostBadgeChips({
                            aiUsage: content.ai_usage,
                            promotionBadge: content.promotion_badge,
                            seriesBadge: content.series_badge,
                          }) ? (
                            <Box sx={{ mb: 0.5 }}>
                              <PostBadgeChips
                                aiUsage={content.ai_usage}
                                promotionBadge={content.promotion_badge}
                                seriesBadge={content.series_badge}
                              />
                            </Box>
                          ) : null}
                          <div className="board-subject">
                            {content.prefix_label ? (
                              <small className="prefix-name board-chip" aria-label="말머리">
                                {content.prefix_label}
                              </small>
                            ) : null}
                            {content.series_label ? (
                              <small className="series-name board-chip" aria-label="연재명">
                                {content.series_label}
                              </small>
                            ) : null}
                            {content.is_poll ? (
                              <i className="poll-icon" aria-label="투표글">
                                <HowToVoteIcon />
                              </i>
                            ) : null}
                            {content.is_closed ? <em>(삭제글)</em> : null}
                            <span>
                              {renderHighlightedText(
                                content.subject,
                                content.search_title_matched ? searchKeyword : '',
                              )}
                            </span>
                            {content.comment_count > 0 ? (
                              <strong aria-label="댓글 수">{`(${content.comment_count})`}</strong>
                            ) : null}
                          </div>
                          {content.search_content_matched ? (
                            <div className="board-content">
                              {renderHighlightedText(content.search_content, searchKeyword)}
                            </div>
                          ) : null}
                        </div>
                        <div className="tail">
                          {renderAuthorName(content, '작성자')}
                          <time aria-label={isCommunity ? '작성일' : '게시일'}>
                            {formatTimeAgo(content.published_at ?? content.created_at)}
                          </time>
                        </div>
                      </Anchor>
                    </li>
                  ))}
                </ol>
              ) : (
                <table>
                  <caption>게시글 검색 결과</caption>
                  <colgroup>
                    <col />
                    <col style={{ width: 127 }} />
                    <col style={{ width: 77 }} />
                  </colgroup>
                  <thead>
                    <tr>
                      <th className="long-cell">제목</th>
                      <th className="long-cell">{isCommunity ? '작성자' : '작가'}</th>
                      <th>{isCommunity ? '작성일' : '게시일'}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {contents.map((content) => (
                      <tr key={content.id} className={content.is_pin ? 'pinned' : undefined}>
                        <td className="long-cell">
                          <div className="board-subject">
                            {isCommunity ? (
                              <>
                                {content.is_pin ? (
                                  <i className="pin-icon" aria-label="상단고정글">
                                    <PushPinRoundedIcon />
                                  </i>
                                ) : (
                                  <i className="number">{getDisplayIdx(content)}</i>
                                )}
                              </>
                            ) : null}
                            {content.prefix_label ? (
                              <small className="prefix-name board-chip" aria-label="말머리">
                                {content.prefix_label}
                              </small>
                            ) : null}
                            {!seriesNameParam && content.series_label ? (
                              <Tooltip title="연재명">
                                <button
                                  type="button"
                                  className="series-name board-chip"
                                  onClick={() => handleSeriesClick(content.series_key)}
                                >
                                  {content.series_label}
                                </button>
                              </Tooltip>
                            ) : null}
                            {hasPostBadgeChips({
                              aiUsage: content.ai_usage,
                              promotionBadge: content.promotion_badge,
                              seriesBadge: content.series_badge,
                            }) ? (
                              <PostBadgeChips
                                aiUsage={content.ai_usage}
                                promotionBadge={content.promotion_badge}
                                seriesBadge={content.series_badge}
                              />
                            ) : null}
                            {content.is_poll ? (
                              <i className="poll-icon" aria-label="투표글">
                                <HowToVoteIcon />
                              </i>
                            ) : null}
                            {content.is_closed ? <em>(삭제글)</em> : null}
                            <Anchor href={getContentHref(content.slug)}>
                              {renderHighlightedText(
                                content.subject,
                                content.search_title_matched ? searchKeyword : '',
                              )}
                            </Anchor>
                            {content.comment_count > 0 ? (
                              <strong aria-label="댓글 수">{`(${content.comment_count})`}</strong>
                            ) : null}
                          </div>
                          {content.search_content_matched ? (
                            <div className="board-content">
                              {renderHighlightedText(content.search_content, searchKeyword)}
                            </div>
                          ) : null}
                        </td>
                        <td className="long-cell">{renderAuthorName(content)}</td>
                        <td>{formatTimeAgo(content.published_at ?? content.created_at)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </div>
          ) : board?.board_type === 'gallery' && boardViewType === 'default' ? (
            <div className="paper">
              <div className={styles['gallery-items']}>
                {contents.map((content) => {
                  const thumbnail = getGalleryThumbnail(content);
                  const imageCount = getImageCount(content);
                  return (
                    <div className={styles['gallery-card']} key={content.id}>
                      <Anchor href={getContentHref(content.slug)}>
                        <div className={styles.thumbnail}>
                          <span>
                            {content.is_pin ? (
                              <i className={styles['pin-icon']} aria-label="상단고정글">
                                <PushPinRoundedIcon />
                              </i>
                            ) : (
                              <i className={styles.number}>{getDisplayIdx(content)}</i>
                            )}
                            {content.published_status === 'draft' ? <em>(임시글)</em> : null}
                          </span>
                          <small>{`${imageCount}개 이미지`}</small>
                          {thumbnail ? (
                            <OptimizedImage
                              src={thumbnail.url}
                              width={thumbnail.width}
                              height={thumbnail.height}
                              sizes="(max-width: 575px) 100vw, 270px"
                            />
                          ) : null}
                        </div>
                      </Anchor>
                      <div className={styles.info}>
                        <div className={styles.subject}>
                          {hasPostBadgeChips({
                            aiUsage: content.ai_usage,
                            promotionBadge: content.promotion_badge,
                            seriesBadge: content.series_badge,
                          }) ? (
                            <Box sx={{ mb: 0.5 }}>
                              <PostBadgeChips
                                aiUsage={content.ai_usage}
                                promotionBadge={content.promotion_badge}
                                seriesBadge={content.series_badge}
                              />
                            </Box>
                          ) : null}
                          <strong>
                            {content.is_closed ? '(삭제글) ' : null}
                            {content.prefix_label ? `[${content.prefix_label}] ` : null}
                            {!seriesNameParam && content.series_label ? (
                              <Tooltip title="연재명">
                                <button
                                  type="button"
                                  className="series-name board-chip"
                                  onClick={() => handleSeriesClick(content.series_key)}
                                >
                                  {content.series_label}
                                </button>
                              </Tooltip>
                            ) : null}
                            <Anchor href={getContentHref(content.slug)}>{content.subject}</Anchor>
                          </strong>
                        </div>
                        <div className={styles.author}>{renderAuthorName(content)}</div>
                        <div className={styles.tail}>
                          <time>{formatTimeAgo(content.published_at ?? content.created_at)}</time>
                          {content.comment_count > 0 ? <span>댓글 {content.comment_count}</span> : null}
                          <span>조회 {content.post_count}</span>
                          <ReviewRating rating={content.review_rating} variant="text" />
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          ) : board?.board_type === 'youtube' && boardViewType === 'default' ? (
            <div className="paper">
              <div className={styles['youtube-items']}>
                {contents.map((content) => (
                  <Anchor href={getContentHref(content.slug)} key={content.id}>
                    <div className={styles.thumbnail}>
                      <span>
                        {content.is_pin ? (
                          <i className={styles['pin-icon']} aria-label="상단고정글">
                            <PushPinRoundedIcon />
                          </i>
                        ) : (
                          <i className={styles.number}>{getDisplayIdx(content)}</i>
                        )}
                        {content.published_status === 'draft' ? <em>(임시글)</em> : null}
                      </span>
                      <YoutubeThumbnailImage content={content} />
                    </div>
                    <div className={styles.info}>
                      <div className={styles.subject}>
                        {hasPostBadgeChips({
                          aiUsage: content.ai_usage,
                          promotionBadge: content.promotion_badge,
                          seriesBadge: content.series_badge,
                        }) ? (
                          <Box sx={{ mb: 0.5 }}>
                            <PostBadgeChips
                              aiUsage={content.ai_usage}
                              promotionBadge={content.promotion_badge}
                              seriesBadge={content.series_badge}
                            />
                          </Box>
                        ) : null}
                        <strong>
                          {content.is_closed ? '(삭제글) ' : null}
                          {content.prefix_label ? `[${content.prefix_label}] ` : null}
                          {content.subject}
                        </strong>
                      </div>
                      <div className={styles.author}>{renderAuthorName(content)}</div>
                      <div className={styles.tail}>
                        <time>{formatTimeAgo(content.published_at ?? content.created_at)}</time>
                        {content.comment_count > 0 ? <span>댓글 {content.comment_count}</span> : null}
                        <span>조회 {content.post_count}</span>
                        <ReviewRating rating={content.review_rating} variant="text" />
                      </div>
                    </div>
                  </Anchor>
                ))}
              </div>
            </div>
          ) : board?.board_type === 'feed' && boardViewType === 'default' ? (
            <div className="paper">
              <div className={styles['feed-items']}>
                {contents.map((content) => (
                  <div className={styles['feed-item']} key={content.id}>
                    <div className={styles['content-simple']}>{truncateText(content.content_simple, 140)}</div>
                    <div className={styles.info}>
                      <span>
                        {content.is_pin ? (
                          <i className={styles['pin-icon']} aria-label="상단고정글">
                            <PushPinRoundedIcon />
                          </i>
                        ) : (
                          <i className={styles.number}>{getDisplayIdx(content)}</i>
                        )}
                        {content.published_status === 'draft' ? <em>(임시글)</em> : null}
                      </span>
                      {renderAuthorName(content)}
                      <time className={styles.item}>{formatTimeAgo(content.published_at ?? content.created_at)}</time>
                      {content.comment_count > 0 ? (
                        <span className={styles.item}>댓글 {content.comment_count}</span>
                      ) : null}
                      <span className={styles.item}>조회 {content.post_count}</span>
                      <ReviewRating rating={content.review_rating} variant="text" className={styles.item} />
                      <Anchor href={getContentHref(content.slug)} className={styles.item}>
                        <span>더보기</span>
                        <ChevronRightRoundedIcon />
                      </Anchor>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          ) : board?.board_type === 'blog' ? (
            <div className="paper">
              <div className={styles['blog-items']}>
                {contents.map((content) => (
                  <Anchor href={getContentHref(content.slug)} key={content.id}>
                    <div className={styles.thumbnail}>
                      <span>{content.published_status === 'draft' ? <em>(임시글)</em> : null}</span>
                      {content.thumbnail_image_url ? (
                        <OptimizedImage
                          src={content.thumbnail_image_url}
                          width={content.thumbnail_width ?? 1200}
                          height={content.thumbnail_height ?? 630}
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
                          aiUsage: content.ai_usage,
                          promotionBadge: content.promotion_badge,
                          seriesBadge: content.series_badge,
                        }) ? (
                          <Box sx={{ mb: 0.5 }}>
                            <PostBadgeChips
                              aiUsage={content.ai_usage}
                              promotionBadge={content.promotion_badge}
                              seriesBadge={content.series_badge}
                            />
                          </Box>
                        ) : null}
                        <strong>
                          {content.is_closed ? '(삭제글) ' : null}
                          {content.series_label && !seriesNameParam ? `[${content.series_label}] ` : null}
                          {content.subject}
                        </strong>
                        <span>{content.summary}</span>
                      </div>
                      <div className={styles.author}>{renderAuthorName(content)}</div>
                      <div className={styles.tail}>
                        <time>{formatTimeAgo(content.published_at ?? content.created_at)}</time>
                        {content.comment_count > 0 ? <span>댓글 {content.comment_count}</span> : null}
                        <span>조회 {content.post_count}</span>
                        <ReviewRating rating={content.review_rating} variant="text" />
                      </div>
                    </div>
                  </Anchor>
                ))}
              </div>
            </div>
          ) : (
            <div className="paper">
              {isMobile ? (
                <ol className="list">
                  {contents.map((content) => (
                    <li key={content.id}>
                      <Anchor className={content.is_pin ? 'pinned' : undefined} href={getContentHref(content.slug)}>
                        <div className="subject">
                          {hasPostBadgeChips({
                            aiUsage: content.ai_usage,
                            promotionBadge: content.promotion_badge,
                            seriesBadge: content.series_badge,
                          }) ? (
                            <Box sx={{ mb: 0.5 }}>
                              <PostBadgeChips
                                aiUsage={content.ai_usage}
                                promotionBadge={content.promotion_badge}
                                seriesBadge={content.series_badge}
                              />
                            </Box>
                          ) : null}
                          <div className="board-subject">
                            {content.is_pin ? (
                              <i className="pin-icon" aria-label="상단고정글">
                                <PushPinRoundedIcon />
                              </i>
                            ) : null}
                            {content.prefix_label ? (
                              <small className="prefix-name board-chip" aria-label="말머리">
                                {content.prefix_label}
                              </small>
                            ) : null}
                            {content.series_label ? (
                              <small className="series-name board-chip" aria-label="연재명">
                                {content.series_label}
                              </small>
                            ) : null}
                            {content.is_poll ? (
                              <i className="poll-icon" aria-label="투표글">
                                <HowToVoteIcon />
                              </i>
                            ) : null}
                            {content.published_status === 'draft' ? <em>(임시글)</em> : null}
                            {content.is_closed ? <em>(삭제글)</em> : null}
                            <span>{content.subject}</span>
                            {content.comment_count > 0 ? (
                              <strong aria-label="댓글 수">{`(${content.comment_count})`}</strong>
                            ) : null}
                          </div>
                        </div>
                        <div className="tail">
                          {renderAuthorName(content, '작성자')}
                          <time aria-label={isCommunity ? '작성일' : '게시일'}>
                            {formatTimeAgo(content.published_at ?? content.created_at)}
                          </time>
                          <span>
                            <VisibilityOutlinedIcon aria-label="조회수" sx={{ width: 14, height: 14 }} />
                            {content.post_count}
                          </span>
                          <ReviewRating rating={content.review_rating} iconSx={{ width: 14, height: 14 }} />
                        </div>
                      </Anchor>
                    </li>
                  ))}
                </ol>
              ) : (
                <table>
                  <caption>게시글 목록</caption>
                  <colgroup>
                    <col />
                    <col style={{ width: 127 }} />
                    <col style={{ width: 77 }} />
                    <col style={{ width: 67 }} />
                    <col style={{ width: 77 }} />
                  </colgroup>
                  <thead>
                    <tr>
                      <th className="long-cell">제목</th>
                      <th className="long-cell">작성자</th>
                      <th>{isCommunity ? '작성일' : '게시일'}</th>
                      <th>조회수</th>
                      <th>평점</th>
                    </tr>
                  </thead>

                  <tbody>
                    {contents.map((content) => (
                      <tr key={content.id} className={content.is_pin ? 'pinned' : undefined}>
                        <td className="long-cell">
                          <div className="board-subject">
                            {content.is_pin ? (
                              <i className="pin-icon" aria-label="상단고정글">
                                <PushPinRoundedIcon />
                              </i>
                            ) : (
                              <i className="number">{getDisplayIdx(content)}</i>
                            )}
                            {content.prefix_label ? (
                              <small className="prefix-name board-chip" aria-label="말머리">
                                {content.prefix_label}
                              </small>
                            ) : null}
                            {!seriesNameParam && content.series_label ? (
                              <Tooltip title="연재명">
                                <button
                                  type="button"
                                  className="series-name board-chip"
                                  onClick={() => handleSeriesClick(content.series_key)}
                                >
                                  {content.series_label}
                                </button>
                              </Tooltip>
                            ) : null}
                            {hasPostBadgeChips({
                              aiUsage: content.ai_usage,
                              promotionBadge: content.promotion_badge,
                              seriesBadge: content.series_badge,
                            }) ? (
                              <PostBadgeChips
                                aiUsage={content.ai_usage}
                                promotionBadge={content.promotion_badge}
                                seriesBadge={content.series_badge}
                              />
                            ) : null}
                            {content.is_poll ? (
                              <i className="poll-icon" aria-label="투표글">
                                <HowToVoteIcon />
                              </i>
                            ) : null}
                            {content.published_status === 'draft' ? <em>(임시글)</em> : null}
                            {content.is_closed ? <em>(삭제글)</em> : null}
                            <Anchor href={getContentHref(content.slug)}>{content.subject}</Anchor>
                            {content.comment_count > 0 ? (
                              <strong aria-label="댓글 수">{`(${content.comment_count})`}</strong>
                            ) : null}
                          </div>
                        </td>
                        <td className="long-cell">{renderAuthorName(content)}</td>
                        <td>{formatTimeAgo(content.published_at ?? content.created_at)}</td>
                        <td>{content.post_count}</td>
                        <td>{formatReviewRating(content.review_rating) || '리뷰 없음'}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </div>
          )}

          {totalPage > 1 ? (
            <nav className={styles.pagination} aria-label="페이지네이션">
              {hasPreviousPager ? (
                <Tooltip title="이전 페이지 묶음">
                  <button type="button" onClick={() => handlePageClick(pageNumbers[0] - 1)} className={styles.pager}>
                    <ArrowBackIosRoundedIcon />
                  </button>
                </Tooltip>
              ) : null}

              {pageNumbers.map((pageNumber) => (
                <button
                  key={pageNumber}
                  type="button"
                  onClick={() => handlePageClick(pageNumber)}
                  className={pageNumber === currentPage ? styles.current : undefined}
                  aria-current={pageNumber === currentPage ? 'page' : undefined}
                >
                  {pageNumber}
                </button>
              ))}

              {hasNextPager ? (
                <Tooltip title="다음 페이지 묶음">
                  <button
                    type="button"
                    onClick={() => handlePageClick(pageNumbers[pageNumbers.length - 1] + 1)}
                    className={styles.pager}
                  >
                    <ArrowForwardIosRoundedIcon />
                  </button>
                </Tooltip>
              ) : null}
            </nav>
          ) : null}

          {canWritePost && (!isCommunity || isMobile) ? (
            isMobile ? (
              <FabNew isCommunity={isCommunity} />
            ) : (
              <div className={styles['button-group']}>
                <Anchor href={`/${siteName}/manage/contents/posts/new`} className={`${styles.submit} button`}>
                  글쓰기
                </Anchor>
              </div>
            )
          ) : null}
          {isCommunity && isMobile ? (
            <Stack
              direction={isMinimal ? 'column' : 'row'}
              gap={1}
              justifyContent={isMinimal ? undefined : 'space-between'}
            >
              <div>
                <SiteInfo />
              </div>
              <div>
                <UserInfo />
              </div>
            </Stack>
          ) : null}
        </div>
        {isCommunity && !isTablet ? (
          <aside>
            <UserInfo />
            <BoardPostCountTableList initialData={initialPopularPosts} />
          </aside>
        ) : null}
      </div>
    </Container>
  );
}
