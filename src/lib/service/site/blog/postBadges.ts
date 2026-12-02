export type PostPromotionBadge = 'promotion' | 'sponsor' | 'advertisement';

export type PostSeriesBadge = 'subscription' | 'normal';

export type PostBadges = {
  promotionBadge: PostPromotionBadge | null;
  seriesBadge: PostSeriesBadge | null;
};

export const POST_PROMOTION_BADGE_LABELS: Record<PostPromotionBadge, string> = {
  promotion: '프로모션',
  sponsor: '스폰서',
  advertisement: '광고 포함',
};

export const POST_SERIES_BADGE_LABELS: Record<PostSeriesBadge, string> = {
  subscription: '구독 연재물',
  normal: '일반 연재물',
};

export const EMPTY_POST_BADGES: PostBadges = { promotionBadge: null, seriesBadge: null };

export function normalizePostPromotionBadge(value: unknown): PostPromotionBadge | null {
  return value === 'promotion' || value === 'sponsor' || value === 'advertisement' ? value : null;
}

export function normalizePostSeriesBadge(value: unknown): PostSeriesBadge | null {
  return value === 'subscription' || value === 'normal' ? value : null;
}
