'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import ErrorOutlineRoundedIcon from '@mui/icons-material/ErrorOutlineRounded';
import { Stack, styled, TextField, Typography } from '@mui/material';
import { formatTimeAgo } from '@/lib/utils';
import Anchor from '@/components/Anchor';
import Avatar from '@/components/customUI/Avatar';
import FormErrorDialog from '@/components/FormErrorDialog';
import { LoadingIndicator } from '@/components/LoadingIndicator';
import OptimizedImage from '@/components/OptimizedImage';
import PostBadgeChips from '@/components/service/blog/PostBadgeChips';
import ScreenState from '@/components/service/ScreenState';
import Profile, { type ReaderProfile } from './profile';
import CreatorTimelinePosts, { type CreatorTimelinePost } from '@/app/(library)/creator/[handleName]/timelinePosts';
import { ThemeMode, useThemeMode } from '@/app/themeProvider';
import styles from '@/app/new.module.sass';

type Post = {
  id: string;
  subject: string;
  url: string;
  siteLabel: string;
  seriesLabel: string;
  publishedAt: string;
  aiUsage?: string | null;
  promotionBadge?: string | null;
  seriesBadge?: string | null;
};
type LibraryResponse = {
  user: ReaderProfile;
  total: number;
  page: number;
  isOwner: boolean;
};

type ReaderResponse = LibraryResponse & {
  posts: Post[];
  followingPosts: CreatorTimelinePost[];
  followingLibraries: Array<{
    id: string;
    activityName: string;
    handleName: string;
    profileImage: string | null;
    introduction: string | null;
  }>;
  hasFollowingLibraries: boolean;
  tab: 'all' | 'following';
};

type CreatorLibraryResponse = LibraryResponse & {
  libraryType: 'creator';
  posts: CreatorTimelinePost[];
};

export type Response = ReaderResponse | CreatorLibraryResponse;

function isCreatorLibraryResponse(data: Response): data is CreatorLibraryResponse {
  return 'libraryType' in data && data.libraryType === 'creator';
}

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

const THEME_MODE_STORAGE_KEY = 'velhub-theme-mode';

function isThemeMode(value: unknown): value is ThemeMode {
  return value === 'light' || value === 'system' || value === 'dark';
}

function getStoredThemeMode() {
  if (typeof window === 'undefined') {
    return 'system' as ThemeMode;
  }

  const storedThemeMode = window.localStorage.getItem(THEME_MODE_STORAGE_KEY);

  if (isThemeMode(storedThemeMode)) {
    return storedThemeMode;
  }

  return 'system' as ThemeMode;
}

function getResolvedThemeMode(themeMode: ThemeMode) {
  if (themeMode === 'light' || themeMode === 'dark') {
    return themeMode;
  }

  return window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
}

function applyThemeMode(themeMode: ThemeMode) {
  document.documentElement.setAttribute('data-theme', `yellow-${getResolvedThemeMode(themeMode)}`);
}

const MAX_FILE_SIZE = 1024 * 1024;
const INTRODUCTION_MIN_LENGTH = 2;
const INTRODUCTION_MAX_LENGTH = 72;

async function toCoverImage(file: File) {
  if (!['image/png', 'image/jpeg', 'image/webp'].includes(file.type))
    throw new Error('png, jpg, webp 이미지만 등록할 수 있습니다.');
  if (file.size >= MAX_FILE_SIZE) throw new Error('이미지는 1MB 미만이어야 합니다.');
  const source = await createImageBitmap(file);
  const canvas = document.createElement('canvas');
  canvas.width = 1270;
  canvas.height = 270;
  const context = canvas.getContext('2d');
  if (!context) throw new Error('이미지를 처리하지 못했습니다.');
  const ratio = Math.max(canvas.width / source.width, canvas.height / source.height);
  const width = source.width * ratio;
  const height = source.height * ratio;
  context.drawImage(source, (canvas.width - width) / 2, (canvas.height - height) / 2, width, height);
  source.close();
  const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, 'image/webp', 0.9));
  if (!blob) throw new Error('이미지를 처리하지 못했습니다.');
  return new File([blob], `${file.name.replace(/\.[^.]+$/, '')}.webp`, { type: 'image/webp' });
}

function ProfileForm({
  profile,
  onCancel,
  onSaved,
}: {
  profile: ReaderProfile;
  onCancel: () => void;
  onSaved: (profile: ReaderProfile) => void;
}) {
  const [introduction, setIntroduction] = useState(profile.introduction ?? '');
  const [coverImage, setCoverImage] = useState(profile.coverImage ?? '');
  const [coverFile, setCoverFile] = useState<File | null>(null);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState('');
  const [introductionError, setIntroductionError] = useState('');
  const fileRef = useRef<HTMLInputElement>(null);

  const selectCover = async (file: File | undefined) => {
    if (!file) return;
    try {
      const nextFile = await toCoverImage(file);
      setCoverFile(nextFile);
      setCoverImage(URL.createObjectURL(nextFile));
      setMessage('');
    } catch (error) {
      setMessage(error instanceof Error ? error.message : '이미지를 처리하지 못했습니다.');
    }
  };

  const save = async () => {
    const normalizedIntroduction = introduction.trim();
    if (
      normalizedIntroduction &&
      (normalizedIntroduction.length < INTRODUCTION_MIN_LENGTH ||
        normalizedIntroduction.length > INTRODUCTION_MAX_LENGTH)
    ) {
      setIntroductionError('소개글은 2자 이상 72자 이하로 입력해 주세요.');
      setMessage('소개글을 확인해 주세요.');
      return;
    }
    setSaving(true);
    setMessage('');
    try {
      let nextCoverImage = coverImage;
      if (coverFile) {
        const formData = new FormData();
        formData.append('file', coverFile);
        const uploadResponse = await fetch('/api/user/profile/cover', {
          method: 'POST',
          body: formData,
        });
        const uploadPayload = await uploadResponse.json();
        if (!uploadResponse.ok) {
          throw new Error(uploadPayload.message ?? '커버 이미지를 업로드하지 못했습니다.');
        }
        nextCoverImage = uploadPayload.url;
      }
      const response = await fetch('/api/user/profile', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          handleName: profile.handleName,
          introduction,
          coverImage: nextCoverImage,
        }),
      });
      const payload = await response.json();
      if (!response.ok) throw new Error(payload.message ?? '독자 프로필을 저장하지 못했습니다.');
      onSaved(payload.user);
    } catch (error) {
      setMessage(error instanceof Error ? error.message : '독자 프로필을 저장하지 못했습니다.');
      setSaving(false);
    }
  };

  return (
    <div className="paper" style={{ marginTop: 23 }}>
      <h1>바이오 수정</h1>
      <VisuallyHiddenInput
        ref={fileRef}
        type="file"
        accept="image/png,image/jpeg,image/webp"
        onChange={(event) => selectCover(event.target.files?.[0])}
      />
      <Stack gap={1}>
        <Typography variant="subtitle2">커버 이미지</Typography>
        {coverImage ? (
          <OptimizedImage
            src={coverImage}
            width={1270}
            height={270}
            sizes="(max-width: 575px) 100vw, 575px"
            style={{ width: '100%', height: 'auto', aspectRatio: '1270 / 270', objectFit: 'cover' }}
          />
        ) : null}
        <Stack direction="row" gap={1}>
          <button type="button" className="button small action" onClick={() => fileRef.current?.click()}>
            이미지 선택
          </button>
          {coverImage ? (
            <button
              type="button"
              className="button small danger"
              onClick={() => {
                setCoverImage('');
                setCoverFile(null);
              }}
            >
              이미지 삭제
            </button>
          ) : null}
        </Stack>
        <Typography variant="body2">가로 1270, 세로 270의 png, jpg, webp 이미지를 등록할 수 있습니다.</Typography>
      </Stack>
      <Stack gap={1}>
        <Typography variant="subtitle2">소개</Typography>
        <TextField
          size="small"
          multiline
          minRows={4}
          value={introduction}
          onChange={(event) => {
            setIntroduction(event.target.value);
            setIntroductionError('');
          }}
          error={Boolean(introductionError)}
          helperText={introductionError || '2자 이상 72자 이하로 입력해 주세요.'}
          slotProps={{ htmlInput: { 'aria-label': '소개', maxLength: INTRODUCTION_MAX_LENGTH } }}
        />
      </Stack>
      {message ? (
        <p className="alert error" role="alert">
          <ErrorOutlineRoundedIcon />
          <span>{message}</span>
        </p>
      ) : null}
      <FormErrorDialog
        open={Boolean(message)}
        title={message === '소개글을 확인해 주세요.' ? '입력 내용 확인' : null}
        messages={[message]}
        onClose={() => setMessage('')}
      />
      <Stack direction="row" justifyContent="flex-end" gap={1}>
        <button type="button" className="button medium close" disabled={saving} onClick={onCancel}>
          취소
        </button>
        <button type="button" className="button medium submit" disabled={saving} onClick={save}>
          {saving ? <LoadingIndicator size={20} /> : null}
          {saving ? '저장 중' : '저장'}
        </button>
      </Stack>
    </div>
  );
}

function openPost(url: string) {
  window.open(
    url,
    'user-post',
    [
      'popup=yes',
      'width=960',
      'height=760',
      'left=80',
      'top=80',
      'resizable=yes',
      'scrollbars=yes',
      'toolbar=no',
      'menubar=no',
      'location=no',
      'status=no',
    ].join(','),
  );
}

export default function Opt({
  handleName,
  initialData,
  initialError,
}: {
  handleName: string;
  initialData: Response | null;
  initialError: string;
}) {
  const [data, setData] = useState<Response | null>(initialData);
  const [page, setPage] = useState(1);
  const [editing, setEditing] = useState(false);
  const [message, setMessage] = useState(initialError);
  const { themeMode, setThemeMode } = useThemeMode();

  const load = useCallback(
    async (nextPage: number, nextTab: 'all' | 'following') => {
      try {
        setMessage('');
        const response = await fetch(`/api/user/${handleName}?page=${nextPage}&tab=${nextTab}`);
        const payload = await response.json();
        if (!response.ok) throw new Error(payload.message ?? '유저 정보를 불러오지 못했습니다.');
        setData(payload);
      } catch (error) {
        setMessage(error instanceof Error ? error.message : '유저 정보를 불러오지 못했습니다.');
      }
    },
    [handleName],
  );

  function changePage(nextPage: number) {
    setPage(nextPage);
    const nextTab = data && !isCreatorLibraryResponse(data) ? data.tab : 'all';
    void load(nextPage, nextTab);
  }

  useEffect(() => {
    setThemeMode(getStoredThemeMode());
  }, [setThemeMode]);

  useEffect(() => {
    applyThemeMode(themeMode);

    const mediaQueryList = window.matchMedia('(prefers-color-scheme: dark)');

    function handleSystemThemeModeChange() {
      if (themeMode === 'system') {
        applyThemeMode('system');
      }
    }

    mediaQueryList.addEventListener('change', handleSystemThemeModeChange);

    return () => {
      mediaQueryList.removeEventListener('change', handleSystemThemeModeChange);
    };
  }, [themeMode]);

  if (message)
    return (
      <main className={styles['my-library']}>
        <div className={styles.container}>
          <div className={`content ${styles.content}`}>
            <ScreenState
              kind="error"
              action={
                <Anchor href="/" className="button medium action">
                  라운지로 이동
                </Anchor>
              }
            >
              {message}
            </ScreenState>
          </div>
        </div>
      </main>
    );
  if (!data) return null;

  const totalPages = Math.ceil(data.total / 100);
  const user = data.user;
  return (
    <Profile
      user={user}
      currentMenu={!isCreatorLibraryResponse(data) ? data.tab : 'all'}
      isOwner={data.isOwner}
      hasFollowingLibraries={!isCreatorLibraryResponse(data) && data.hasFollowingLibraries}
      isEditing={editing}
      editingContent={
        <ProfileForm
          profile={user}
          onCancel={() => setEditing(false)}
          onSaved={(next) => {
            setData((current) => (current ? { ...current, user: { ...current.user, ...next } } : current));
            setEditing(false);
          }}
        />
      }
      onEdit={() => setEditing(true)}
    >
      <Stack gap={2}>
        {isCreatorLibraryResponse(data) ? (
          <CreatorTimelinePosts posts={data.posts} emptyMessage="표시할 글이 없습니다." />
        ) : data.tab === 'following' ? (
          data.isOwner ? (
            <CreatorTimelinePosts
              posts={data.followingPosts}
              emptyMessage="팔로우한 작가의 글이 없습니다."
              returnToUserHandle={user.handleName}
            />
          ) : data.followingLibraries.length ? (
            <ul className={`paper ${styles['creator-followed-libraries']}`}>
              {data.followingLibraries.map((library) => (
                <li key={library.id}>
                  <Anchor href={`/creator/${library.handleName}?fromUser=${encodeURIComponent(user.handleName)}`}>
                    <Avatar
                      src={library.activityName ? library.profileImage || '/broken-image.jpg' : undefined}
                      alt={library.activityName || ''}
                    />
                    <div className={styles.user}>
                      <strong>{library.activityName} 작가</strong> <em>@{library.handleName}</em>
                    </div>
                  </Anchor>
                </li>
              ))}
            </ul>
          ) : (
            <ScreenState>팔로잉한 서재가 없습니다.</ScreenState>
          )
        ) : data.posts.length ? (
          <ul className={`paper ${styles['user-posts']}`}>
            {data.posts.map((post) => (
              <li key={post.id}>
                <button type="button" onClick={() => openPost(post.url)}>
                  <PostBadgeChips
                    aiUsage={post.aiUsage}
                    promotionBadge={post.promotionBadge}
                    seriesBadge={post.seriesBadge}
                  />
                  <strong>{post.subject}</strong>
                  <span className={styles['post-label']}>
                    <span>{post.seriesLabel}</span> / <span>{post.siteLabel}</span>
                  </span>
                  <time>{formatTimeAgo(post.publishedAt)}</time>
                </button>
              </li>
            ))}
          </ul>
        ) : (
          <ScreenState>작성한 글이 없습니다.</ScreenState>
        )}
        {totalPages > 1 ? (
          <Stack direction="row" justifyContent="center" gap={1}>
            <button
              type="button"
              className="button small action"
              disabled={page <= 1}
              onClick={() => changePage(page - 1)}
            >
              이전
            </button>
            <Typography variant="body2">
              {page} / {totalPages}
            </Typography>
            <button
              type="button"
              className="button small action"
              disabled={page >= totalPages}
              onClick={() => changePage(page + 1)}
            >
              다음
            </button>
          </Stack>
        ) : null}
      </Stack>
    </Profile>
  );
}
