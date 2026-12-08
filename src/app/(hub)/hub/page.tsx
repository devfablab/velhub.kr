import { Metadata } from 'next';
import { redirect } from 'next/navigation';
import { getHubApiData } from '@/lib/service/hub/getData';
import { fetchApiRoute } from '@/lib/service/site/siteApiRoutes';
import { getSessionClaims } from '@/lib/session/server';
import BlogNotices from './blogNotices';
import JoinSitePosts, { type JoinSitePostsResponse } from './joinSitePosts';
import Container from './menu';
import PendingInvite, { PendingInviteResponse } from './pendingInvite';
import PendingJoin, { PendingJoinResponse } from './pendingJoin';
import MemberStatusSites, { type MemberStatusSiteRow } from './shared/memberStatusSites';
import styles from '@/app/hub.module.sass';

export const metadata: Metadata = {
  title: '마이허브 - 데브허브',
  description: '마이허브',
};

async function getMemberStatusSites() {
  try {
    const response = await fetchApiRoute('/api/hub/user-join-sites');

    if (!response.ok) {
      return [];
    }

    const result = (await response.json()) as { statusSites?: MemberStatusSiteRow[] };
    return Array.isArray(result.statusSites) ? result.statusSites : [];
  } catch {
    return [];
  }
}

export default async function Page() {
  const sessionClaims = await getSessionClaims();

  if (!sessionClaims?.userId) {
    redirect('/auth/sign-in');
  }

  const [statusSites, pendingInvites, pendingJoins, joinSitePosts] = await Promise.all([
    getMemberStatusSites(),
    getHubApiData<PendingInviteResponse>('/api/hub/pending-invites', '초대 정보를 불러오지 못했습니다.'),
    getHubApiData<PendingJoinResponse>('/api/hub/pending-join', '가입 신청 정보를 불러오지 못했습니다.'),
    getHubApiData<JoinSitePostsResponse>('/api/hub/join-site-posts', '최신 소식을 불러오지 못했습니다.'),
  ]);

  return (
    <Container pageTitle="마이허브" pageBack="/">
      <div className="container">
        <div className={`content ${styles.content} ${styles['home-content']} ${styles['hub-content']}`}>
          <MemberStatusSites statusSites={statusSites} rejoinOnly />
          <PendingInvite initialData={pendingInvites.data} initialError={pendingInvites.error} />
          <PendingJoin initialData={pendingJoins.data} initialError={pendingJoins.error} />
          <BlogNotices notices={joinSitePosts.data?.notices ?? []} />
          <JoinSitePosts initialData={joinSitePosts.data} initialError={joinSitePosts.error} />
        </div>
      </div>
    </Container>
  );
}
