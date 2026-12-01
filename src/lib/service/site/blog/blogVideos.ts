export const BLOG_VIDEO_BUCKET = 'blog-videos';
export const MAX_BLOG_VIDEO_FILE_SIZE = 2 * 1024 * 1024 * 1024;
export const BLOG_VIDEO_EXTENSIONS = ['mp4', 'webm', 'mov', 'm4v'] as const;
export const BLOG_VIDEO_THUMBNAIL_FOLDER = 'video-thumbnail';
export const BLOG_VIDEO_THUMBNAIL_WIDTH = 1280;
export const BLOG_VIDEO_THUMBNAIL_HEIGHT = 720;

export type BlogVideoExtension = (typeof BLOG_VIDEO_EXTENSIONS)[number];

export type BlogVideoValue = {
  fileName: string;
  fileSize: number;
  storagePath: string;
  thumbnailImage: string | null;
};

const BLOG_VIDEO_CONTENT_TYPES: Record<BlogVideoExtension, string> = {
  mp4: 'video/mp4',
  m4v: 'video/mp4',
  mov: 'video/mp4',
  webm: 'video/webm',
};

export function getBlogVideoExtension(value: string): BlogVideoExtension | null {
  const extension = (value.split(/[\\/]/).pop() ?? '').split('.').pop()?.toLowerCase() ?? '';

  return (BLOG_VIDEO_EXTENSIONS as readonly string[]).includes(extension) ? (extension as BlogVideoExtension) : null;
}

export function getBlogVideoContentType(extension: BlogVideoExtension) {
  return BLOG_VIDEO_CONTENT_TYPES[extension];
}

export function normalizeBlogVideoValue(value: unknown): BlogVideoValue | null {
  if (!value || typeof value !== 'object') {
    return null;
  }

  const record = value as Record<string, unknown>;
  const fileName = typeof record.fileName === 'string' ? record.fileName.trim() : '';
  const storagePath = typeof record.storagePath === 'string' ? record.storagePath.trim() : '';
  const fileSize = typeof record.fileSize === 'number' && Number.isFinite(record.fileSize) ? record.fileSize : 0;
  const thumbnailImage = typeof record.thumbnailImage === 'string' ? record.thumbnailImage.trim() : '';

  if (!fileName || !storagePath || fileSize <= 0) {
    return null;
  }

  return { fileName, fileSize, storagePath, thumbnailImage: thumbnailImage || null };
}
