export type SiteEmoticon = {
  id: string;
  name: string;
  url: string;
};

export const EMOTICON_IMAGE_SIZE = 72;
export const EMOTICON_MAX_FRAMES = 50;

const EMOTICON_NAME_PATTERN = /^[A-Za-z0-9가-힣ㄱ-ㅎㅏ-ㅣ]+$/;

export function getEmoticonNameKey(name: string) {
  return name.replace(/\s+/g, '').toLowerCase();
}

export function getEmoticonNameError(name: string) {
  const trimmedName = name.trim();

  if (!trimmedName) {
    return '이모티콘 이름을 입력해주세요.';
  }

  if (!EMOTICON_NAME_PATTERN.test(trimmedName)) {
    return '알파벳, 한글, 숫자만 쓸 수 있습니다.';
  }

  if (trimmedName.length < 2) {
    return '2자 이상 입력해주세요.';
  }

  return '';
}

export function createEmoticonMap(emoticons: SiteEmoticon[]) {
  return new Map(emoticons.map((emoticon) => [getEmoticonNameKey(emoticon.name), emoticon]));
}

export type EmoticonTextPart = { type: 'text'; value: string } | { type: 'emoticon'; key: string; value: string };

export function splitEmoticonText(text: string, emoticonKeys: Set<string>): EmoticonTextPart[] {
  const parts: EmoticonTextPart[] = [];
  let buffer = '';
  let index = 0;

  while (index < text.length) {
    const start = text.indexOf(':', index);
    const end = start === -1 ? -1 : text.indexOf(':', start + 1);

    if (start === -1 || end === -1) {
      break;
    }

    const inner = text.slice(start + 1, end);
    const key = inner.includes('\n') ? '' : getEmoticonNameKey(inner);

    if (key && emoticonKeys.has(key)) {
      buffer += text.slice(index, start);

      if (buffer) {
        parts.push({ type: 'text', value: buffer });
        buffer = '';
      }

      parts.push({ type: 'emoticon', key, value: text.slice(start, end + 1) });
      index = end + 1;
    } else {
      buffer += text.slice(index, end);
      index = end;
    }
  }

  buffer += text.slice(index);

  if (buffer) {
    parts.push({ type: 'text', value: buffer });
  }

  return parts;
}
