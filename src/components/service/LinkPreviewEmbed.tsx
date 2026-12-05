'use client';

import { useEffect, useState } from 'react';
import { getLinkPreview, type LinkPreviewData } from '@/lib/service/getLinkPreview';
import Anchor from '@/components/Anchor';
import LinkPreviewCard from '@/components/service/LinkPreviewCard';

type Props = {
  url: string;
};

type PreviewState = {
  url: string;
  preview: LinkPreviewData | null;
};

export default function LinkPreviewEmbed({ url }: Props) {
  const [previewState, setPreviewState] = useState<PreviewState | null>(null);

  useEffect(() => {
    let isCancelled = false;

    getLinkPreview(url).then((result) => {
      if (!isCancelled) {
        setPreviewState({ url, preview: result.ok ? result.data : null });
      }
    });

    return () => {
      isCancelled = true;
    };
  }, [url]);

  const preview = previewState?.url === url ? previewState.preview : null;

  if (!preview || (!preview.title && !preview.image)) {
    return (
      <p>
        <Anchor href={url}>{url}</Anchor>
      </p>
    );
  }

  return (
    <LinkPreviewCard
      href={url}
      siteName={preview.siteName}
      url={preview.url}
      title={preview.title}
      description={preview.description}
      image={preview.image}
    />
  );
}
