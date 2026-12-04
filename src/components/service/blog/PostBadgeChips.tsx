import { Box, Chip } from '@mui/material';
import { getAiUsageChipLabel } from '@/lib/service/site/blog/aiUsage';
import {
  normalizePostPromotionBadge,
  normalizePostSeriesBadge,
  POST_PROMOTION_BADGE_LABELS,
  POST_SERIES_BADGE_LABELS,
} from '@/lib/service/site/blog/postBadges';
import AiUsageChip from '@/components/service/blog/AiUsageChip';

type Props = {
  aiUsage?: unknown;
  promotionBadge?: unknown;
  seriesBadge?: unknown;
};

export function hasPostBadgeChips({ aiUsage, promotionBadge, seriesBadge }: Props) {
  return Boolean(
    getAiUsageChipLabel(aiUsage) ||
    normalizePostPromotionBadge(promotionBadge) ||
    normalizePostSeriesBadge(seriesBadge),
  );
}

export default function PostBadgeChips({ aiUsage, promotionBadge, seriesBadge }: Props) {
  const promotion = normalizePostPromotionBadge(promotionBadge);
  const series = normalizePostSeriesBadge(seriesBadge);

  if (!hasPostBadgeChips({ aiUsage, promotionBadge, seriesBadge })) {
    return null;
  }

  return (
    <Box sx={{ display: 'inline-flex', flexWrap: 'wrap', gap: 0.5 }}>
      {series ? (
        <Chip
          size="small"
          label={POST_SERIES_BADGE_LABELS[series]}
          className="chip another default"
          sx={{ position: 'relative', top: 2 }}
        />
      ) : null}
      {promotion ? (
        <Chip
          size="small"
          label={POST_PROMOTION_BADGE_LABELS[promotion]}
          className="chip another default"
          sx={{ position: 'relative', top: 2 }}
        />
      ) : null}
      <AiUsageChip value={aiUsage} />
    </Box>
  );
}
