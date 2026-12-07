'use client';

import { type ChangeEvent, useEffect, useRef, useState } from 'react';
import { useParams } from 'next/navigation';
import AddRoundedIcon from '@mui/icons-material/AddRounded';
import CloseRoundedIcon from '@mui/icons-material/CloseRounded';
import ErrorOutlineRoundedIcon from '@mui/icons-material/ErrorOutlineRounded';
import InfoOutlineRoundedIcon from '@mui/icons-material/InfoOutlineRounded';
import WarningAmberRoundedIcon from '@mui/icons-material/WarningAmberRounded';
import {
  Dialog,
  DialogActions,
  DialogContent,
  DialogContentText,
  DialogTitle,
  Drawer,
  FormHelperText,
  Stack,
  styled,
  TextField,
  Tooltip,
  Typography,
  useMediaQuery,
  useTheme,
} from '@mui/material';
import {
  EMOTICON_IMAGE_SIZE,
  EMOTICON_MAX_FRAMES,
  getEmoticonNameError,
  type SiteEmoticon,
} from '@/lib/service/emoticon';
import { LoadingIndicator } from '@/components/LoadingIndicator';
import OptimizedImage from '@/components/OptimizedImage';
import Container from '../menu';
import styles from '@/app/manage.module.sass';

export type EmoticonsResponse = {
  isEnabled?: boolean;
  isSingleBlog?: boolean;
  emoticons?: SiteEmoticon[];
  error?: string;
  field?: 'name' | 'file';
};

type EditorState = {
  emoticon: SiteEmoticon | null;
};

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

export default function Opt({
  initialData,
  initialError,
}: {
  initialData: EmoticonsResponse | null;
  initialError: string;
}) {
  const params = useParams();
  const siteName = String(params.siteName ?? '');
  const theme = useTheme();
  const isMobile = useMediaQuery(theme.breakpoints.down('lg'));
  const fileInputReference = useRef<HTMLInputElement | null>(null);
  const [emoticons, setEmoticons] = useState(initialData?.emoticons ?? []);
  const [error, setError] = useState(initialError);
  const [editor, setEditor] = useState<EditorState | null>(null);
  const [name, setName] = useState('');
  const [file, setFile] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState('');
  const [nameError, setNameError] = useState('');
  const [fileError, setFileError] = useState('');
  const [editorError, setEditorError] = useState('');
  const [deleteTarget, setDeleteTarget] = useState<SiteEmoticon | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const isEnabled = initialData?.isEnabled === true;
  const isEditing = Boolean(editor?.emoticon);
  const shownImageUrl = previewUrl || editor?.emoticon?.url || '';
  const canSave = !isSubmitting && Boolean(name.trim()) && !nameError && (isEditing || Boolean(file));

  useEffect(() => {
    return () => {
      if (previewUrl) URL.revokeObjectURL(previewUrl);
    };
  }, [previewUrl]);

  function openEditor(emoticon: SiteEmoticon | null) {
    setEditor({ emoticon });
    setName(emoticon?.name ?? '');
    setFile(null);
    setPreviewUrl('');
    setNameError('');
    setFileError('');
    setEditorError('');
  }

  function closeEditor() {
    if (isSubmitting) return;
    setEditor(null);
  }

  function handleNameChange(value: string) {
    setName(value);
    setNameError(value ? getEmoticonNameError(value) : '');
  }

  function handleFileChange(event: ChangeEvent<HTMLInputElement>) {
    const nextFile = event.currentTarget.files?.[0] ?? null;
    event.currentTarget.value = '';

    if (!nextFile) return;

    if (nextFile.type !== 'image/gif') {
      setFileError('GIF 이미지만 등록할 수 있습니다.');
      return;
    }

    setFileError('');
    setFile(nextFile);
    setPreviewUrl(URL.createObjectURL(nextFile));
  }

  async function save() {
    const currentNameError = getEmoticonNameError(name);

    if (currentNameError) {
      setNameError(currentNameError);
      return;
    }

    if (!canSave) return;

    try {
      setIsSubmitting(true);
      setEditorError('');
      const formData = new FormData();
      formData.set('siteName', siteName);
      formData.set('name', name.trim());
      if (file) formData.set('file', file);
      const response = await fetch(
        editor?.emoticon ? `/api/manage/emoticons/${editor.emoticon.id}` : '/api/manage/emoticons',
        { method: editor?.emoticon ? 'PATCH' : 'POST', body: formData },
      );
      const result = (await response.json()) as EmoticonsResponse;

      if (!response.ok) {
        const message = result.error ?? '이모티콘을 저장하지 못했습니다.';

        if (result.field === 'name') setNameError(message);
        else if (result.field === 'file') setFileError(message);
        else setEditorError(message);

        return;
      }

      setEmoticons(result.emoticons ?? []);
      setEditor(null);
    } catch {
      setEditorError('이모티콘을 저장하지 못했습니다.');
    } finally {
      setIsSubmitting(false);
    }
  }

  async function remove() {
    if (!deleteTarget) return;

    try {
      setIsSubmitting(true);
      const response = await fetch(
        `/api/manage/emoticons/${deleteTarget.id}?siteName=${encodeURIComponent(siteName)}`,
        { method: 'DELETE' },
      );
      const result = (await response.json()) as EmoticonsResponse;

      if (!response.ok) throw new Error(result.error ?? '이모티콘을 삭제하지 못했습니다.');

      setEmoticons(result.emoticons ?? []);
      setDeleteTarget(null);
    } catch (unknownError) {
      setDeleteTarget(null);
      setError(unknownError instanceof Error ? unknownError.message : '이모티콘을 삭제하지 못했습니다.');
    } finally {
      setIsSubmitting(false);
    }
  }

  const editorTitle = isEditing ? '이모티콘 수정' : '이모티콘 추가';
  const editorContent = (
    <Stack gap={2} sx={{ p: 0.5 }}>
      {editorError ? (
        <p className="alert error" role="alert">
          <ErrorOutlineRoundedIcon />
          <span>{editorError}</span>
        </p>
      ) : null}
      <Stack gap={1}>
        <Typography variant="subtitle2">이모티콘 이름 *</Typography>
        <TextField
          size="small"
          fullWidth
          value={name}
          error={Boolean(nameError)}
          helperText={nameError || undefined}
          onChange={(event) => handleNameChange(event.target.value)}
        />
      </Stack>
      <Stack gap={1}>
        <Typography variant="subtitle2">이모티콘 이미지 *</Typography>
        <Stack direction="row" alignItems="center" gap={2}>
          {shownImageUrl ? (
            <OptimizedImage
              className={styles['emoticon-image']}
              src={shownImageUrl}
              width={previewUrl ? null : EMOTICON_IMAGE_SIZE}
              height={previewUrl ? null : EMOTICON_IMAGE_SIZE}
              sizes={`${EMOTICON_IMAGE_SIZE}px`}
              alt={name}
            />
          ) : null}
          <VisuallyHiddenInput ref={fileInputReference} type="file" accept="image/gif" onChange={handleFileChange} />
          <button
            type="button"
            className="button medium action"
            disabled={isSubmitting}
            onClick={() => fileInputReference.current?.click()}
          >
            {shownImageUrl ? '이미지 변경' : '이미지 선택'}
          </button>
        </Stack>
        {fileError ? <FormHelperText error>{fileError}</FormHelperText> : null}
      </Stack>
    </Stack>
  );

  const editorActions = (
    <>
      <button type="button" className="button medium cancel" onClick={closeEditor} disabled={isSubmitting}>
        취소
      </button>
      <button type="button" className="button medium submit" onClick={() => void save()} disabled={!canSave}>
        {isSubmitting ? <LoadingIndicator size={20} /> : null}
        저장
      </button>
    </>
  );

  return (
    <Container pageTitle="이모티콘" pageBack={`/${siteName}/manage`}>
      <div className={`container ${styles.container}`}>
        <div className={`content ${styles.content} ${styles['content-manage']}`}>
          <section className="paper">
            <Typography variant="subtitle2">이모티콘</Typography>
            <p className="alert info">
              <InfoOutlineRoundedIcon />
              <span>
                {EMOTICON_IMAGE_SIZE}x{EMOTICON_IMAGE_SIZE} 크기의 GIF만 등록할 수 있습니다. 움직이는 GIF는{' '}
                {EMOTICON_MAX_FRAMES}프레임까지 등록할 수 있습니다.
              </span>
            </p>
            {!isEnabled ? (
              <p className="alert warning">
                <WarningAmberRoundedIcon />
                <span>
                  {initialData?.isSingleBlog
                    ? '블로그 구독이 켜져 있어야 이모티콘을 등록할 수 있습니다.'
                    : '구독 연재가 있어야 이모티콘을 등록할 수 있습니다.'}
                </span>
              </p>
            ) : null}
            {error ? (
              <p className="alert error" role="alert">
                <ErrorOutlineRoundedIcon />
                <span>{error}</span>
              </p>
            ) : null}

            {emoticons.length ? (
              <ul className={styles['emoticon-list']}>
                {emoticons.map((emoticon) => (
                  <li key={emoticon.id}>
                    <OptimizedImage
                      className={styles['emoticon-image']}
                      src={emoticon.url}
                      width={EMOTICON_IMAGE_SIZE}
                      height={EMOTICON_IMAGE_SIZE}
                      sizes={`${EMOTICON_IMAGE_SIZE}px`}
                      alt={emoticon.name}
                    />
                    <span>{emoticon.name}</span>
                    <Stack direction="row" gap={1}>
                      <button type="button" className="button small action" onClick={() => openEditor(emoticon)}>
                        수정
                      </button>
                      <button type="button" className="button small danger" onClick={() => setDeleteTarget(emoticon)}>
                        삭제
                      </button>
                    </Stack>
                  </li>
                ))}
              </ul>
            ) : null}

            {isEnabled ? (
              <Stack direction="row" justifyContent="flex-end">
                <button type="button" className="button medium action" onClick={() => openEditor(null)}>
                  이모티콘 추가
                  <AddRoundedIcon />
                </button>
              </Stack>
            ) : null}
          </section>
        </div>
      </div>

      {isMobile ? (
        <Drawer
          anchor="bottom"
          open={Boolean(editor)}
          onClose={closeEditor}
          className="VhiDrawer-bottom"
          slotProps={{ paper: { 'aria-labelledby': 'manage-emoticons-editor-drawer-title' } }}
        >
          <h2 id="manage-emoticons-editor-drawer-title">{editorTitle}</h2>
          <Tooltip title="닫기">
            <button type="button" className="close-button" onClick={closeEditor} disabled={isSubmitting}>
              <CloseRoundedIcon />
            </button>
          </Tooltip>
          <div className="VhiDrawer-bottom-content">{editorContent}</div>
          <div className="drawer-dialog-actions">{editorActions}</div>
        </Drawer>
      ) : (
        <Dialog open={Boolean(editor)} onClose={closeEditor} fullWidth maxWidth="xs" className="VhiDialog">
          <DialogTitle>{editorTitle}</DialogTitle>
          <Tooltip title="닫기">
            <button type="button" className="close-button" onClick={closeEditor} disabled={isSubmitting}>
              <CloseRoundedIcon />
            </button>
          </Tooltip>
          <DialogContent>{editorContent}</DialogContent>
          <DialogActions>{editorActions}</DialogActions>
        </Dialog>
      )}

      {isMobile ? (
        <Drawer
          anchor="bottom"
          open={Boolean(deleteTarget)}
          onClose={() => setDeleteTarget(null)}
          className="VhiDrawer-bottom VhiDrawer-bottom-service"
          slotProps={{ paper: { 'aria-labelledby': 'manage-emoticons-delete-drawer-title' } }}
        >
          <h2 id="manage-emoticons-delete-drawer-title">이모티콘 삭제</h2>
          <Tooltip title="이모티콘 삭제 닫기">
            <button type="button" className="close-button" onClick={() => setDeleteTarget(null)}>
              <CloseRoundedIcon />
            </button>
          </Tooltip>
          <div className="VhiDrawer-bottom-content">
            <p style={{ whiteSpace: 'pre-wrap' }}>
              {`:${deleteTarget?.name ?? ''}: 이모티콘을 삭제하시겠습니까?\n이미 쓴 댓글에는 :${deleteTarget?.name ?? ''}: 글자로 보입니다.`}
            </p>
          </div>
          <div className="drawer-dialog-actions">
            <button type="button" onClick={() => setDeleteTarget(null)} className="cancel-button">
              취소
            </button>
            <button type="button" onClick={() => void remove()} disabled={isSubmitting} className="danger-button">
              {isSubmitting ? <LoadingIndicator size={20} /> : null}
              삭제
            </button>
          </div>
        </Drawer>
      ) : (
        <Dialog
          open={Boolean(deleteTarget)}
          onClose={() => setDeleteTarget(null)}
          fullWidth
          maxWidth="xs"
          className="vh-dialog vh-alert-dialog"
        >
          <DialogTitle>이모티콘 삭제</DialogTitle>
          <Tooltip title="이모티콘 삭제 닫기">
            <button type="button" className="close-button" onClick={() => setDeleteTarget(null)}>
              <CloseRoundedIcon />
            </button>
          </Tooltip>
          <DialogContent>
            <DialogContentText sx={{ whiteSpace: 'pre-wrap' }}>
              {`:${deleteTarget?.name ?? ''}: 이모티콘을 삭제하시겠습니까?\n이미 쓴 댓글에는 :${deleteTarget?.name ?? ''}: 글자로 보입니다.`}
            </DialogContentText>
          </DialogContent>
          <DialogActions>
            <button type="button" onClick={() => setDeleteTarget(null)} className="cancel-button">
              취소
            </button>
            <button type="button" onClick={() => void remove()} disabled={isSubmitting} className="danger-button">
              {isSubmitting ? <LoadingIndicator size={20} /> : null}
              삭제
            </button>
          </DialogActions>
        </Dialog>
      )}
    </Container>
  );
}
