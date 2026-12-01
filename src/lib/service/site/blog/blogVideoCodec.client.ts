import { getBlogVideoExtension } from '@/lib/service/site/blog/blogVideos';

const READ_CHUNK_SIZE = 1024 * 1024;
const WEBM_HEADER_READ_SIZE = 4 * 1024 * 1024;
const ALLOWED_MP4_CODEC_PREFIXES = ['avc1', 'avc3', 'vp08', 'vp09'];
const ALLOWED_WEBM_CODEC_IDS = new Set(['V_VP8', 'V_VP9']);

async function getMp4VideoCodecs(file: File) {
  const { createFile, MP4BoxBuffer } = await import('mp4box');
  const isoFile = createFile(false);
  let codecs = null as string[] | null;
  let hasError = false;

  isoFile.onReady = (info) => {
    codecs = info.videoTracks.map((track) => track.codec);
  };
  isoFile.onError = () => {
    hasError = true;
  };

  let offset = 0;

  while (offset < file.size && !codecs && !hasError) {
    const buffer = await file.slice(offset, offset + READ_CHUNK_SIZE).arrayBuffer();
    const isLastChunk = offset + buffer.byteLength >= file.size;
    const nextOffset = isoFile.appendBuffer(MP4BoxBuffer.fromArrayBuffer(buffer, offset), isLastChunk);

    offset = nextOffset > offset ? nextOffset : offset + buffer.byteLength;
  }

  isoFile.flush();

  return hasError ? null : codecs;
}

async function getWebmVideoCodecs(file: File) {
  const buffer = await file.slice(0, WEBM_HEADER_READ_SIZE).arrayBuffer();
  const text = new TextDecoder('latin1').decode(buffer);

  return Array.from(new Set(text.match(/V_[A-Z0-9/_]+/g) ?? []));
}

export async function checkBlogVideoCodec(file: File) {
  const extension = getBlogVideoExtension(file.name);

  if (!extension) {
    return false;
  }

  try {
    if (extension === 'webm') {
      const codecs = await getWebmVideoCodecs(file);

      return codecs.length > 0 && codecs.every((codec) => ALLOWED_WEBM_CODEC_IDS.has(codec));
    }

    const codecs = await getMp4VideoCodecs(file);

    if (!codecs || codecs.length === 0) {
      return false;
    }

    return codecs.every((codec) => ALLOWED_MP4_CODEC_PREFIXES.some((prefix) => codec.startsWith(prefix)));
  } catch {
    return false;
  }
}
