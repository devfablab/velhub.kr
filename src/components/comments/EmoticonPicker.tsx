'use client';

import { useState } from 'react';
import CloseRoundedIcon from '@mui/icons-material/CloseRounded';
import InfoOutlineRoundedIcon from '@mui/icons-material/InfoOutlineRounded';
import { Popover, Tooltip, Typography } from '@mui/material';
import type { SiteEmoticon } from '@/lib/service/emoticon';
import OptimizedImage from '@/components/OptimizedImage';
import styles from '@/app/comments.module.sass';

type Props = {
  emoticons: SiteEmoticon[];
  canUse: boolean;
  disabled?: boolean;
  triggerClassName?: string;
  onSelect: (emoticon: SiteEmoticon) => void;
};

export default function EmoticonPicker({ emoticons, canUse, disabled = false, triggerClassName, onSelect }: Props) {
  const [anchorElement, setAnchorElement] = useState<HTMLButtonElement | null>(null);

  function handleSelect(emoticon: SiteEmoticon) {
    onSelect(emoticon);
    setAnchorElement(null);
  }

  return (
    <>
      <button
        type="button"
        disabled={disabled}
        className={triggerClassName ?? styles['submit-button']}
        onClick={(event) => setAnchorElement(event.currentTarget)}
      >
        이모티콘
      </button>
      <Popover
        open={Boolean(anchorElement)}
        anchorEl={anchorElement}
        onClose={() => setAnchorElement(null)}
        anchorOrigin={{ vertical: 'top', horizontal: 'right' }}
        transformOrigin={{ vertical: 'bottom', horizontal: 'right' }}
        slotProps={{ paper: { className: styles['emoticon-popover'] } }}
      >
        <div className={styles['emoticon-popover-header']}>
          <Typography variant="subtitle2">이모티콘</Typography>
          <Tooltip title="닫기">
            <button type="button" className={styles['emoticon-popover-close']} onClick={() => setAnchorElement(null)}>
              <CloseRoundedIcon />
            </button>
          </Tooltip>
        </div>
        {canUse ? (
          <ul className={styles['emoticon-popover-list']}>
            {emoticons.map((emoticon) => (
              <li key={emoticon.id}>
                <Tooltip title={emoticon.name}>
                  <button type="button" onClick={() => handleSelect(emoticon)}>
                    <OptimizedImage src={emoticon.url} width={72} height={72} sizes="24px" alt={emoticon.name} />
                  </button>
                </Tooltip>
              </li>
            ))}
          </ul>
        ) : (
          <p className="alert info">
            <InfoOutlineRoundedIcon />
            <span>이모티콘은 구독자만 사용 가능합니다.</span>
          </p>
        )}
      </Popover>
    </>
  );
}
