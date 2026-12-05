'use client';

import { type FormEvent, useState } from 'react';
import CloseRoundedIcon from '@mui/icons-material/CloseRounded';
import {
  Box,
  Dialog,
  DialogContent,
  DialogTitle,
  Drawer,
  Stack,
  TextField,
  Tooltip,
  Typography,
  useMediaQuery,
  useTheme,
} from '@mui/material';
import { type MapEmbedValue, type MapSearchResult, searchKakaoPlaces } from '@/lib/editor/kakaoMap';

type Props = {
  open: boolean;
  onClose: () => void;
  onSelect: (value: MapEmbedValue) => void;
};

export default function KakaoMapDialog({ open, onClose, onSelect }: Props) {
  const theme = useTheme();
  const isMobile = useMediaQuery(theme.breakpoints.down('lg'));
  const [keyword, setKeyword] = useState('');
  const [results, setResults] = useState<MapSearchResult[]>([]);
  const [isSearching, setIsSearching] = useState(false);
  const [message, setMessage] = useState('');

  function handleClose() {
    setKeyword('');
    setResults([]);
    setMessage('');
    onClose();
  }

  async function handleSearch(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    event.stopPropagation();

    const trimmedKeyword = keyword.trim();

    if (!trimmedKeyword || isSearching) {
      return;
    }

    setIsSearching(true);
    setMessage('');

    try {
      const nextResults = await searchKakaoPlaces(trimmedKeyword);

      setResults(nextResults);

      if (nextResults.length === 0) {
        setMessage('검색 결과가 없습니다.');
      }
    } catch (error) {
      setResults([]);
      setMessage(error instanceof Error ? error.message : '장소를 검색하지 못했습니다.');
    } finally {
      setIsSearching(false);
    }
  }

  function handleSelect(result: MapSearchResult) {
    onSelect({ lat: result.lat, lng: result.lng, label: result.label });
    handleClose();
  }

  const content = (
    <Stack gap={1.5} sx={{ p: 0.5 }}>
      <form onSubmit={handleSearch}>
        <Stack direction="row" gap={1} alignItems="center">
          <TextField
            size="small"
            fullWidth
            autoFocus
            value={keyword}
            onChange={(event) => setKeyword(event.target.value)}
            placeholder="장소 이름이나 주소"
          />
          <button type="submit" className="button medium submit" disabled={isSearching}>
            검색
          </button>
        </Stack>
      </form>

      {message ? <Typography variant="body2">{message}</Typography> : null}

      {results.length > 0 ? (
        <Box component="ul" sx={{ m: 0, p: 0, listStyle: 'none', maxHeight: 360, overflowY: 'auto' }}>
          {results.map((result) => (
            <li key={result.id}>
              <Box
                component="button"
                type="button"
                onClick={() => handleSelect(result)}
                sx={{
                  display: 'flex',
                  flexDirection: 'column',
                  alignItems: 'flex-start',
                  gap: 0.25,
                  width: '100%',
                  py: 1,
                  px: 0.5,
                  border: 0,
                  borderBottom: 1,
                  borderColor: 'divider',
                  backgroundColor: 'transparent',
                  color: 'inherit',
                  textAlign: 'left',
                  cursor: 'pointer',
                  '&:hover': { backgroundColor: 'action.hover' },
                }}
              >
                <Typography variant="body1" component="strong">
                  {result.label}
                </Typography>
                {result.address && result.address !== result.label ? (
                  <Typography variant="body2" sx={{ opacity: 0.7 }}>
                    {result.address}
                  </Typography>
                ) : null}
              </Box>
            </li>
          ))}
        </Box>
      ) : null}
    </Stack>
  );

  if (isMobile) {
    return (
      <Drawer
        anchor="bottom"
        open={open}
        onClose={handleClose}
        className="VhiDrawer-bottom"
        slotProps={{ paper: { 'aria-labelledby': 'components-editor-kakao-map-dialog-drawer-title' } }}
      >
        <h2 id="components-editor-kakao-map-dialog-drawer-title">지도 넣기</h2>
        <Tooltip title="닫기">
          <button type="button" className="close-button" onClick={handleClose}>
            <CloseRoundedIcon />
          </button>
        </Tooltip>
        <div className="VhiDrawer-bottom-content">{content}</div>
      </Drawer>
    );
  }

  return (
    <Dialog open={open} onClose={handleClose} fullWidth maxWidth="sm" className="VhiDialog">
      <DialogTitle>지도 넣기</DialogTitle>
      <Tooltip title="닫기">
        <button type="button" className="close-button" onClick={handleClose}>
          <CloseRoundedIcon />
        </button>
      </Tooltip>
      <DialogContent>{content}</DialogContent>
    </Dialog>
  );
}
