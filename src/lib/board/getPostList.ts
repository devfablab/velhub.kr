import { getPostThumbnailUrl } from '@/lib/board/postThumbnail';
import { getR2PublicUrl } from '@/lib/clients/r2Public';
import { getSupabaseAdmin } from '@/lib/clients/supabase';
import { decrypt } from '@/lib/encryption/decrypt';
import type { PostPromotionBadge, PostSeriesBadge } from '@/lib/service/site/blog/postBadges';
import { getPostBadgeMap, getPostBadges } from '@/lib/service/site/blog/postBadges.server';
import { normalizeText } from '@/lib/utils';

type SessionCase = 'guest' | 'member' | 'staff';
type PostListSort = 'latest' | 'post_count';

type GetPostListOptions = {
  siteId: string;
  siteKey: string;
  siteType: string;
  boardId?: string | null;
  page: number;
  size: number;
  filter: 'all' | 'deleted';
  sessionCase: SessionCase;
  stigmaId: string | null;
  keyword?: string | null;
  sort?: PostListSort;
  includePin?: boolean;
  categoryId?: string | null;
  hashtagId?: string | null;
  authorIds?: string[] | null;
  excludedBoardIds?: string[] | null;
  excludeClosed?: boolean;
};

type SharedCoPost = {
  post_id: string;
  partner_category_ids: string[] | null;
  partner_series_id: string | null;
};

async function getSharedCoPosts(siteId: string, categoryId: string | null) {
  const supabaseAdmin = getSupabaseAdmin();
  const [coPostResult, boardResult] = await Promise.all([
    supabaseAdmin
      .from('co_posts')
      .select('post_id, partner_category_ids, partner_series_id')
      .eq('partner_site_id', siteId)
      .eq('status', 'active'),
    supabaseAdmin.from('boards').select('id').eq('site_id', siteId).eq('board_type', 'blog').maybeSingle(),
  ]);

  if (coPostResult.error || boardResult.error) {
    throw new Error('글 목록을 불러오지 못했습니다.');
  }

  const coPosts = ((coPostResult.data ?? []) as SharedCoPost[]).filter(
    (coPost) => !categoryId || (coPost.partner_category_ids ?? []).includes(categoryId),
  );

  return { coPosts, boardId: (boardResult.data?.id as string | undefined) ?? null };
}

type PostImage = {
  path: string;
  url: string;
  width: number | null;
  height: number | null;
};

type RawPostRow = {
  id: string;
  slug: number;
  subject: string;
  summary: string | null;
  content_html: string | null;
  content_markdown: string | null;
  content_simple: string | null;
  edited_at: string;
  created_at: string;
  idx: number;
  series_idx: number | null;
  board_id: string;
  site_id: string;
  user_id: string;
  is_closed: boolean;
  is_locked: boolean;
  closed_by: string | null;
  closed_at: string | null;
  closed_message: string | null;
  prefix_id: string | null;
  series_id: string | null;
  poll: unknown;
  published_at: string | null;
  published_status: 'draft' | 'published' | 'unknown';
  post_count: number | null;
  review_rating?: number | string | null;
  review_count?: number | null;
  is_pin: boolean;
  is_recommended: boolean;
  ai_usage?: string | null;
  thumbnail_image: string | null;
  thumbnail_width: number | null;
  thumbnail_height: number | null;
  auto_og_image: string | null;
  images: unknown;
  youtube_id: string | null;
};

export type BoardListItem = {
  id: string;
  board_key: string;
  board_label: string;
};

export type PostListItem = {
  id: string;
  slug: string;
  subject: string;
  summary: string;
  content_html: string | null;
  content_simple: string | null;
  edited_at: string;
  created_at: string;
  idx: number;
  series_idx: number | null;
  board_id: string;
  site_id: string;
  author_name: string;
  is_closed: boolean;
  closed_by: string | null;
  closed_at: string | null;
  closed_message: string | null;
  closed_by_name: string;
  prefix_id: string | null;
  prefix_label: string | null;
  series_id: string | null;
  series_label: string | null;
  is_poll: boolean;
  comment_count: number;
  search_title_matched: boolean;
  search_content_matched: boolean;
  search_content: string;
  published_at: string | null;
  published_status: 'draft' | 'published' | 'unknown';
  post_count: number;
  review_rating?: number | null;
  is_pin: boolean;
  is_recommended: boolean;
  ai_usage?: string | null;
  promotion_badge: PostPromotionBadge | null;
  series_badge: PostSeriesBadge | null;
  is_co_post: boolean;
  board_key: string;
  board_label: string;
  thumbnail_image_url: string | null;
  thumbnail_width: number | null;
  thumbnail_height: number | null;
  images: PostImage[] | null;
  youtube_id: string | null;
};

export type GetPostListResult = {
  contents: PostListItem[];
  totalCount: number;
  totalPage: number;
};

const POST_SELECT =
  'id, slug, subject, summary, content_html, content_markdown, content_simple, edited_at, created_at, idx, series_idx, board_id, site_id, user_id, is_closed, is_wording_blinded, closed_by, closed_at, closed_message, prefix_id, series_id, poll, published_at, published_status, post_count, is_pin, is_recommended, ai_usage, thumbnail_image, thumbnail_width, thumbnail_height, auto_og_image, images, youtube_id, is_locked, review_rating, review_count';

function stripHtml(value: string | null) {
  const normalizedValue = normalizeText(value);

  if (!normalizedValue) {
    return '';
  }

  return normalizedValue
    .replace(/<[^>]*>/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function getSearchTargetContent(post: RawPostRow) {
  return [post.content_simple, post.content_markdown, post.summary, stripHtml(post.content_html)]
    .map((value) => normalizeText(value))
    .filter(Boolean)
    .join(' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function getSearchSnippet(content: string, keyword: string) {
  const normalizedContent = normalizeText(content).replace(/\s+/g, ' ').trim();
  const normalizedKeyword = normalizeText(keyword);

  if (!normalizedContent || !normalizedKeyword) {
    return '';
  }

  const contentLowerCase = normalizedContent.toLowerCase();
  const keywordLowerCase = normalizedKeyword.toLowerCase();
  const matchedIndex = contentLowerCase.indexOf(keywordLowerCase);

  if (matchedIndex === -1) {
    return '';
  }

  const maxLength = 150;
  const halfLength = Math.floor((maxLength - normalizedKeyword.length) / 2);
  const startIndex = Math.max(0, matchedIndex - halfLength);
  const endIndex = Math.min(normalizedContent.length, startIndex + maxLength);
  const snippet = normalizedContent.slice(startIndex, endIndex);

  return `${startIndex > 0 ? '...' : ''}${snippet}${endIndex < normalizedContent.length ? '...' : ''}`;
}

type SupabaseFilterQuery = {
  or: (filters: string) => SupabaseFilterQuery;
};

function applySearchFilter<TQuery extends SupabaseFilterQuery>(query: TQuery, keyword: string): TQuery {
  return query.or(
    [
      `subject.ilike.%${keyword}%`,
      `summary.ilike.%${keyword}%`,
      `content_html.ilike.%${keyword}%`,
      `content_markdown.ilike.%${keyword}%`,
      `content_simple.ilike.%${keyword}%`,
    ].join(','),
  ) as TQuery;
}

function getPostImageUrl(path: string | null) {
  const normalizedPath = normalizeText(path);

  if (!normalizedPath) {
    return null;
  }

  const bucket = normalizedPath.includes('/') ? 'post' : 'og-image';

  return getR2PublicUrl(bucket, normalizedPath) || null;
}

function normalizePostImages(value: unknown): PostImage[] | null {
  if (!Array.isArray(value)) {
    return null;
  }

  const images = value
    .map((item): PostImage | null => {
      if (!item || typeof item !== 'object') {
        return null;
      }

      const image = item as {
        path?: unknown;
        url?: unknown;
        width?: unknown;
        height?: unknown;
      };

      const path = typeof image.path === 'string' ? image.path : '';
      const url = typeof image.url === 'string' ? image.url : (getPostImageUrl(path) ?? '');

      if (!url) {
        return null;
      }

      return {
        path,
        url,
        width: typeof image.width === 'number' ? image.width : null,
        height: typeof image.height === 'number' ? image.height : null,
      };
    })
    .filter((item): item is PostImage => Boolean(item));

  return images.length > 0 ? images : null;
}

export async function getPostList({
  siteId,
  siteType,
  boardId = null,
  page,
  size,
  filter,
  sessionCase,
  stigmaId,
  keyword = null,
  sort = 'latest',
  includePin = true,
  categoryId = null,
  hashtagId = null,
  authorIds = null,
  excludedBoardIds = null,
  excludeClosed = false,
}: GetPostListOptions): Promise<GetPostListResult> {
  const supabaseAdmin = getSupabaseAdmin();
  const isStaff = sessionCase === 'staff';
  const canViewFutureScheduledPosts = isStaff || (siteType === 'blog' && sessionCase === 'member');
  const from = (page - 1) * size;
  const to = from + size - 1;
  const searchKeyword = normalizeText(keyword);
  const normalizedAuthorIds = Array.from(new Set((authorIds ?? []).map(normalizeText).filter(Boolean)));
  const normalizedExcludedBoardIds = Array.from(new Set((excludedBoardIds ?? []).map(normalizeText).filter(Boolean)));
  const hasAuthorFilter = authorIds !== null;
  const shouldUsePinnedPosts = filter === 'all' && sort === 'latest' && includePin;
  const isAllBoardList = !boardId;

  if (hasAuthorFilter && normalizedAuthorIds.length === 0) {
    return {
      contents: [],
      totalCount: 0,
      totalPage: 1,
    };
  }

  const loadPinnedPosts = async (): Promise<RawPostRow[]> => {
    if (!shouldUsePinnedPosts) {
      return [];
    }

    let pinnedQuery = supabaseAdmin
      .from('posts')
      .select(POST_SELECT)
      .eq('site_id', siteId)
      .eq('is_pin', true)
      .eq('is_closed', false)
      .eq('published_status', 'published');

    pinnedQuery = stigmaId
      ? pinnedQuery.or(`is_wording_blinded.eq.false,user_id.eq.${stigmaId}`)
      : pinnedQuery.eq('is_wording_blinded', false);

    if (boardId) {
      pinnedQuery = pinnedQuery.eq('board_id', boardId).order('idx', { ascending: false });
    } else {
      pinnedQuery = pinnedQuery
        .order('published_at', { ascending: false, nullsFirst: false })
        .order('created_at', { ascending: false });
    }

    if (!boardId && normalizedExcludedBoardIds.length > 0) {
      pinnedQuery = pinnedQuery.not('board_id', 'in', `(${normalizedExcludedBoardIds.join(',')})`);
    }

    if (categoryId) {
      pinnedQuery = pinnedQuery.contains('categories', [categoryId]);
    }

    if (hashtagId) {
      pinnedQuery = pinnedQuery.contains('hashtag_ids', [hashtagId]);
    }

    if (hasAuthorFilter) {
      pinnedQuery = pinnedQuery.in('user_id', normalizedAuthorIds);
    }

    if (searchKeyword) {
      pinnedQuery = applySearchFilter(pinnedQuery, searchKeyword);
    }

    const pinnedResult = await pinnedQuery;

    if (pinnedResult.error) {
      throw new Error('글 목록을 불러오지 못했습니다.');
    }

    return (pinnedResult.data ?? []) as RawPostRow[];
  };

  const [pinnedPosts, shared] = await Promise.all([
    loadPinnedPosts(),
    siteType === 'blog' && !hasAuthorFilter && !hashtagId
      ? getSharedCoPosts(siteId, categoryId)
      : Promise.resolve({ coPosts: [] as SharedCoPost[], boardId: null }),
  ]);
  const sharedById = new Map(shared.coPosts.map((coPost) => [coPost.post_id, coPost]));
  const sharedIdList = shared.coPosts.map((coPost) => coPost.post_id).join(',');
  const hasSharedPosts = shared.coPosts.length > 0;

  let postsQuery = supabaseAdmin.from('posts').select(POST_SELECT, { count: 'exact' });

  postsQuery = hasSharedPosts
    ? postsQuery.or(`site_id.eq.${siteId},id.in.(${sharedIdList})`)
    : postsQuery.eq('site_id', siteId);

  postsQuery = stigmaId
    ? postsQuery.or(`is_wording_blinded.eq.false,user_id.eq.${stigmaId}`)
    : postsQuery.eq('is_wording_blinded', false);

  if (boardId) {
    postsQuery = hasSharedPosts
      ? postsQuery.or(`board_id.eq.${boardId},id.in.(${sharedIdList})`)
      : postsQuery.eq('board_id', boardId);
  } else if (normalizedExcludedBoardIds.length > 0) {
    postsQuery = postsQuery.not('board_id', 'in', `(${normalizedExcludedBoardIds.join(',')})`);
  }

  if (categoryId) {
    postsQuery = hasSharedPosts
      ? postsQuery.or(`categories.cs.{${categoryId}},id.in.(${sharedIdList})`)
      : postsQuery.contains('categories', [categoryId]);
  }

  if (hashtagId) {
    postsQuery = postsQuery.contains('hashtag_ids', [hashtagId]);
  }

  if (hasAuthorFilter) {
    postsQuery = postsQuery.in('user_id', normalizedAuthorIds);
  }

  if (filter === 'deleted') {
    postsQuery = postsQuery.eq('is_closed', true).eq('published_status', 'published');
  } else {
    if (shouldUsePinnedPosts || !includePin) {
      postsQuery = postsQuery.eq('is_pin', false);
    }

    if (!isStaff || excludeClosed) {
      postsQuery = postsQuery.eq('is_closed', false);
    } else if (stigmaId) {
      postsQuery = postsQuery.or(`is_closed.eq.false,user_id.neq.${stigmaId}`);
    }

    const nowIsoString = new Date().toISOString();

    const publishedVisibility = [
      'published_status.eq.published',
      `and(published_status.eq.unknown,published_at.lte.${nowIsoString})`,
    ];

    if (stigmaId) {
      publishedVisibility.push(`and(published_status.eq.draft,user_id.eq.${stigmaId})`);
    }

    if (hasSharedPosts && isStaff) {
      publishedVisibility.push(`and(published_status.eq.draft,id.in.(${sharedIdList}))`);
    }

    if (canViewFutureScheduledPosts) {
      publishedVisibility.push(`and(published_status.eq.unknown,published_at.gt.${nowIsoString})`);
    }

    postsQuery = postsQuery.or(publishedVisibility.join(','));
  }

  if (searchKeyword) {
    postsQuery = applySearchFilter(postsQuery, searchKeyword);
  }

  if (sort === 'post_count') {
    postsQuery = postsQuery.order('post_count', { ascending: false, nullsFirst: false }).order('created_at', {
      ascending: false,
    });
  } else if (isAllBoardList) {
    postsQuery = postsQuery
      .order('published_at', { ascending: false, nullsFirst: false })
      .order('created_at', { ascending: false });
  } else if (hasSharedPosts) {
    postsQuery = postsQuery.order('created_at', { ascending: false });
  } else {
    postsQuery = postsQuery.order('idx', { ascending: false });
  }

  postsQuery = postsQuery.range(from, to);

  const postsResult = await postsQuery;

  if (postsResult.error) {
    throw new Error('글 목록을 불러오지 못했습니다.');
  }

  const mergedPosts = [...pinnedPosts, ...((postsResult.data ?? []) as RawPostRow[])].map((post) => {
    const sharedCoPost = sharedById.get(post.id);

    if (!sharedCoPost || !shared.boardId) return post;

    return {
      ...post,
      board_id: shared.boardId,
      site_id: siteId,
      series_id: sharedCoPost.partner_series_id,
      series_idx: null,
    };
  });

  const postIds = Array.from(new Set(mergedPosts.map((post) => post.id).filter(Boolean)));
  const boardIds = Array.from(new Set(mergedPosts.map((post) => post.board_id).filter(Boolean)));
  const userIds = Array.from(
    new Set(
      mergedPosts.flatMap((post) => [post.user_id, post.closed_by]).filter((value): value is string => Boolean(value)),
    ),
  );
  const prefixIds = Array.from(
    new Set(mergedPosts.map((post) => post.prefix_id).filter((value): value is string => Boolean(value))),
  );
  const seriesIds = Array.from(
    new Set(mergedPosts.map((post) => post.series_id).filter((value): value is string => Boolean(value))),
  );

  const badgeMapPromise = getPostBadgeMap(mergedPosts);
  const [coPostResult, boardsResult, rhizomeStigmasResult, stigmaResult, prefixResult, seriesResult, commentResult] =
    await Promise.all([
      siteType === 'blog' && postIds.length > 0
        ? supabaseAdmin.from('co_posts').select('post_id').in('status', ['invited', 'active']).in('post_id', postIds)
        : Promise.resolve({ data: [] as { post_id: string }[], error: null }),
      boardIds.length > 0
        ? supabaseAdmin.from('boards').select('id, board_key, board_label').eq('site_id', siteId).in('id', boardIds)
        : Promise.resolve({ data: [], error: null }),
      userIds.length > 0
        ? supabaseAdmin.from('rhizome_stigmas').select('user_id, nickname').eq('site_id', siteId).in('user_id', userIds)
        : Promise.resolve({ data: [], error: null }),
      userIds.length > 0
        ? supabaseAdmin.from('stigmas').select('id, user_name').in('id', userIds)
        : Promise.resolve({ data: [], error: null }),
      prefixIds.length > 0
        ? supabaseAdmin.from('board_prefixes').select('id, prefix_label').in('id', prefixIds)
        : Promise.resolve({ data: [], error: null }),
      seriesIds.length > 0
        ? supabaseAdmin.from('board_series').select('id, series_label').in('id', seriesIds)
        : Promise.resolve({ data: [], error: null }),
      postIds.length > 0
        ? supabaseAdmin.from('post_comments').select('post_id').eq('is_deleted', false).in('post_id', postIds)
        : Promise.resolve({ data: [], error: null }),
    ]);

  if (
    boardsResult.error ||
    rhizomeStigmasResult.error ||
    stigmaResult.error ||
    prefixResult.error ||
    seriesResult.error ||
    commentResult.error
  ) {
    throw new Error('글 목록을 불러오지 못했습니다.');
  }

  const badgeMap = await badgeMapPromise;

  const coPostIds = new Set((coPostResult.data ?? []).map((row) => row.post_id as string));

  const boardMap = new Map(
    (boardsResult.data ?? []).map((row) => [
      row.id as string,
      {
        board_key: normalizeText(row.board_key),
        board_label: normalizeText(row.board_label),
      },
    ]),
  );

  const nicknameMap = new Map(
    (rhizomeStigmasResult.data ?? []).map((row) => [row.user_id as string, normalizeText(row.nickname)]),
  );

  const userNameMap = new Map(
    (stigmaResult.data ?? []).map((row) => {
      let decryptedUserName = '';

      try {
        decryptedUserName = row.user_name ? decrypt(row.user_name as string) : '';
      } catch {
        decryptedUserName = '';
      }

      return [row.id as string, decryptedUserName];
    }),
  );

  const prefixMap = new Map(
    (prefixResult.data ?? []).map((row) => [row.id as string, normalizeText(row.prefix_label)]),
  );

  const seriesMap = new Map(
    (seriesResult.data ?? []).map((row) => [row.id as string, normalizeText(row.series_label)]),
  );

  const commentCountMap = new Map<string, number>();

  (commentResult.data ?? []).forEach((row) => {
    const targetPostId = normalizeText(row.post_id);

    if (!targetPostId) {
      return;
    }

    commentCountMap.set(targetPostId, (commentCountMap.get(targetPostId) ?? 0) + 1);
  });

  const contents: PostListItem[] = mergedPosts.map((post) => {
    const boardInfo = boardMap.get(post.board_id);
    const searchTargetContent = getSearchTargetContent(post);
    const searchContent = searchKeyword ? getSearchSnippet(searchTargetContent, searchKeyword) : '';
    const searchTitleMatched = searchKeyword
      ? normalizeText(post.subject).toLowerCase().includes(searchKeyword.toLowerCase())
      : false;

    return {
      id: post.id,
      slug: String(post.slug),
      subject: post.subject,
      summary: post.summary ?? '',
      content_html: post.content_html,
      content_simple: post.content_simple,
      edited_at: post.edited_at,
      created_at: post.created_at,
      idx: post.idx,
      series_idx: post.series_idx,
      board_id: post.board_id,
      site_id: post.site_id,
      author_name: nicknameMap.get(post.user_id) || userNameMap.get(post.user_id) || '',
      is_closed: post.is_closed,
      is_locked: post.is_locked,
      closed_by: post.closed_by,
      closed_at: post.closed_at,
      closed_message: post.closed_message,
      closed_by_name: post.closed_by ? nicknameMap.get(post.closed_by) || userNameMap.get(post.closed_by) || '' : '',
      prefix_id: post.prefix_id,
      prefix_label: post.prefix_id ? (prefixMap.get(post.prefix_id) ?? null) : null,
      series_id: post.series_id,
      series_label: post.series_id ? (seriesMap.get(post.series_id) ?? null) : null,
      is_poll: Boolean(post.poll),
      comment_count: commentCountMap.get(post.id) ?? 0,
      search_title_matched: searchTitleMatched,
      search_content_matched: Boolean(searchContent),
      search_content: searchContent,
      published_at: post.published_at,
      published_status: post.published_status,
      post_count: typeof post.post_count === 'number' ? Number(post.post_count) : 0,
      review_rating: Number(post.review_count ?? 0) > 0 ? Number(post.review_rating ?? 0) : null,
      is_pin: post.is_pin === true,
      is_recommended: post.is_recommended === true,
      ai_usage: post.ai_usage ?? null,
      promotion_badge: getPostBadges(badgeMap, post.id).promotionBadge,
      series_badge: getPostBadges(badgeMap, post.id).seriesBadge,
      is_co_post: coPostIds.has(post.id),
      board_key: boardInfo?.board_key ?? '',
      board_label: boardInfo?.board_label ?? '',
      thumbnail_image_url: getPostThumbnailUrl(getPostImageUrl(post.thumbnail_image), post.auto_og_image) || null,
      thumbnail_width: post.thumbnail_width,
      thumbnail_height: post.thumbnail_height,
      images: normalizePostImages(post.images),
      youtube_id: post.youtube_id,
    };
  });

  const totalCount = postsResult.count ?? 0;
  const totalPage = Math.max(1, Math.ceil(totalCount / size));

  return {
    contents,
    totalCount,
    totalPage,
  };
}
