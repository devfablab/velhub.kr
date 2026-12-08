'use client';

import type { HubPostDisplay } from '@/lib/service/hub/postDisplay';
import ScreenState from '@/components/service/ScreenState';
import type { HubBlogNotice } from './blogNotices';
import HubPostListItem from './shared/postListItem';
import styles from '@/app/hub.module.sass';

export type JoinSitePostsResponse = {
  posts?: HubPostDisplay[];
  notices?: HubBlogNotice[];
  error?: string;
};

type Props = {
  initialData: JoinSitePostsResponse | null;
  initialError: string;
};

export default function JoinSitePosts({ initialData, initialError }: Props) {
  const posts = Array.isArray(initialData?.posts) ? initialData.posts : [];

  return (
    <section className={`paper ${styles.paper}`}>
      <h2>내가 가입한 사이트 최신 소식</h2>
      {initialError ? (
        <ScreenState kind="error">{initialError}</ScreenState>
      ) : posts.length === 0 ? (
        <ScreenState>아직 올라온 소식이 없어요.</ScreenState>
      ) : (
        <ol className={`${styles.list} ${styles['list-newest']}`}>
          {posts.map((post) => (
            <HubPostListItem
              key={post.id}
              post={post}
              date={post.publishedAt ?? ''}
              dateLabel="올린 날짜"
              showSiteType
            />
          ))}
        </ol>
      )}
      <p>더 많은 게시물은 블로그 허브와 커뮤니티 허브에서 확인하세요!</p>
    </section>
  );
}
