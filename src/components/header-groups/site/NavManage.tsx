'use client';

import { usePathname } from 'next/navigation';
import Anchor from '@/components/Anchor';
import styles from '@/app/header.module.sass';

type SiteType = 'blog' | 'community';

type NavManageProps = {
  siteName: string;
  siteType: SiteType;
  blogType?: string | null;
  siteRole: string | null;
  globalRole: string | null;
  isSiteStaff: boolean;
};

type StaffNavItem = {
  label: string;
  href: string;
  startsWith?: boolean;
};

function isCurrentPath(pathname: string, item: StaffNavItem) {
  if (item.startsWith) {
    return pathname === item.href || pathname.startsWith(`${item.href}/`);
  }

  return pathname === item.href;
}

function canAccessAllManageMenus(siteType: SiteType, siteRole: string | null, globalRole: string | null) {
  if (globalRole === 'admin') {
    return true;
  }

  if (siteType === 'blog') {
    return siteRole === 'owner' || siteRole === 'manager';
  }

  return siteRole === 'owner' || siteRole === 'community-manager';
}

export default function NavManage({ siteName, siteType, blogType, siteRole, globalRole, isSiteStaff }: NavManageProps) {
  const pathname = usePathname();

  if (!isSiteStaff) {
    return null;
  }

  const showAllManageMenus = canAccessAllManageMenus(siteType, siteRole, globalRole);
  const isBlogOwner = siteType === 'blog' && (siteRole === 'owner' || globalRole === 'admin');

  const navItems: StaffNavItem[] = [
    ...(showAllManageMenus
      ? [
          {
            label: siteType === 'blog' ? '블로그 정보' : '커뮤니티 정보',
            href: `/${siteName}/manage/settings`,
            startsWith: true,
          },
        ]
      : []),
    ...(showAllManageMenus && siteType === 'community'
      ? [
          {
            label: '가입',
            href: `/${siteName}/manage/join`,
            startsWith: true,
          },
        ]
      : []),
    ...(showAllManageMenus
      ? [
          {
            label: siteType === 'blog' ? '팀원' : '멤버',
            href: siteType === 'blog' ? `/${siteName}/manage/team` : `/${siteName}/manage/members`,
            startsWith: true,
          },
        ]
      : []),
    {
      label: '콘텐츠',
      href: `/${siteName}/manage/contents`,
      startsWith: true,
    },
    ...(showAllManageMenus && siteType === 'blog'
      ? [{ label: '추천 포스팅', href: `/${siteName}/manage/recommended-posts`, startsWith: true }]
      : []),
    // 공지: 1인 블로그 운영자 전용 (전체 관리자 제외)
    ...(siteType === 'blog' && blogType !== 'team' && siteRole === 'owner'
      ? [{ label: '공지', href: `/${siteName}/manage/notice`, startsWith: true }]
      : []),
    ...(isSiteStaff ? [{ label: '가이드라인', href: `/${siteName}/manage/guidelines`, startsWith: true }] : []),
    ...(showAllManageMenus
      ? [{ label: '단어차단 필터링', href: `/${siteName}/manage/denywords`, startsWith: true }]
      : []),
    ...(showAllManageMenus ? [{ label: '이모티콘', href: `/${siteName}/manage/emoticons`, startsWith: true }] : []),
    ...(isBlogOwner ? [{ label: '광고', href: `/${siteName}/manage/ads`, startsWith: true }] : []),
    ...(showAllManageMenus && siteType === 'blog' && blogType !== 'team'
      ? [{ label: '커뮤니티', href: `/${siteName}/manage/community-on-blog/posts`, startsWith: true }]
      : []),
    ...(showAllManageMenus && siteType === 'community'
      ? [
          {
            label: '비공개 게시판',
            href: `/${siteName}/manage/private`,
            startsWith: true,
          },
        ]
      : []),
    ...(showAllManageMenus
      ? [
          {
            label: '신고',
            href: `/${siteName}/manage/reports`,
            startsWith: true,
          },
          {
            label: '디자인',
            href: `/${siteName}/manage/design`,
            startsWith: true,
          },
          {
            label: '결제',
            href: `/${siteName}/manage/payments`,
            startsWith: true,
          },
          {
            label: '통계',
            href: `/${siteName}/manage/stats`,
            startsWith: true,
          },
        ]
      : []),
  ];

  const homeHref = `/${siteName}/manage`;
  const isHomeCurrent = pathname === homeHref;

  return (
    <div className={styles.navigationbar}>
      <nav>
        <ol>
          <li className={isHomeCurrent ? styles.current : undefined} aria-current={isHomeCurrent ? 'page' : false}>
            <Anchor href={homeHref}>
              <span>홈</span>
              <i />
            </Anchor>
          </li>
          {navItems.map((item) => {
            const isCurrent = isCurrentPath(pathname, item);
            return (
              <li key={item.href} className={isCurrent ? styles.current : undefined}>
                <Anchor href={item.href} aria-current={isCurrent ? 'page' : undefined}>
                  <span>{item.label}</span>
                  <i />
                </Anchor>
              </li>
            );
          })}
        </ol>
      </nav>
    </div>
  );
}
