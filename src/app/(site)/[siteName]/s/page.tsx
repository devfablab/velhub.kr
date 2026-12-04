import { notFound } from 'next/navigation';
import { getImageWithAutoOg } from '@/lib/board/postThumbnail';
import { r2Storage } from '@/lib/clients/r2Storage';
import { getSupabaseAdmin } from '@/lib/clients/supabase';
import { getSitePageMetadata } from '@/lib/seoSite';
import { normalizeText } from '@/lib/utils';
import Container from '../menu';
import Opt, { type SeriesItem } from './opt';

type RouteContext = {
  params: Promise<{
    siteName: string;
  }>;
};

type SeriesRow = {
  id: string;
  created_at: string;
  series_key: string;
  series_label: string;
  summary: string | null;
  thumbnail_image: string | null;
  thumbnail_width: number | null;
  thumbnail_height: number | null;
  auto_og_image: string | null;
  board_id: string;
  site_id: string;
  last_published_at: string | null;
  is_completed: boolean;
  is_subscription: boolean | null;
  user_id: string | null;
  boards: {
    board_key: string;
    board_label: string;
  } | null;
};

function getSeriesImageUrl(path: string | null) {
  const normalizedPath = normalizeText(path);

  if (!normalizedPath) {
    return '';
  }

  const supabaseAdmin = getSupabaseAdmin();
  const publicUrl = r2Storage.from('series').getPublicUrl(normalizedPath);

  return publicUrl.data.publicUrl ?? '';
}

export async function generateMetadata(context: RouteContext) {
  const { siteName } = await context.params;

  return getSitePageMetadata({
    siteName,
    pageTitle: '연재물',
    pagePath: '/s',
  });
}

export default async function Page(context: RouteContext) {
  const { siteName } = await context.params;
  const normalizedSiteName = normalizeText(siteName).toLowerCase();

  if (!normalizedSiteName) {
    notFound();
  }

  const supabaseAdmin = getSupabaseAdmin();

  const rhizome = await supabaseAdmin
    .from('rhizomes')
    .select('id, site_key, site_label, site_type, visibility_type, is_shutdown')
    .eq('site_key', normalizedSiteName)
    .maybeSingle();

  if (rhizome.error || !rhizome.data) {
    notFound();
  }

  const isCommunity = rhizome.data.site_type === 'community';

  const series = await supabaseAdmin
    .from('board_series')
    .select(
      `
        id,
        created_at,
        series_key,
        series_label,
        summary,
        thumbnail_image,
        thumbnail_width,
        thumbnail_height,
        auto_og_image,
        board_id,
        site_id,
        last_published_at,
        is_completed,
        is_subscription,
        user_id,
        boards (
          board_key,
          board_label
        )
      `,
    )
    .eq('site_id', rhizome.data.id)
    .order('last_published_at', { ascending: false, nullsFirst: false })
    .order('created_at', { ascending: false })
    .overrideTypes<SeriesRow[], { merge: false }>();

  if (series.error) {
    notFound();
  }

  const rows: SeriesItem[] = ((series.data ?? []) as SeriesRow[]).map((item) => {
    const image = getImageWithAutoOg(
      getSeriesImageUrl(item.thumbnail_image),
      item.thumbnail_width,
      item.thumbnail_height,
      item.auto_og_image,
    );

    return {
      id: item.id,
      series_key: item.series_key,
      series_label: item.series_label,
      board_label: item.boards?.board_label ?? '',
      summary: item.summary,
      imageUrl: image.url,
      imageWidth: image.width,
      imageHeight: image.height,
      last_published_at: item.last_published_at,
      is_completed: item.is_completed,
      is_subscription: item.is_subscription === true,
    };
  });

  return (
    <Container pageBack={`/${siteName}`} pageTitle="연재물">
      <Opt siteName={normalizedSiteName} isCommunity={isCommunity} rows={rows} />
    </Container>
  );
}
