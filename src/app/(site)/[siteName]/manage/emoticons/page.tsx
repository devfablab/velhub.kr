import { getSiteApiData } from '@/lib/service/site/getSiteApiData';
import Opt, { type EmoticonsResponse } from './opt';

type RouteContext = { params: Promise<{ siteName: string }> };

export default async function Page({ params }: RouteContext) {
  const { siteName } = await params;
  const initial = await getSiteApiData<EmoticonsResponse>(
    `/api/manage/emoticons?siteName=${encodeURIComponent(siteName)}`,
    '이모티콘을 불러오지 못했습니다.',
  );

  return <Opt initialData={initial.data} initialError={initial.error} />;
}
