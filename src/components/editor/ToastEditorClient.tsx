'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import CloseRoundedIcon from '@mui/icons-material/CloseRounded';
import {
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  Drawer,
  useMediaQuery,
  useTheme,
  Tooltip,
} from '@mui/material';
import codeSyntaxHighlight from '@toast-ui/editor-plugin-code-syntax-highlight/dist/toastui-editor-plugin-code-syntax-highlight-all.js';
import '@toast-ui/editor/dist/i18n/ko-kr';
import { Editor } from '@toast-ui/react-editor';
import { fontFamilyPlugin } from '@/lib/editor/createFontFamilyToolbarItem';
import { fontSizePlugin } from '@/lib/editor/createFontSizeToolbarItem';
import { createKakaoMapPlugin } from '@/lib/editor/createKakaoMapToolbarItem';
import { markdownAlignPlugin } from '@/lib/editor/createMarkdownAlignToolbarItem';
import { textAlignPlugin } from '@/lib/editor/createTextAlignToolbarItem';
import { textColorPlugin } from '@/lib/editor/createTextColorToolbarItem';
import { createFootnoteList, markFootnotes, numberFootnotes } from '@/lib/editor/footnote';
import { createMapLine, type MapEmbedValue } from '@/lib/editor/kakaoMap';
import KakaoMapDialog from '@/components/editor/KakaoMapDialog';
import '@toast-ui/editor-plugin-code-syntax-highlight/dist/toastui-editor-plugin-code-syntax-highlight.css';
import '@toast-ui/editor/dist/theme/toastui-editor-dark.css';
import '@toast-ui/editor/dist/toastui-editor.css';
import 'prismjs/themes/prism-okaidia.css';

const MAX_EDITOR_IMAGE_FILE_SIZE = 1024 * 1024;
const ACCEPTED_IMAGE_TYPES = ['image/png', 'image/jpeg', 'image/webp'];
const PREVIEW_BLOB_SOURCE_ATTRIBUTE = 'data-preview-blob-src';

const previewHTMLRenderer = {
  image(node: unknown, context: { origin?: () => unknown }) {
    const token = context.origin?.() as { type?: string; attributes?: Record<string, unknown> } | null;
    const source = token?.type === 'openTag' ? token.attributes?.src : null;

    if (token?.attributes && typeof source === 'string' && source.startsWith('blob:')) {
      token.attributes[PREVIEW_BLOB_SOURCE_ATTRIBUTE] = source;
    }

    return token;
  },
};

function removePreviewBlobSourceAttributes(html: string) {
  return html.replace(new RegExp(`\\s${PREVIEW_BLOB_SOURCE_ATTRIBUTE}="[^"]*"`, 'g'), '');
}

function restorePreviewBlobImages(previewContent: HTMLElement) {
  previewContent.querySelectorAll<HTMLImageElement>(`img[${PREVIEW_BLOB_SOURCE_ATTRIBUTE}]`).forEach((image) => {
    const source = image.getAttribute(PREVIEW_BLOB_SOURCE_ATTRIBUTE);

    if (source?.startsWith('blob:') && image.getAttribute('src') !== source) {
      image.setAttribute('src', source);
    }
  });
}

type Props = {
  initialValue: string | null;
  initialMarkdown: string | null;
  initialEditType?: 'markdown' | 'wysiwyg';
  themeMode?: 'light' | 'dark';
  hideModeSwitch?: boolean;
  markdownStatus?: string | null;
  onHtmlChange: (value: string) => void;
  onMarkdownChange: (value: string) => void;
  onUploadImage?: (file: Blob | File) => Promise<string>;
  onReady?: () => void;
  replacementMarkdown?: { value: string; version: number } | null;
  insertText?: { value: string; version: number } | null;
  fontFamilyEnabled?: boolean;
  footnoteEnabled?: boolean;
  mapEnabled?: boolean;
};

export default function ToastEditorClient({
  initialValue,
  initialMarkdown,
  initialEditType = 'markdown',
  themeMode = 'light',
  hideModeSwitch = false,
  markdownStatus = null,
  onHtmlChange,
  onMarkdownChange,
  onUploadImage,
  onReady,
  replacementMarkdown = null,
  insertText = null,
  fontFamilyEnabled = false,
  footnoteEnabled = false,
  mapEnabled = false,
}: Props) {
  const editorReference = useRef<Editor | null>(null);
  const [imageErrorMessage, setImageErrorMessage] = useState('');
  const [isMapDialogOpen, setIsMapDialogOpen] = useState(false);
  const theme = useTheme();
  const isMobile = useMediaQuery(theme.breakpoints.down('lg'));

  function syncEditorValue() {
    const instance = editorReference.current?.getInstance();

    if (!instance) {
      return;
    }

    onHtmlChange(removePreviewBlobSourceAttributes(instance.getHTML()));
    onMarkdownChange(instance.getMarkdown());
  }

  const toolbarItems = useMemo(
    () => [
      ['bold', 'italic', 'strike'],
      ['hr', 'quote'],
      ['ul', 'ol', 'task'],
      ['table', 'image', 'link'],
      ['code', 'codeblock'],
    ],
    [],
  );

  const plugins = useMemo(() => {
    const nextPlugins = [fontSizePlugin, textColorPlugin, codeSyntaxHighlight];

    if (fontFamilyEnabled) {
      nextPlugins.push(fontFamilyPlugin);
    }

    if (mapEnabled) {
      nextPlugins.push(createKakaoMapPlugin(() => setIsMapDialogOpen(true)));
    }

    if (markdownStatus === 'markdown_off') {
      nextPlugins.push(textAlignPlugin);
    }

    if (markdownStatus === 'markdown_default') {
      nextPlugins.push(markdownAlignPlugin);
    }

    return nextPlugins;
  }, [markdownStatus, fontFamilyEnabled, mapEnabled]);

  const editorInitialValue = useMemo(() => {
    if (initialEditType === 'markdown') {
      return initialMarkdown && initialMarkdown.trim()
        ? initialMarkdown
        : '당신의 이야기에 모두가 귀 기울이고 있습니다...';
    }

    return initialValue && initialValue.trim() ? initialValue : ' ';
  }, [initialEditType, initialMarkdown, initialValue]);

  useEffect(() => {
    onReady?.();
  }, [onReady]);

  const replacementVersion = replacementMarkdown?.version ?? null;
  const replacementValue = replacementMarkdown?.value ?? null;

  useEffect(() => {
    if (replacementVersion === null || replacementValue === null) {
      return;
    }

    const instance = editorReference.current?.getInstance();

    if (!instance || instance.getMarkdown() === replacementValue) {
      return;
    }

    instance.setMarkdown(replacementValue, false);
  }, [replacementVersion, replacementValue]);

  const insertVersion = insertText?.version ?? null;
  const insertValue = insertText?.value ?? null;

  useEffect(() => {
    if (insertVersion === null || !insertValue) {
      return;
    }

    const instance = editorReference.current?.getInstance();

    if (!instance) {
      return;
    }

    instance.focus();
    instance.insertText(insertValue);
  }, [insertVersion, insertValue]);

  function handleMapSelect(value: MapEmbedValue) {
    const instance = editorReference.current?.getInstance();

    if (!instance) {
      return;
    }

    const line = createMapLine(value);

    instance.focus();
    instance.insertText(instance.isMarkdownMode() ? `\n\n${line}\n\n` : `\n${line}\n`);
  }

  function handleAfterPreviewRender(preview: { previewContent?: HTMLElement }) {
    const previewContent = preview.previewContent;
    const previewElement = previewContent?.parentElement;

    if (!previewContent || !previewElement) {
      return;
    }

    restorePreviewBlobImages(previewContent);

    if (!footnoteEnabled) {
      return;
    }

    previewElement.querySelector(':scope > section.footnotes')?.remove();

    const notes = numberFootnotes(previewContent);

    if (notes.length > 0) {
      previewElement.appendChild(createFootnoteList(document, notes));
    }
  }

  return (
    <>
      <Editor
        ref={editorReference}
        initialValue={editorInitialValue}
        initialEditType={initialEditType}
        previewStyle="vertical"
        height="527px"
        language="ko-KR"
        placeholder="당신의 이야기에 모두가 귀 기울이고 있습니다..."
        usageStatistics={false}
        hideModeSwitch={hideModeSwitch}
        theme={themeMode === 'dark' ? 'dark' : undefined}
        toolbarItems={toolbarItems}
        plugins={plugins}
        customHTMLRenderer={previewHTMLRenderer}
        hooks={
          onUploadImage
            ? {
                addImageBlobHook: async (blob: Blob | File, callback: (url: string, altText?: string) => void) => {
                  if (!ACCEPTED_IMAGE_TYPES.includes(blob.type)) {
                    setImageErrorMessage('png, jpeg, webp 이미지만 등록할 수 있습니다.');
                    return false;
                  }

                  if (blob.size > MAX_EDITOR_IMAGE_FILE_SIZE) {
                    setImageErrorMessage('이미지는 1MB 이하로 등록해주세요.');
                    return false;
                  }

                  const imageUrl = await onUploadImage(blob);

                  if (!imageUrl) {
                    return false;
                  }

                  callback(imageUrl, 'image');
                  return false;
                },
              }
            : undefined
        }
        onChange={syncEditorValue}
        onBeforePreviewRender={footnoteEnabled ? markFootnotes : undefined}
        onAfterPreviewRender={handleAfterPreviewRender}
      />
      {mapEnabled ? (
        <KakaoMapDialog open={isMapDialogOpen} onClose={() => setIsMapDialogOpen(false)} onSelect={handleMapSelect} />
      ) : null}
      {isMobile ? (
        <Drawer
          anchor="bottom"
          open={Boolean(imageErrorMessage)}
          onClose={() => setImageErrorMessage('')}
          className="VhiDrawer-bottom"
          slotProps={{ paper: { 'aria-labelledby': 'components-editor-toast-editor-client-drawer-title' } }}
        >
          <h2 id="components-editor-toast-editor-client-drawer-title">이미지 등록 안내</h2>
          <Tooltip title="닫기">
            <button type="button" className="close-button" onClick={() => setImageErrorMessage('')}>
              <CloseRoundedIcon />
            </button>
          </Tooltip>
          <div className="VhiDrawer-bottom-content">
            <p>{imageErrorMessage}</p>
          </div>
          <div className="drawer-dialog-actions">
            <button type="button" className="button medium cancel" onClick={() => setImageErrorMessage('')}>
              확인
            </button>
          </div>
        </Drawer>
      ) : (
        <Dialog
          open={Boolean(imageErrorMessage)}
          onClose={() => setImageErrorMessage('')}
          fullWidth
          maxWidth="xs"
          className="VhiDialog"
        >
          <DialogTitle>이미지 등록 안내</DialogTitle>
          <Tooltip title="닫기">
            <button type="button" className="close-button" onClick={() => setImageErrorMessage('')}>
              <CloseRoundedIcon />
            </button>
          </Tooltip>
          <DialogContent>
            <p>{imageErrorMessage}</p>
          </DialogContent>
          <DialogActions>
            <button type="button" className="button medium submit" onClick={() => setImageErrorMessage('')}>
              확인
            </button>
          </DialogActions>
        </Dialog>
      )}
    </>
  );
}
