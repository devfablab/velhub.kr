'use client';

import { type ChangeEvent, useEffect, useMemo, useRef, useState } from 'react';
import ErrorOutlineRoundedIcon from '@mui/icons-material/ErrorOutlineRounded';
import { Box, Button, Stack, styled, Typography } from '@mui/material';
import AwsS3 from '@uppy/aws-s3';
import Uppy, { type UppyFile } from '@uppy/core';
import { checkBlogVideoCodec } from '@/lib/service/site/blog/blogVideoCodec.client';
import {
  BLOG_VIDEO_EXTENSIONS,
  BLOG_VIDEO_THUMBNAIL_FOLDER,
  type BlogVideoValue,
  getBlogVideoExtension,
  MAX_BLOG_VIDEO_FILE_SIZE,
} from '@/lib/service/site/blog/blogVideos';
import { LoadingIndicator } from '@/components/LoadingIndicator';
import styles from '@/app/board.module.sass';

export type BlogVideoFormValue = BlogVideoValue & {
  thumbnailImageUrl: string;
};

type Props = {
  siteName: string;
  disabled?: boolean;
  value: BlogVideoFormValue | null;
  onChange: (value: BlogVideoFormValue | null) => void;
  onUploadStateChange: (hasIncompleteUpload: boolean) => void;
  savedVideoSource?: { boardName: string; contentId: string } | null;
  onTimestampAdd?: (timestamp: string) => void;
};

type UploadResponseBody = {
  key?: string;
};

type BlogVideoUppyFile = UppyFile<Record<string, never>, UploadResponseBody>;

const MAX_THUMBNAIL_FILE_SIZE = 1024 * 1024;
const ACCEPTED_THUMBNAIL_TYPES = ['image/png', 'image/jpeg', 'image/webp'];
const ACCEPT_VIDEO_EXTENSIONS = BLOG_VIDEO_EXTENSIONS.map((extension) => `.${extension}`);

const VisuallyHiddenInput = styled('input')({
  clip: 'rect(0 0 0 0)',
  clipPath: 'inset(50%)',
  height: 1,
  overflow: 'hidden',
  position: 'absolute',
  bottom: 0,
  left: 0,
  whiteSpace: 'nowrap',
  width: 1,
});

function formatFileSize(value: number) {
  if (value >= 1024 * 1024 * 1024) {
    return `${(value / (1024 * 1024 * 1024)).toFixed(2)}GB`;
  }

  if (value < 1024 * 1024) {
    return `${Math.max(1, Math.round(value / 1024))}KB`;
  }

  return `${(value / (1024 * 1024)).toFixed(value >= 10 * 1024 * 1024 ? 0 : 1)}MB`;
}

function formatTimestamp(seconds: number) {
  const hours = Math.floor(seconds / 3600);
  const minutes = Math.floor((seconds % 3600) / 60);
  const remainingSeconds = seconds % 60;
  const formattedMinutes = String(minutes).padStart(2, '0');
  const formattedSeconds = String(remainingSeconds).padStart(2, '0');

  return hours > 0 ? `${hours}:${formattedMinutes}:${formattedSeconds}` : `${formattedMinutes}:${formattedSeconds}`;
}

function getUploadStoragePath(file: BlogVideoUppyFile) {
  const key = file.response?.body?.key;

  return typeof key === 'string' ? key : '';
}

export default function BlogVideoUploader({
  siteName,
  disabled = false,
  value,
  onChange,
  onUploadStateChange,
  savedVideoSource = null,
  onTimestampAdd,
}: Props) {
  const previewVideoReference = useRef<HTMLVideoElement | null>(null);
  const [savedPreview, setSavedPreview] = useState({ source: '', url: '' });
  const [initialStoragePath] = useState(value?.storagePath ?? '');
  const [uppyFile, setUppyFile] = useState<BlogVideoUppyFile | null>(null);
  const [isActivelyUploading, setIsActivelyUploading] = useState(false);
  const [isCheckingCodec, setIsCheckingCodec] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);
  const [isUploadingThumbnail, setIsUploadingThumbnail] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');
  const [savedThumbnailImage] = useState(value?.thumbnailImage ?? null);
  const savedStoragePathReference = useRef(value?.storagePath ?? '');
  const valueReference = useRef(value);
  const onChangeReference = useRef(onChange);
  const onUploadStateChangeReference = useRef(onUploadStateChange);
  const uppyReference = useRef<Uppy<Record<string, never>, UploadResponseBody> | null>(null);
  const thumbnailInputReference = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    valueReference.current = value;
  }, [value]);

  useEffect(() => {
    onChangeReference.current = onChange;
  }, [onChange]);

  useEffect(() => {
    onUploadStateChangeReference.current = onUploadStateChange;
  }, [onUploadStateChange]);

  useEffect(() => {
    const syncFile = () => {
      const file = uppyReference.current?.getFiles()[0] ?? null;

      setUppyFile(file ? { ...file } : null);
      onUploadStateChangeReference.current(Boolean(file && !file.progress.uploadComplete));

      if (!file) {
        return;
      }

      const storagePath = getUploadStoragePath(file);

      if (file.progress.uploadComplete && storagePath && valueReference.current?.storagePath !== storagePath) {
        onChangeReference.current({
          fileName: file.name,
          fileSize: file.size ?? 0,
          storagePath,
          thumbnailImage: valueReference.current?.thumbnailImage ?? null,
          thumbnailImageUrl: valueReference.current?.thumbnailImageUrl ?? '',
        });
      }
    };

    const uppy = new Uppy<Record<string, never>, UploadResponseBody>({
      autoProceed: true,
      restrictions: {
        allowedFileTypes: ACCEPT_VIDEO_EXTENSIONS,
        maxFileSize: MAX_BLOG_VIDEO_FILE_SIZE,
        maxNumberOfFiles: 1,
      },
    }).use(AwsS3, {
      generateObjectKey: (file) => file.name,
      limit: 1,
      shouldUseMultipart: true,
      signRequest: async (request) => {
        const response = await fetch('/api/manage/contents/blog-videos/sign', {
          body: JSON.stringify({ request, siteName }),
          credentials: 'include',
          headers: { 'Content-Type': 'application/json' },
          method: 'POST',
        });
        const result = (await response.json()) as {
          error?: string;
          headers?: Record<string, string>;
          key?: string;
          url?: string;
        };

        if (!response.ok || !result.url) {
          throw new Error(result.error ?? '영상 업로드를 준비하지 못했습니다.');
        }

        return {
          ...(result.headers ? { headers: result.headers } : {}),
          ...(result.key ? { key: result.key } : {}),
          url: result.url,
        };
      },
    });

    uppyReference.current = uppy;
    uppy.on('file-added', syncFile);
    uppy.on('file-removed', () => {
      setIsActivelyUploading(false);
      syncFile();
    });
    uppy.on('upload-start', syncFile);
    uppy.on('upload-progress', () => {
      setIsActivelyUploading(true);
      syncFile();
    });
    uppy.on('upload-pause', () => {
      setIsActivelyUploading(false);
      syncFile();
    });
    uppy.on('upload-retry', syncFile);
    uppy.on('upload-error', (_file, error) => {
      setIsActivelyUploading(false);
      setErrorMessage(error.message || '영상 업로드에 실패했습니다.');
      syncFile();
    });
    uppy.on('upload-success', () => {
      setIsActivelyUploading(false);
      syncFile();
    });

    return () => {
      uppy.destroy();
      uppyReference.current = null;
    };
  }, [siteName]);

  async function handleVideoChange(event: ChangeEvent<HTMLInputElement>) {
    const file = event.currentTarget.files?.[0] ?? null;
    event.currentTarget.value = '';

    if (!file || !uppyReference.current) {
      return;
    }

    if (!getBlogVideoExtension(file.name)) {
      setErrorMessage('mp4, webm, mov, m4v 영상만 올릴 수 있습니다.');
      return;
    }

    if (file.size > MAX_BLOG_VIDEO_FILE_SIZE) {
      setErrorMessage('영상은 2GB 이하만 올릴 수 있습니다.');
      return;
    }

    setErrorMessage('');
    setIsCheckingCodec(true);

    try {
      if (!(await checkBlogVideoCodec(file))) {
        setErrorMessage('H.264, VP8, VP9 코덱으로 만든 영상만 올릴 수 있습니다.');
        return;
      }

      uppyReference.current.addFile({
        data: file,
        name: file.name,
        source: 'blog-video',
        type: file.type,
      });
    } catch (unknownError) {
      setErrorMessage(unknownError instanceof Error ? unknownError.message : '영상을 추가하지 못했습니다.');
    } finally {
      setIsCheckingCodec(false);
    }
  }

  async function deleteUnsavedVideo(storagePath: string) {
    if (!storagePath || storagePath === savedStoragePathReference.current) {
      return true;
    }

    const response = await fetch('/api/manage/contents/blog-videos/delete', {
      body: JSON.stringify({ path: storagePath, siteName }),
      credentials: 'include',
      headers: { 'Content-Type': 'application/json' },
      method: 'POST',
    });

    if (!response.ok) {
      const result = (await response.json()) as { error?: string };
      setErrorMessage(result.error ?? '영상을 삭제하지 못했습니다.');
      return false;
    }

    return true;
  }

  async function deleteUnsavedThumbnail(thumbnailImage: string | null) {
    if (!thumbnailImage || thumbnailImage === savedThumbnailImage) {
      return;
    }

    await fetch('/api/attachment/delete/post', {
      body: JSON.stringify({ path: thumbnailImage, siteName }),
      credentials: 'include',
      headers: { 'Content-Type': 'application/json' },
      method: 'POST',
    });
  }

  async function handleRemoveVideo() {
    setIsDeleting(true);
    setErrorMessage('');

    try {
      const file = uppyReference.current?.getFiles()[0] ?? null;
      const storagePath = file ? getUploadStoragePath(file) : (value?.storagePath ?? '');

      if (!(await deleteUnsavedVideo(storagePath))) {
        return;
      }

      await deleteUnsavedThumbnail(value?.thumbnailImage ?? null);

      if (file) {
        uppyReference.current?.removeFile(file.id);
      }

      onChange(null);
    } finally {
      setIsDeleting(false);
    }
  }

  async function handleThumbnailChange(event: ChangeEvent<HTMLInputElement>) {
    const file = event.currentTarget.files?.[0] ?? null;
    event.currentTarget.value = '';

    if (!file || !value) {
      return;
    }

    if (!ACCEPTED_THUMBNAIL_TYPES.includes(file.type)) {
      setErrorMessage('png, jpg, webp 이미지만 올릴 수 있습니다.');
      return;
    }

    if (file.size > MAX_THUMBNAIL_FILE_SIZE) {
      setErrorMessage('썸네일은 1MB 이하만 올릴 수 있습니다.');
      return;
    }

    setErrorMessage('');
    setIsUploadingThumbnail(true);

    try {
      const formData = new FormData();
      formData.append('file', file);
      formData.append('folder', BLOG_VIDEO_THUMBNAIL_FOLDER);
      formData.append('siteName', siteName);

      const response = await fetch('/api/attachment/add/post', {
        body: formData,
        credentials: 'include',
        method: 'POST',
      });
      const result = (await response.json()) as { path?: string; url?: string; error?: string };

      if (!response.ok || !result.path) {
        throw new Error(result.error ?? '썸네일을 올리지 못했습니다.');
      }

      await deleteUnsavedThumbnail(value.thumbnailImage);
      onChange({ ...value, thumbnailImage: result.path, thumbnailImageUrl: result.url ?? '' });
    } catch (unknownError) {
      setErrorMessage(unknownError instanceof Error ? unknownError.message : '썸네일을 올리지 못했습니다.');
    } finally {
      setIsUploadingThumbnail(false);
    }
  }

  const uploaded = typeof uppyFile?.progress.bytesUploaded === 'number' ? uppyFile.progress.bytesUploaded : 0;
  const total =
    typeof uppyFile?.progress.bytesTotal === 'number' ? uppyFile.progress.bytesTotal : (uppyFile?.size ?? 0);
  const progress = total > 0 ? Math.min(100, Math.round((uploaded / total) * 100)) : 0;
  const isUploadComplete = uppyFile ? uppyFile.progress.uploadComplete === true : Boolean(value);
  const hasUploadError = Boolean(uppyFile?.error);
  const isPaused = Boolean(uppyFile?.isPaused);
  const uploadStatus = isUploadComplete
    ? '업로드 완료'
    : hasUploadError
      ? '업로드 실패'
      : isPaused
        ? '일시 중지'
        : isActivelyUploading
          ? '업로드 중'
          : '대기 중';
  const fileName = uppyFile?.name ?? value?.fileName ?? '';
  const fileSize = uppyFile?.size ?? value?.fileSize ?? 0;
  const hasVideo = Boolean(uppyFile || value);

  const previewBlob = uppyFile?.data instanceof Blob ? uppyFile.data : null;

  const localPreviewUrl = useMemo(() => (previewBlob ? URL.createObjectURL(previewBlob) : ''), [previewBlob]);

  useEffect(() => {
    return () => {
      if (localPreviewUrl) {
        URL.revokeObjectURL(localPreviewUrl);
      }
    };
  }, [localPreviewUrl]);

  const savedBoardName = savedVideoSource?.boardName ?? '';
  const savedContentId = savedVideoSource?.contentId ?? '';
  const isSavedVideo = Boolean(!uppyFile && value?.storagePath && value.storagePath === initialStoragePath);
  const savedPreviewSource =
    isSavedVideo && savedBoardName && savedContentId ? `${savedBoardName}/${savedContentId}` : '';

  useEffect(() => {
    if (!savedPreviewSource) {
      return;
    }

    let isCancelled = false;

    async function loadSavedPreviewUrl() {
      try {
        const response = await fetch(
          `/api/boards/${encodeURIComponent(savedBoardName)}/${encodeURIComponent(savedContentId)}/video?siteName=${encodeURIComponent(siteName)}`,
          { credentials: 'include', cache: 'no-store' },
        );
        const result = (await response.json()) as { url?: string };

        if (!isCancelled && response.ok && result.url) {
          setSavedPreview({ source: savedPreviewSource, url: result.url });
        }
      } catch {
        return;
      }
    }

    void loadSavedPreviewUrl();

    return () => {
      isCancelled = true;
    };
  }, [savedPreviewSource, savedBoardName, savedContentId, siteName]);

  const previewUrl =
    localPreviewUrl || (savedPreviewSource && savedPreview.source === savedPreviewSource ? savedPreview.url : '');

  function handleTimestampAdd() {
    const currentTime = previewVideoReference.current?.currentTime;

    if (typeof currentTime !== 'number' || !Number.isFinite(currentTime)) {
      return;
    }

    onTimestampAdd?.(formatTimestamp(Math.floor(currentTime)));
  }

  return (
    <section className={styles['attachment-uploader']}>
      <Typography variant="subtitle2">영상 업로드</Typography>
      <div className={styles['attachment-uploader-header']}>
        <div className={styles['attachment-uploader-headline']}>
          <p>
            영상은 한 개만 올릴 수 있습니다.
            <br />
            mp4, webm, mov, m4v 파일 중 H.264, VP8, VP9 코덱으로 만든 2GB 이하 영상만 올릴 수 있습니다.
            <br />
            2GB는 720p 약 70~110분, 1080p 약 15~55분, 4K 약 5~10분 분량입니다.
          </p>
          {errorMessage ? (
            <p className="alert error" role="alert">
              <ErrorOutlineRoundedIcon />
              <span>{errorMessage}</span>
            </p>
          ) : null}
        </div>
        <div className={styles['attachment-uploader-picker']}>
          <Button component="label" className="button small action" disabled={disabled || hasVideo || isCheckingCodec}>
            {isCheckingCodec ? <LoadingIndicator size={20} /> : null}
            {isCheckingCodec ? '영상 확인 중' : '영상 추가'}
            <VisuallyHiddenInput
              accept={ACCEPT_VIDEO_EXTENSIONS.join(',')}
              disabled={disabled || hasVideo || isCheckingCodec}
              onChange={(event) => void handleVideoChange(event)}
              type="file"
            />
          </Button>
        </div>
      </div>

      {hasVideo ? (
        <ul className={`${styles['attachment-uploader-list']} paper`}>
          <li className={`${styles['attachment-uploader-item']} ${isDeleting ? styles['attachment-deleting'] : ''}`}>
            <div className={styles['attachment-uploader-status']}>
              <strong>{fileName}</strong>
              {uppyFile ? (
                <>
                  <span className={hasUploadError ? styles['upload-error'] : undefined}>
                    {hasUploadError ? uppyFile.error : uploadStatus} · {formatFileSize(uploaded)} /{' '}
                    {formatFileSize(total)} ({progress}%)
                  </span>
                  <progress
                    max="100"
                    value={progress}
                    className={hasUploadError ? styles['upload-error'] : undefined}
                  />
                </>
              ) : (
                <span>{`${formatFileSize(fileSize)} · 업로드 완료`}</span>
              )}
            </div>
            <div className={styles['attachment-uploader-actions']}>
              {uppyFile && !isUploadComplete && !hasUploadError ? (
                <button
                  type="button"
                  className="button small action"
                  disabled={disabled}
                  onClick={() => uppyReference.current?.pauseResume(uppyFile.id)}
                >
                  {isPaused ? '재개' : '일시 중지'}
                </button>
              ) : null}
              {uppyFile && hasUploadError ? (
                <button
                  type="button"
                  className="button small action"
                  disabled={disabled}
                  onClick={() => uppyReference.current?.retryUpload(uppyFile.id)}
                >
                  {uploaded > 0 ? '재개' : '다시 시도'}
                </button>
              ) : null}
              <button
                type="button"
                className="button small danger"
                disabled={disabled || isDeleting}
                onClick={() => void handleRemoveVideo()}
              >
                {isDeleting ? <LoadingIndicator size={20} /> : null}
                {isDeleting ? '삭제중' : '삭제'}
              </button>
            </div>
          </li>
        </ul>
      ) : null}

      {previewUrl ? (
        <Stack direction="column" gap={1}>
          <Box
            component="video"
            ref={previewVideoReference}
            src={previewUrl}
            controls
            preload="metadata"
            playsInline
            controlsList="nodownload noremoteplayback"
            sx={{ width: '100%', display: 'block', aspectRatio: '16 / 9', backgroundColor: '#000' }}
          />
          {onTimestampAdd ? (
            <Stack direction="row" gap={1}>
              <button type="button" className="button small action" disabled={disabled} onClick={handleTimestampAdd}>
                타임스탬프 추가
              </button>
            </Stack>
          ) : null}
        </Stack>
      ) : null}

      {value ? (
        <Stack direction="column" gap={1.5}>
          <Stack gap={0.5}>
            <Typography variant="subtitle2">영상 썸네일 *</Typography>
            <Typography variant="body2">1280 x 720 크기로 맞춰집니다. 1MB 이하 png, jpg, webp 이미지.</Typography>
          </Stack>
          <VisuallyHiddenInput
            ref={thumbnailInputReference}
            type="file"
            accept="image/png,image/jpeg,image/webp"
            onChange={(event) => void handleThumbnailChange(event)}
          />
          {value.thumbnailImageUrl ? (
            <Box
              component="img"
              src={value.thumbnailImageUrl}
              alt="영상 썸네일"
              sx={{ maxWidth: '100%', display: 'block', aspectRatio: '16 / 9', objectFit: 'cover' }}
            />
          ) : null}
          <Stack direction="row" gap={1}>
            <button
              type="button"
              className="button small action"
              disabled={disabled || isUploadingThumbnail}
              onClick={() => thumbnailInputReference.current?.click()}
            >
              {isUploadingThumbnail ? <LoadingIndicator size={20} /> : null}
              {value.thumbnailImageUrl ? '이미지 교체' : '이미지 추가'}
            </button>
          </Stack>
        </Stack>
      ) : null}
    </section>
  );
}
