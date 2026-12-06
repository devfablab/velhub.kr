'use client';

import type { ReactNode } from 'react';
import { type CommentInlineNode, parseCommentMarkdown } from '@/lib/service/commentMarkdown';
import InlineLink from '@/components/service/blog/community/InlineLink';
import YoutubeTimestampText from '@/components/service/YoutubeTimestampText';
import styles from '@/app/comments.module.sass';

type Props = {
  value: string;
  onTimestampClick?: (seconds: number) => void;
};

function renderNodes(
  nodes: CommentInlineNode[],
  keyPrefix: string,
  onTimestampClick?: (seconds: number) => void,
): ReactNode[] {
  return nodes.map((node, index) => {
    const key = `${keyPrefix}-${index}`;

    if (node.type === 'text') {
      return onTimestampClick ? (
        <YoutubeTimestampText key={key} value={node.value} onTimestampClick={onTimestampClick} />
      ) : (
        <span key={key}>{node.value}</span>
      );
    }

    if (node.type === 'code') {
      return (
        <code key={key} className={styles['comment-code']}>
          {node.value}
        </code>
      );
    }

    if (node.type === 'link') {
      return (
        <span key={key} className={styles['comment-link']}>
          <InlineLink href={node.href} />
        </span>
      );
    }

    const children = renderNodes(node.children, key, onTimestampClick);

    if (node.type === 'strong') {
      return (
        <b key={key} className={styles['comment-strong']}>
          {children}
        </b>
      );
    }

    if (node.type === 'em') {
      return <em key={key}>{children}</em>;
    }

    return <del key={key}>{children}</del>;
  });
}

export default function CommentText({ value, onTimestampClick }: Props) {
  return renderNodes(parseCommentMarkdown(value), 'comment', onTimestampClick);
}
