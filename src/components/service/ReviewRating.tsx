'use client';

import StarRoundedIcon from '@mui/icons-material/StarRounded';
import { Tooltip } from '@mui/material';
import type { SxProps, Theme } from '@mui/material';

type Props = {
  rating: number | null | undefined;
  variant?: 'icon' | 'text';
  className?: string;
  iconSx?: SxProps<Theme>;
  valueComponent?: 'span' | 'time';
};

export function formatReviewRating(rating: number | null | undefined) {
  return typeof rating === 'number' && Number.isFinite(rating) && rating > 0 ? rating.toFixed(1) : '';
}

export default function ReviewRating({ rating, variant = 'icon', className, iconSx, valueComponent }: Props) {
  const ratingText = formatReviewRating(rating);

  if (!ratingText) {
    return null;
  }

  if (variant === 'text') {
    return <span className={className}>평점 {ratingText}</span>;
  }

  const ValueComponent = valueComponent;

  return (
    <Tooltip title="평점" enterTouchDelay={0}>
      <span className={className} aria-label={`평점 ${ratingText}`}>
        <StarRoundedIcon sx={iconSx} />
        {ValueComponent ? <ValueComponent>{ratingText}</ValueComponent> : ` ${ratingText}`}
      </span>
    </Tooltip>
  );
}
