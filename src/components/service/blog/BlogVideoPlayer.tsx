'use client';

import { forwardRef, useEffect, useImperativeHandle, useRef, useState } from 'react';
import PlayArrowRoundedIcon from '@mui/icons-material/PlayArrowRounded';
import { Tooltip } from '@mui/material';
import { I18nProvider } from '@videojs/react/i18n';
import { Video, VideoPlayer, VideoSkin } from '@videojs/react/video';
import styles from '@/app/blogVideo.module.sass';
import '@videojs/react/video/skin.css';

type Props = {
  siteName: string;
  boardName: string;
  contentId: string;
  thumbnailImageUrl?: string;
  canPlay: boolean;
};

export type BlogVideoPlayerHandle = {
  getCurrentTime: () => number | null;
  seekTo: (seconds: number) => boolean;
};

const BlogVideoPlayer = forwardRef<BlogVideoPlayerHandle, Props>(function BlogVideoPlayer(
  { siteName, boardName, contentId, thumbnailImageUrl, canPlay },
  reference,
) {
  const videoReference = useRef<HTMLVideoElement | null>(null);
  const [videoUrl, setVideoUrl] = useState('');
  const [isCoverVisible, setIsCoverVisible] = useState(true);
  const [errorMessage, setErrorMessage] = useState('');

  useEffect(() => {
    if (!canPlay) {
      return;
    }

    let isCancelled = false;

    async function loadVideoUrl() {
      try {
        const response = await fetch(
          `/api/boards/${encodeURIComponent(boardName)}/${encodeURIComponent(contentId)}/video?siteName=${encodeURIComponent(siteName)}`,
          { credentials: 'include', cache: 'no-store' },
        );
        const result = (await response.json()) as { url?: string; error?: string };

        if (!response.ok || !result.url) {
          throw new Error(result.error ?? '영상을 불러오지 못했습니다.');
        }

        if (!isCancelled) {
          setVideoUrl(result.url);
        }
      } catch (unknownError) {
        if (!isCancelled) {
          setErrorMessage(unknownError instanceof Error ? unknownError.message : '영상을 불러오지 못했습니다.');
        }
      }
    }

    void loadVideoUrl();

    return () => {
      isCancelled = true;
    };
  }, [boardName, canPlay, contentId, siteName]);

  function getCurrentTime() {
    const currentTime = videoReference.current?.currentTime;

    return typeof currentTime === 'number' && Number.isFinite(currentTime) ? Math.floor(currentTime) : null;
  }

  function seekTo(seconds: number) {
    const video = videoReference.current;

    if (!canPlay || !video || !Number.isFinite(seconds) || seconds < 0) {
      return false;
    }

    setIsCoverVisible(false);
    video.currentTime = Math.floor(seconds);
    void video.play().catch(() => undefined);
    return true;
  }

  useImperativeHandle(reference, () => ({ getCurrentTime, seekTo }));

  function handleCoverClick() {
    if (!canPlay || !videoUrl) {
      return;
    }

    setIsCoverVisible(false);
    void videoReference.current?.play().catch(() => undefined);
  }

  return (
    <div className={styles['blog-video']} onContextMenu={(event) => event.preventDefault()}>
      {videoUrl ? (
        <I18nProvider locale="ko">
          <VideoPlayer>
            <VideoSkin className={styles.player}>
              <Video
                ref={videoReference}
                src={videoUrl}
                preload="metadata"
                playsInline
                controlsList="nodownload noremoteplayback"
                disableRemotePlayback
              />
            </VideoSkin>
          </VideoPlayer>
        </I18nProvider>
      ) : null}

      {isCoverVisible ? (
        <div
          className={`${styles.cover}${canPlay && videoUrl ? ` ${styles.playable}` : ''}`}
          onClick={handleCoverClick}
        >
          {thumbnailImageUrl ? <img src={thumbnailImageUrl} alt="" /> : null}
          {!canPlay ? null : errorMessage ? (
            <p className={styles['cover-message']}>{errorMessage}</p>
          ) : (
            <Tooltip title="영상 재생하기">
              <button type="button" disabled={!videoUrl}>
                <span>
                  <PlayArrowRoundedIcon />
                </span>
              </button>
            </Tooltip>
          )}
        </div>
      ) : null}
    </div>
  );
});

export default BlogVideoPlayer;
