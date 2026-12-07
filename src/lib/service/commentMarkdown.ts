import { splitEmoticonText } from '@/lib/service/emoticon';

export type CommentInlineNode =
  | { type: 'text'; value: string }
  | { type: 'emoticon'; key: string; value: string }
  | { type: 'code'; value: string }
  | { type: 'link'; href: string }
  | { type: 'strong' | 'em' | 'del'; children: CommentInlineNode[] };

type EmphasisRule = {
  type: 'strong' | 'em' | 'del';
  pattern: RegExp;
  delimiterLength: number;
  isUnderscore: boolean;
};

const CODE_PATTERN = /`([^`\n]+)`/g;
const URL_PATTERN = /https?:\/\/[^\s<>"'ᄀ-ᇿ㄰-㆏가-힯]+/g;
const TRAILING_URL_PUNCTUATION = /[.,!?;:)\]}'"*~_]+$/;
const PLACEHOLDER_PATTERN = /(\d+)/g;
const WORD_CHARACTER = /[\p{L}\p{N}]/u;

const EMPHASIS_RULES: EmphasisRule[] = [
  { type: 'strong', pattern: /\*\*(?=\S)([\s\S]*?\S)\*\*/g, delimiterLength: 2, isUnderscore: false },
  { type: 'strong', pattern: /__(?=\S)([\s\S]*?\S)__/g, delimiterLength: 2, isUnderscore: true },
  { type: 'del', pattern: /~~(?=\S)([\s\S]*?\S)~~/g, delimiterLength: 2, isUnderscore: false },
  { type: 'em', pattern: /\*(?=[^\s*])([\s\S]*?[^\s*])\*/g, delimiterLength: 1, isUnderscore: false },
  { type: 'em', pattern: /_(?=[^\s_])([\s\S]*?[^\s_])_/g, delimiterLength: 1, isUnderscore: true },
];

function findRuleMatch(rule: EmphasisRule, text: string) {
  const pattern = new RegExp(rule.pattern.source, 'g');

  for (const match of text.matchAll(pattern)) {
    const start = match.index ?? 0;
    const end = start + match[0].length;

    if (rule.isUnderscore) {
      const before = text[start - 1] ?? '';
      const after = text[end] ?? '';

      if (WORD_CHARACTER.test(before) || WORD_CHARACTER.test(after)) {
        continue;
      }
    }

    return { start, end, inner: match[1] };
  }

  return null;
}

function expandPlaceholders(text: string, tokens: CommentInlineNode[]) {
  const nodes: CommentInlineNode[] = [];
  let lastIndex = 0;

  for (const match of text.matchAll(PLACEHOLDER_PATTERN)) {
    const start = match.index ?? 0;
    const token = tokens[Number(match[1])];

    if (start > lastIndex) {
      nodes.push({ type: 'text', value: text.slice(lastIndex, start) });
    }

    if (token) {
      nodes.push(token);
    }

    lastIndex = start + match[0].length;
  }

  if (lastIndex < text.length) {
    nodes.push({ type: 'text', value: text.slice(lastIndex) });
  }

  return nodes;
}

function parseEmphasis(text: string, tokens: CommentInlineNode[]): CommentInlineNode[] {
  let earliest: { rule: EmphasisRule; start: number; end: number; inner: string } | null = null;

  for (const rule of EMPHASIS_RULES) {
    const match = findRuleMatch(rule, text);

    if (match && (!earliest || match.start < earliest.start)) {
      earliest = { rule, ...match };
    }
  }

  if (!earliest) {
    return expandPlaceholders(text, tokens);
  }

  return [
    ...expandPlaceholders(text.slice(0, earliest.start), tokens),
    { type: earliest.rule.type, children: parseEmphasis(earliest.inner, tokens) },
    ...parseEmphasis(text.slice(earliest.end), tokens),
  ];
}

function protectEmoticons(text: string, emoticonKeys: Set<string>, protect: (node: CommentInlineNode) => string) {
  return splitEmoticonText(text, emoticonKeys)
    .map((part) => (part.type === 'emoticon' ? protect(part) : part.value))
    .join('');
}

export function parseCommentMarkdown(value: string, emoticonKeys?: Set<string>): CommentInlineNode[] {
  const tokens: CommentInlineNode[] = [];

  function protect(node: CommentInlineNode) {
    tokens.push(node);

    return `${tokens.length - 1}`;
  }

  const withoutPrivateCharacters = value.replace(/[]/g, '');
  const withCode = withoutPrivateCharacters.replace(CODE_PATTERN, (_match, code: string) =>
    protect({ type: 'code', value: code }),
  );
  const withLinks = withCode.replace(URL_PATTERN, (match) => {
    const href = match.replace(TRAILING_URL_PUNCTUATION, '');

    if (!/^https?:\/\/[^/]/.test(href)) {
      return match;
    }

    return `${protect({ type: 'link', href })}${match.slice(href.length)}`;
  });

  const withEmoticons = emoticonKeys?.size ? protectEmoticons(withLinks, emoticonKeys, protect) : withLinks;

  return parseEmphasis(withEmoticons, tokens);
}
