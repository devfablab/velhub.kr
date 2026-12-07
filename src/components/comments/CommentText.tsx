'use client';

import { type ReactNode, useMemo } from 'react';
import { type CommentInlineNode, parseCommentMarkdown } from '@/lib/service/commentMarkdown';
import { createEmoticonMap, type SiteEmoticon } from '@/lib/service/emoticon';
import OptimizedImage from '@/components/OptimizedImage';
import InlineLink from '@/components/service/blog/community/InlineLink';
import YoutubeTimestampText from '@/components/service/YoutubeTimestampText';

type Props = {
  value: string;
  emoticons?: SiteEmoticon[];
  onTimestampClick?: (seconds: number) => void;
};

type EmoticonMap = Map<string, SiteEmoticon>;

function renderNodes(
  nodes: CommentInlineNode[],
  keyPrefix: string,
  emoticonMap: EmoticonMap,
  onTimestampClick?: (seconds: number) => void,
): ReactNode[] {
  return nodes.map((node, index) => {
    const key = `${keyPrefix}-${index}`;

    if (node.type === 'text') {
      return onTimestampClick ? (
        <YoutubeTimestampText key={key} value={node.value} onTimestampClick={onTimestampClick} />
      ) : (
        node.value
      );
    }

    if (node.type === 'emoticon') {
      const emoticon = emoticonMap.get(node.key);

      return emoticon ? (
        <OptimizedImage key={key} src={emoticon.url} width={72} height={72} sizes="24px" alt={emoticon.name} />
      ) : (
        node.value
      );
    }

    if (node.type === 'code') {
      return <code key={key}>{node.value}</code>;
    }

    if (node.type === 'link') {
      return <InlineLink key={key} href={node.href} />;
    }

    const children = renderNodes(node.children, key, emoticonMap, onTimestampClick);

    if (node.type === 'strong') {
      return <strong key={key}>{children}</strong>;
    }

    if (node.type === 'em') {
      return <em key={key}>{children}</em>;
    }

    return <del key={key}>{children}</del>;
  });
}

export default function CommentText({ value, emoticons, onTimestampClick }: Props) {
  const emoticonMap = useMemo(() => createEmoticonMap(emoticons ?? []), [emoticons]);
  const nodes = useMemo(() => parseCommentMarkdown(value, new Set(emoticonMap.keys())), [value, emoticonMap]);

  return renderNodes(nodes, 'comment', emoticonMap, onTimestampClick);
}
