/* eslint-disable react-hooks/set-state-in-effect */
'use client';

import { createElement, type CSSProperties, type ReactNode, useEffect, useMemo, useRef, useState } from 'react';
import { Tooltip, useTheme } from '@mui/material';
import codeSyntaxHighlight from '@toast-ui/editor-plugin-code-syntax-highlight/dist/toastui-editor-plugin-code-syntax-highlight-all.js';
import { Viewer } from '@toast-ui/react-editor';
import Vimeo from '@u-wave/react-vimeo';
import { FacebookEmbed, InstagramEmbed } from 'react-social-media-embed';
import { Tweet } from 'react-twitter-widgets';
import { markdownAlignPlugin } from '@/lib/editor/createMarkdownAlignToolbarItem';
import { applyFootnotes } from '@/lib/editor/footnote';
import { type MapEmbedValue, parseMapLine } from '@/lib/editor/kakaoMap';
import Anchor from '@/components/Anchor';
import KakaoMapEmbed from '@/components/service/KakaoMapEmbed';
import LinkPreviewEmbed from '@/components/service/LinkPreviewEmbed';
import YoutubeEmbed from '@/components/service/YoutubeEmbed';
import YoutubeTimestampText from '@/components/service/YoutubeTimestampText';
import '@toast-ui/editor-plugin-code-syntax-highlight/dist/toastui-editor-plugin-code-syntax-highlight.css';
import '@toast-ui/editor/dist/toastui-editor-viewer.css';
import 'prismjs/themes/prism-okaidia.css';

type Props = {
  html?: string;
  contentHtml?: string | null;
  contentMarkdown?: string | null;
  markdownStatus?: string | null;
  themeMode?: 'light' | 'dark';
  className?: string;
  onTimestampClick?: (seconds: number) => void;
  footnoteEnabled?: boolean;
};

type EmbedData =
  | {
      type: 'youtube';
      url: string;
      videoId: string;
    }
  | {
      type: 'twitter';
      url: string;
      tweetId: string;
    }
  | {
      type: 'vimeo';
      url: string;
      videoId: string;
    }
  | {
      type: 'instagram';
      url: string;
    }
  | {
      type: 'facebook';
      url: string;
    }
  | {
      type: 'kakaoMap';
      map: MapEmbedValue;
    }
  | {
      type: 'linkPreview';
      url: string;
    };

type RenderItem =
  | {
      type: 'nodes';
      nodes: ChildNode[];
    }
  | {
      type: 'embed';
      embed: EmbedData;
    };

const TABLE_STRUCTURE_TAGS = new Set(['table', 'thead', 'tbody', 'tfoot', 'tr', 'colgroup']);

const ALLOWED_TAGS = new Set([
  'p',
  'br',
  'strong',
  'b',
  'em',
  'i',
  's',
  'strike',
  'del',
  'code',
  'pre',
  'blockquote',
  'ul',
  'ol',
  'li',
  'span',
  'sup',
  'section',
  'small',
  'table',
  'thead',
  'tbody',
  'tr',
  'th',
  'td',
  'img',
  'figure',
  'figcaption',
  'hr',
  'h1',
  'h2',
  'h3',
  'h4',
  'h5',
  'h6',
]);

function getViewerValue(contentHtml: string | null, contentMarkdown: string | null, markdownStatus: string | null) {
  if (markdownStatus === 'markdown_off') {
    return contentHtml ?? '';
  }

  return contentMarkdown ?? '';
}

function normalizeUrlText(value: string) {
  return value.trim().replace(/&amp;/g, '&');
}

const INLINE_URL_PATTERN = /https?:\/\/[^\s<>"']+/gi;
const TRAILING_URL_PUNCTUATION = /[.,!?;:)\]}]+$/;

function getSoleLinkUrl(element: HTMLElement) {
  const children = Array.from(element.childNodes).filter(
    (child) => child.nodeType !== Node.TEXT_NODE || (child.textContent ?? '').trim() !== '',
  );

  if (children.length !== 1 || children[0].nodeType !== Node.ELEMENT_NODE) {
    return null;
  }

  const link = children[0] as HTMLElement;

  if (link.tagName.toLowerCase() !== 'a') {
    return null;
  }

  const href = normalizeUrlText(link.getAttribute('href') ?? '');

  return href && href === normalizeUrlText(link.textContent ?? '') ? href : null;
}

function isUrlText(value: string) {
  return /^https?:\/\/[^\s<>"']+$/i.test(value);
}

function getYoutubeVideoId(url: string) {
  try {
    const parsedUrl = new URL(url);
    const hostname = parsedUrl.hostname.replace(/^www\./, '');

    if (hostname === 'youtube.com' || hostname === 'm.youtube.com') {
      if (parsedUrl.pathname === '/watch') {
        return parsedUrl.searchParams.get('v') ?? '';
      }

      if (parsedUrl.pathname.startsWith('/shorts/')) {
        return parsedUrl.pathname.split('/')[2] ?? '';
      }

      if (parsedUrl.pathname.startsWith('/embed/')) {
        return parsedUrl.pathname.split('/')[2] ?? '';
      }
    }

    if (hostname === 'youtu.be') {
      return parsedUrl.pathname.replace('/', '');
    }

    return '';
  } catch {
    return '';
  }
}

function getTweetId(url: string) {
  try {
    const parsedUrl = new URL(url);
    const hostname = parsedUrl.hostname.replace(/^www\./, '');

    if (hostname !== 'x.com' && hostname !== 'twitter.com') {
      return '';
    }

    const matchedValue = parsedUrl.pathname.match(/\/status\/(\d+)/);

    return matchedValue?.[1] ?? '';
  } catch {
    return '';
  }
}

function getVimeoVideoId(url: string) {
  try {
    const parsedUrl = new URL(url);
    const hostname = parsedUrl.hostname.replace(/^www\./, '');

    if (hostname !== 'vimeo.com' && hostname !== 'player.vimeo.com') {
      return '';
    }

    const matchedValue = parsedUrl.pathname.match(/\/(?:video\/)?(\d+)/);

    return matchedValue?.[1] ?? '';
  } catch {
    return '';
  }
}

function getEmbedData(url: string): EmbedData | null {
  const youtubeVideoId = getYoutubeVideoId(url);

  if (youtubeVideoId) {
    return {
      type: 'youtube',
      url,
      videoId: youtubeVideoId,
    };
  }

  const tweetId = getTweetId(url);

  if (tweetId) {
    return {
      type: 'twitter',
      url,
      tweetId,
    };
  }

  const vimeoVideoId = getVimeoVideoId(url);

  if (vimeoVideoId) {
    return {
      type: 'vimeo',
      url,
      videoId: vimeoVideoId,
    };
  }

  try {
    const parsedUrl = new URL(url);
    const hostname = parsedUrl.hostname.replace(/^www\./, '');

    if (hostname === 'instagram.com' && parsedUrl.pathname.startsWith('/p/')) {
      return {
        type: 'instagram',
        url,
      };
    }

    if (hostname === 'facebook.com' || hostname === 'm.facebook.com') {
      return {
        type: 'facebook',
        url,
      };
    }

    return null;
  } catch {
    return null;
  }
}

function parseStyle(value: string | null) {
  if (!value) {
    return undefined;
  }

  return value
    .split(';')
    .map((item) => item.trim())
    .filter(Boolean)
    .reduce<CSSProperties>((styleObject, item) => {
      const [propertyName, ...propertyValueParts] = item.split(':');
      const propertyValue = propertyValueParts.join(':').trim();

      if (!propertyName || !propertyValue) {
        return styleObject;
      }

      const camelCasePropertyName = propertyName
        .trim()
        .replace(/-([a-z])/g, (_, letter: string) => letter.toUpperCase()) as keyof CSSProperties;

      return {
        ...styleObject,
        [camelCasePropertyName]: propertyValue,
      };
    }, {});
}

function getElementProps(element: HTMLElement) {
  const props: Record<string, unknown> = {};

  const className = element.getAttribute('class');
  const id = element.getAttribute('id');
  const style = parseStyle(element.getAttribute('style'));
  const src = element.getAttribute('src');
  const alt = element.getAttribute('alt');
  const colSpan = element.getAttribute('colspan');
  const rowSpan = element.getAttribute('rowspan');

  if (className) {
    props.className = className;
  }

  if (id?.startsWith('footnote-')) {
    props.id = id;
  }

  if (style) {
    props.style = style;
  }

  if (src) {
    props.src = src;
  }

  if (alt !== null) {
    props.alt = alt;
  }

  if (colSpan) {
    props.colSpan = Number(colSpan);
  }

  if (rowSpan) {
    props.rowSpan = Number(rowSpan);
  }

  return props;
}

type TimestampHandler = ((seconds: number) => void) | undefined;

function renderPlainText(value: string, key: string, onTimestampClick?: TimestampHandler): ReactNode {
  if (onTimestampClick && value) {
    return <YoutubeTimestampText key={key} value={value} onTimestampClick={onTimestampClick} />;
  }

  return value;
}

function renderTextWithLinks(value: string, key: string, onTimestampClick?: TimestampHandler): ReactNode {
  const parts: ReactNode[] = [];
  let lastIndex = 0;

  for (const match of value.matchAll(INLINE_URL_PATTERN)) {
    const url = match[0].replace(TRAILING_URL_PUNCTUATION, '');
    const start = match.index ?? 0;

    if (!url) {
      continue;
    }

    if (start > lastIndex) {
      parts.push(renderPlainText(value.slice(lastIndex, start), `${key}-text-${start}`, onTimestampClick));
    }

    parts.push(
      <Anchor key={`${key}-url-${start}`} href={url}>
        {url}
      </Anchor>,
    );

    lastIndex = start + url.length;
  }

  if (parts.length === 0) {
    return renderPlainText(value, key, onTimestampClick);
  }

  if (lastIndex < value.length) {
    parts.push(renderPlainText(value.slice(lastIndex), `${key}-text-${lastIndex}`, onTimestampClick));
  }

  return parts;
}

function renderNode(node: ChildNode, key: string, onTimestampClick?: TimestampHandler, isLinkable = true): ReactNode {
  if (node.nodeType === Node.TEXT_NODE) {
    const value = node.textContent ?? '';

    return isLinkable
      ? renderTextWithLinks(value, key, onTimestampClick)
      : renderPlainText(value, key, onTimestampClick);
  }

  if (node.nodeType !== Node.ELEMENT_NODE) {
    return null;
  }

  const element = node as HTMLElement;
  const tagName = element.tagName.toLowerCase();
  const childTimestampHandler = tagName === 'pre' || tagName === 'code' ? undefined : onTimestampClick;
  const isChildLinkable = isLinkable && tagName !== 'pre' && tagName !== 'code';

  if (tagName === 'sup' && element.classList.contains('footnote-ref')) {
    const link = element.querySelector('a');

    if (element.classList.contains('footnote-missing')) {
      return link?.textContent ?? '';
    }

    return (
      <Tooltip key={key} title={element.querySelector('.footnote-content')?.textContent ?? ''} arrow>
        <sup className="footnote-ref" id={element.id || undefined}>
          <a href={link?.getAttribute('href') ?? '#footnotes'}>{link?.textContent}</a>
        </sup>
      </Tooltip>
    );
  }

  if (tagName === 'a') {
    const href = element.getAttribute('href') ?? '';

    if (!href) {
      return Array.from(element.childNodes).map((childNode, childIndex) =>
        renderNode(childNode, `${key}-${childIndex}`, childTimestampHandler, isChildLinkable),
      );
    }

    return (
      <Anchor key={key} href={href}>
        {Array.from(element.childNodes).map((childNode, childIndex) =>
          renderNode(childNode, `${key}-${childIndex}`, undefined, false),
        )}
      </Anchor>
    );
  }

  if (!ALLOWED_TAGS.has(tagName)) {
    return Array.from(element.childNodes).map((childNode, childIndex) =>
      renderNode(childNode, `${key}-${childIndex}`, childTimestampHandler, isChildLinkable),
    );
  }

  if (tagName === 'br' || tagName === 'hr') {
    return createElement(tagName, {
      key,
      ...getElementProps(element),
    });
  }

  if (tagName === 'img') {
    return createElement(tagName, {
      key,

      ...getElementProps(element),
    });
  }

  const childNodes = Array.from(element.childNodes);
  const renderChildNodes = TABLE_STRUCTURE_TAGS.has(tagName)
    ? childNodes.filter((childNode) => childNode.nodeType !== Node.TEXT_NODE || childNode.textContent?.trim())
    : childNodes;

  return createElement(
    tagName,
    {
      key,
      ...getElementProps(element),
    },
    renderChildNodes.map((childNode, childIndex) =>
      renderNode(childNode, `${key}-${childIndex}`, childTimestampHandler, isChildLinkable),
    ),
  );
}

function createRenderItems(html: string) {
  if (typeof window === 'undefined') {
    return [];
  }

  const parser = new DOMParser();
  const documentValue = parser.parseFromString(html, 'text/html');
  const renderItems: RenderItem[] = [];
  let nodeBuffer: ChildNode[] = [];

  function flushNodeBuffer() {
    if (nodeBuffer.length === 0) {
      return;
    }

    renderItems.push({
      type: 'nodes',
      nodes: nodeBuffer,
    });

    nodeBuffer = [];
  }

  Array.from(documentValue.body.childNodes).forEach((node) => {
    if (node.nodeType === Node.ELEMENT_NODE) {
      const element = node as HTMLElement;

      if (element.tagName.toLowerCase() === 'p' && !element.querySelector('a')) {
        const mapValue = parseMapLine(element.textContent ?? '');

        if (mapValue) {
          flushNodeBuffer();

          renderItems.push({
            type: 'embed',
            embed: { type: 'kakaoMap', map: mapValue },
          });

          return;
        }

        const urlText = normalizeUrlText(element.textContent ?? '');

        if (isUrlText(urlText)) {
          const embedData = getEmbedData(urlText) ?? { type: 'linkPreview', url: urlText };

          if (embedData) {
            flushNodeBuffer();

            renderItems.push({
              type: 'embed',
              embed: embedData,
            });

            return;
          }
        }
      }

      if (element.tagName.toLowerCase() === 'p') {
        const linkUrl = getSoleLinkUrl(element);
        const embedData =
          linkUrl && isUrlText(linkUrl)
            ? (getEmbedData(linkUrl) ?? ({ type: 'linkPreview', url: linkUrl } as const))
            : null;

        if (embedData) {
          flushNodeBuffer();

          renderItems.push({
            type: 'embed',
            embed: embedData,
          });

          return;
        }
      }
    }

    nodeBuffer.push(node);
  });

  flushNodeBuffer();

  return renderItems;
}

function EmbeddedRenderedHtml({
  html,
  className,
  onTimestampClick,
}: {
  html: string;
  className?: string;
  onTimestampClick?: (seconds: number) => void;
}) {
  const theme = useTheme();
  const renderItems = useMemo(() => createRenderItems(html), [html]);

  return (
    <>
      {renderItems.map((item, index) => {
        if (item.type === 'nodes') {
          return (
            <div key={`html-${index}`} className={className}>
              {item.nodes.map((node, nodeIndex) => renderNode(node, `${index}-${nodeIndex}`, onTimestampClick))}
            </div>
          );
        }

        if (item.embed.type === 'linkPreview') {
          return <LinkPreviewEmbed key={`embed-${index}`} url={item.embed.url} />;
        }

        if (item.embed.type === 'kakaoMap') {
          return <KakaoMapEmbed key={`embed-${index}`} {...item.embed.map} />;
        }

        if (item.embed.type === 'youtube') {
          return <YoutubeEmbed key={`embed-${index}`} videoId={item.embed.videoId} />;
        }

        if (item.embed.type === 'twitter') {
          return (
            <Tweet
              key={`embed-${index}`}
              tweetId={item.embed.tweetId}
              options={{
                theme: theme.palette.mode === 'dark' ? 'dark' : 'light',
              }}
            />
          );
        }

        if (item.embed.type === 'vimeo') {
          return <Vimeo key={`embed-${index}`} video={item.embed.videoId} width={1920} height={1080} responsive />;
        }

        if (item.embed.type === 'instagram') {
          return <InstagramEmbed key={`embed-${index}`} url={item.embed.url} width={540} />;
        }

        return <FacebookEmbed key={`embed-${index}`} url={item.embed.url} width={550} />;
      })}
    </>
  );
}

export default function EmbeddedContentHtml({
  html,
  contentHtml = null,
  contentMarkdown = null,
  markdownStatus = null,
  themeMode = 'light',
  className,
  onTimestampClick,
  footnoteEnabled = false,
}: Props) {
  const viewerWrapperReference = useRef<HTMLDivElement | null>(null);
  const [renderedHtml, setRenderedHtml] = useState('');

  const viewerValue = useMemo(() => {
    if (html !== undefined) {
      return html;
    }

    return getViewerValue(contentHtml, contentMarkdown, markdownStatus);
  }, [html, contentHtml, contentMarkdown, markdownStatus]);

  const plugins = useMemo(() => {
    const nextPlugins = [codeSyntaxHighlight];

    if (markdownStatus === 'markdown_default') {
      nextPlugins.push(markdownAlignPlugin);
    }

    return nextPlugins;
  }, [markdownStatus]);

  const viewerKey = useMemo(() => `${markdownStatus ?? 'html'}-${viewerValue}`, [markdownStatus, viewerValue]);

  useEffect(() => {
    setRenderedHtml('');

    const animationFrameId = window.requestAnimationFrame(() => {
      const viewerContents = viewerWrapperReference.current?.querySelector('.toastui-editor-contents');
      const viewerContent =
        markdownStatus === 'markdown_off' ? viewerContents?.querySelector(':scope > div') : viewerContents;

      const viewerHtml = viewerContent?.innerHTML ?? '';

      setRenderedHtml(
        footnoteEnabled && markdownStatus !== 'markdown_off' && viewerHtml ? applyFootnotes(viewerHtml) : viewerHtml,
      );
    });

    return () => {
      window.cancelAnimationFrame(animationFrameId);
    };
  }, [viewerKey, markdownStatus, footnoteEnabled]);

  if (!viewerValue.trim()) {
    return null;
  }

  return (
    <>
      <div ref={viewerWrapperReference} hidden aria-hidden="true">
        <Viewer key={viewerKey} initialValue={viewerValue} plugins={plugins} />
      </div>

      {themeMode === 'light' ? (
        <>
          {renderedHtml ? (
            <EmbeddedRenderedHtml html={renderedHtml} className={className} onTimestampClick={onTimestampClick} />
          ) : null}
        </>
      ) : (
        <>
          {renderedHtml ? (
            <div className="dark-viewer">
              <EmbeddedRenderedHtml html={renderedHtml} className={className} onTimestampClick={onTimestampClick} />
            </div>
          ) : null}
        </>
      )}
    </>
  );
}
