'use client';

import { usePathname } from 'next/navigation';
import Anchor from '@/components/Anchor';
import MoreMenu from '@/components/buttons/MoreMenu';
import { useSiteHeader } from '@/app/(site)/[siteName]/SiteHeaderContext';
import { useSiteInitialData } from '@/app/(site)/[siteName]/SiteInitialDataContext';
import styles from '@/app/header.module.sass';

type Props = {
  siteName: string;
  isBlog: boolean;
};

type MenuRow = {
  id: string;
  board_type: string;
  board_label: string;
  slug: string;
  display_label: string;
  sort_order: number;
  is_renameable: boolean;
};

function getMenuHref(siteName: string, menu: MenuRow) {
  return `/${siteName}/${menu.slug}`;
}

function isCurrentPath(pathname: string, href: string) {
  return pathname === href || pathname.startsWith(`${href}/`);
}

export default function NavMenu({ siteName, isBlog }: Props) {
  const pathname = usePathname();
  const initialData = useSiteInitialData();
  const siteHeader = useSiteHeader();

  const menus = (initialData?.siteMenus ?? []) as MenuRow[];
  const privateBoardLabel = isBlog ? '' : (initialData?.privateBoardLabel ?? '');
  const hasCategories = isBlog && initialData?.hasCategories === true;
  const hasSeries = initialData?.hasSeries === true;
  const hasShopping = isBlog && initialData?.hasShopping === true;
  const hasBlogCommunity = isBlog && initialData?.hasBlogCommunity === true;
  const noticeLabel = isBlog ? (initialData?.noticeLabel ?? '') : '';

  const homeHref = `/${siteName}`;
  const isHomeCurrent = pathname === homeHref;

  const allHref = `/${siteName}/board`;
  const isAllHrefCurrent = pathname === allHref || pathname.startsWith(`${allHref}/`);
  const hasCommunityBoard = menus.some((menu) => menu.board_type !== 'page');
  const privateBoardHref = `/${siteName}/private`;
  const isPrivateBoardCurrent = isCurrentPath(pathname, privateBoardHref);

  const infoHref = `/${siteName}/info-blog`;
  const isInfoBlogHrefCurrent = pathname === infoHref;

  const categoryHref = `/${siteName}/c`;
  const isCategoryHrefCurrent = pathname === categoryHref || pathname.startsWith(`${categoryHref}/`);

  const seriesHref = `/${siteName}/s`;
  const shoppingHref = `/${siteName}/shopping`;
  const blogCommunityHref = `/${siteName}/community-on-blog`;
  const blogCommunityLabel = `${siteHeader?.siteLabel || siteName} 커뮤니티`;
  const isBlogCommunityCurrent = isCurrentPath(pathname, blogCommunityHref);
  const isSeriesHrefCurrent = pathname === seriesHref || pathname.startsWith(`${seriesHref}/`);
  const isShoppingHrefCurrent = isCurrentPath(pathname, shoppingHref);
  const noticeHref = `/${siteName}/notice`;
  const isNoticeCurrent = isCurrentPath(pathname, noticeHref);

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

          {isBlog ? (
            <>
              <li
                className={isInfoBlogHrefCurrent ? styles.current : undefined}
                aria-current={isInfoBlogHrefCurrent ? 'page' : false}
              >
                <Anchor href={infoHref}>
                  <span>블로그 소개</span>
                  <i />
                </Anchor>
              </li>
              {hasCategories ? (
                <li
                  className={isCategoryHrefCurrent ? styles.current : undefined}
                  aria-current={isCategoryHrefCurrent ? 'page' : false}
                >
                  <Anchor href={categoryHref}>
                    <span>카테고리</span>
                    <i />
                  </Anchor>
                </li>
              ) : null}
              {hasSeries ? (
                <li
                  className={isSeriesHrefCurrent ? styles.current : undefined}
                  aria-current={isSeriesHrefCurrent ? 'page' : false}
                >
                  <Anchor href={seriesHref}>
                    <span>연재</span>
                    <i />
                  </Anchor>
                </li>
              ) : null}
            </>
          ) : hasCommunityBoard ? (
            <>
              {hasSeries ? (
                <li
                  className={isSeriesHrefCurrent ? styles.current : undefined}
                  aria-current={isSeriesHrefCurrent ? 'page' : false}
                >
                  <Anchor href={seriesHref}>
                    <span>연재</span>
                    <i />
                  </Anchor>
                </li>
              ) : null}
              <li
                className={isAllHrefCurrent ? styles.current : undefined}
                aria-current={isAllHrefCurrent ? 'page' : false}
              >
                <Anchor href={allHref}>
                  <span>게시판</span>
                  <i />
                </Anchor>
              </li>
            </>
          ) : null}

          {menus.map((menu) => {
            const href = getMenuHref(siteName, menu);
            const isCurrent = isCurrentPath(pathname, href);

            return (
              <li
                key={menu.id}
                className={isCurrent ? styles.current : undefined}
                aria-current={isCurrent ? 'page' : false}
              >
                <Anchor href={href}>
                  <span>{menu.display_label}</span>
                  <i />
                </Anchor>
              </li>
            );
          })}
          {hasShopping ? (
            <li
              className={isShoppingHrefCurrent ? styles.current : undefined}
              aria-current={isShoppingHrefCurrent ? 'page' : false}
            >
              <Anchor href={shoppingHref}>
                <span>쇼핑</span>
                <i />
              </Anchor>
            </li>
          ) : null}
          {noticeLabel ? (
            <li
              className={isNoticeCurrent ? styles.current : undefined}
              aria-current={isNoticeCurrent ? 'page' : false}
            >
              <Anchor href={noticeHref}>
                <span>{noticeLabel}</span>
                <i />
              </Anchor>
            </li>
          ) : null}
          {isBlog && menus.some((menu) => menu.board_type === 'blog') && hasBlogCommunity ? (
            <li
              className={isBlogCommunityCurrent ? styles.current : undefined}
              aria-current={isBlogCommunityCurrent ? 'page' : false}
            >
              <Anchor href={blogCommunityHref}>
                <span>{blogCommunityLabel}</span>
                <i />
              </Anchor>
            </li>
          ) : null}
          {!isBlog && privateBoardLabel ? (
            <li
              className={isPrivateBoardCurrent ? styles.current : undefined}
              aria-current={isPrivateBoardCurrent ? 'page' : false}
            >
              <Anchor href={privateBoardHref}>
                <span>{privateBoardLabel}</span>
                <i />
              </Anchor>
            </li>
          ) : null}
          <li>
            <MoreMenu targetType="site" siteName={siteName} />
          </li>
        </ol>
      </nav>
    </div>
  );
}
