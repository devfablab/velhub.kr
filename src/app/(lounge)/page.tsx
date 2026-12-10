import { Metadata } from 'next';
import { headers } from 'next/headers';
import { NextRequest } from 'next/server';
import { mainTitle, Seo } from '@/lib/seo';
import type { CategoryRisingSiteGroup } from '@/lib/service/lounge/loungeMoments';
import Aside from './lounge/aside';
import AuthSection from './lounge/auth';
import CategorySites from './lounge/categorySites';
import JoinedSites from './lounge/joinedSites';
import List from './lounge/list';
import Slick from './lounge/slick';
import Container from './menu';
import { GET as getCategorySites } from '@/app/api/home/category-sites/route';
import { GET as getJoinedSites, type JoinedSite } from '@/app/api/home/joined-sites/route';
import { GET as getNewSites } from '@/app/api/home/new-sites/route';
import { GET as getHomePosts } from '@/app/api/home/posts/route';
import styles from '../page.module.sass';

type SiteItem = {
  site_key: string;
  site_url: string;
  site_label: string;
  profile_picture: string | null;
  summary: string | null;
  site_type: string;
  profile_logo: string | null;
  promotion_image: string | null;
  created_at: string;
};

type SitesCreatedData = {
  site_key: string;
  site_url: string;
  site_label: string;
  summary: string | null;
  site_type: string;
  created_at: string;
};

type SitesHitsData = {
  site_key: string;
  site_url: string;
  site_label: string;
  profile_picture: string | null;
  summary: string | null;
  site_type: string;
  profile_logo: string | null;
  promotion_image: string | null;
  post_count: number | null;
  member_count: number | null;
};

type GalleryPost = {
  site_key: string;
  site_url: string;
  site_label: string;
  site_type: string;
  profile_picture: string | null;
  promotion_image: string | null;
  slug: string;
  board_key: string;
  board_type: 'gallery';
  author_name: string;
  author_avatar: string | null;
  published_at: string;

  subject: string;
  summary: string | null;
  content_html: string;
  image: string;
  image_width: number | null;
  image_height: number | null;
  post_count: number | null;
  review_rating?: number | null;
  ai_usage?: string | null;
  promotion_badge?: string | null;
  series_badge?: string | null;
};

type YoutubePost = {
  site_key: string;
  site_url: string;
  site_label: string;
  site_type: string;
  profile_picture: string | null;
  promotion_image: string | null;
  slug: string;
  board_key: string;
  board_type: 'youtube';
  author_name: string;
  author_avatar: string | null;
  published_at: string;

  subject: string;
  summary: string;
  thumbnail_image: string | null;
  thumbnail_width: number | null;
  thumbnail_height: number | null;
  youtube_id: string;
  youtube_created_at: string | null;
  post_count: number | null;
  review_rating?: number | null;
  ai_usage?: string | null;
  promotion_badge?: string | null;
  series_badge?: string | null;
};

type FeedPost = {
  site_key: string;
  site_url: string;
  site_label: string;
  site_type: string;
  profile_picture: string | null;
  slug: string;
  board_key: string;
  board_type: 'feed';
  author_name: string;
  author_avatar: string | null;
  promotion_image: string | null;
  published_at: string;

  content_simple: string;
  image: string | null;
  image_width: number | null;
  image_height: number | null;
  post_count: number | null;
  review_rating?: number | null;
  ai_usage?: string | null;
  promotion_badge?: string | null;
  series_badge?: string | null;
};

type BasicOrBlogPost = {
  site_key: string;
  site_url: string;
  site_label: string;
  site_type: string;
  profile_picture: string | null;
  slug: string;
  board_key: string;
  board_type: 'basic' | 'blog';
  author_name: string;
  author_avatar: string | null;
  promotion_image: string | null;
  published_at: string;
  thumbnail_image: string | null;
  thumbnail_width: number | null;
  thumbnail_height: number | null;
  subject: string;
  content_html: string;
  post_count: number | null;
  review_rating?: number | null;
  ai_usage?: string | null;
  promotion_badge?: string | null;
  series_badge?: string | null;
};

type PostItem = GalleryPost | YoutubePost | FeedPost | BasicOrBlogPost;

type SitesResponse = {
  sites: SiteItem[];
};

type sitesCreatedResponse = {
  sites: SitesCreatedData[];
};

type sitesHitsResponse = {
  sites: SitesHitsData[];
};

export type CreatorLibrariesResponse = {
  creators: Array<{
    handleName: string;
    activityName: string;
    profileImage: string | null;
    coverImage: string | null;
    introduction: string | null;
    createdAt: string;
  }>;
};

export type PostsResponse = {
  posts: PostItem[];
};

export async function generateMetadata(): Promise<Metadata> {
  const timestamp = Date.now();

  return Seo({
    pageTitles: mainTitle,
    pageTitle: mainTitle,
    pageImg: `https://velhub.xyz/og.webp?ts=${timestamp}`,
    pagePath: '/',
  });
}

export type SlickProps = {
  sitesData?: SitesResponse;
  sitesCreatedData?: sitesCreatedResponse;
  sitesHitsData?: sitesHitsResponse;
  creatorLibrariesData?: CreatorLibrariesResponse;
  postsData?: PostsResponse;
  isHub?: boolean;
};

export type ListProps = {
  orderType?: 'newest' | 'hits';
  postsApiPath?: string;
  initialData?: PostsResponse | null;
  onPostsLoaded?: (count: number) => void;
};

export default async function Home() {
  const headerList = await headers();
  const host = headerList.get('host');
  const protocol = headerList.get('x-forwarded-proto') || 'http';
  const baseUrl = `${protocol}://${host}`;
  let sitesCreatedData = null;
  let postsPublishedData = null;
  let joinedSites: JoinedSite[] = [];
  let categoryGroups: CategoryRisingSiteGroup[] = [];
  try {
    const [sitesCreatedResponse, postsPublishedResponse, joinedSitesResponse, categorySitesResponse] =
      await Promise.all([
        getNewSites(),
        getHomePosts(new NextRequest(`${baseUrl}/api/home/posts?limit=20`)),
        getJoinedSites(),
        getCategorySites(),
      ]);

    if (categorySitesResponse.ok) {
      const categorySitesData = (await categorySitesResponse.json()) as { groups?: CategoryRisingSiteGroup[] };
      categoryGroups = Array.isArray(categorySitesData.groups) ? categorySitesData.groups : [];
    }

    if (joinedSitesResponse.ok) {
      const joinedSitesData = (await joinedSitesResponse.json()) as { sites?: JoinedSite[] };
      joinedSites = Array.isArray(joinedSitesData.sites) ? joinedSitesData.sites : [];
    }

    if (!sitesCreatedResponse.ok) {
      console.error('Sites API Error:', sitesCreatedResponse.status, await sitesCreatedResponse.text());
    } else {
      sitesCreatedData = await sitesCreatedResponse.json();
    }

    if (!postsPublishedResponse.ok) {
      console.error('Posts API Error:', postsPublishedResponse.status, await postsPublishedResponse.text());
    } else {
      postsPublishedData = await postsPublishedResponse.json();
    }
  } catch (error) {
    console.error('Fetch Failed:', error);
  }

  return (
    <Container>
      <div className={`container ${styles.container}`}>
        <div className={`content ${styles.content}`}>
          <AuthSection />
          <JoinedSites sites={joinedSites} />
          {categoryGroups.length ? <CategorySites groups={categoryGroups} /> : null}
          {sitesCreatedData?.sites?.length ? (
            <section>
              <h2>새로 오픈했어요 👋</h2>
              <Slick sitesCreatedData={sitesCreatedData} />
            </section>
          ) : null}
          {postsPublishedData?.posts?.length ? (
            <>
              <section>
                <h2>새로운 글 알리미! 🥰</h2>
                <Slick postsData={postsPublishedData} />
              </section>
              <section>
                <h2>여러분의 관심이 필요해요 🥹</h2>
                <List orderType="newest" initialData={postsPublishedData} />
              </section>
            </>
          ) : null}
        </div>
        <Aside />
      </div>
    </Container>
  );
}
