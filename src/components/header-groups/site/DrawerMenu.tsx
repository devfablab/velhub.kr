'use client';

import CategoryOutlinedIcon from '@mui/icons-material/CategoryOutlined';
import CollectionsOutlinedIcon from '@mui/icons-material/CollectionsOutlined';
import DescriptionOutlinedIcon from '@mui/icons-material/DescriptionOutlined';
import DynamicFeedOutlinedIcon from '@mui/icons-material/DynamicFeedOutlined';
import FormatListNumberedOutlinedIcon from '@mui/icons-material/FormatListNumberedOutlined';
import InterestsRoundedIcon from '@mui/icons-material/InterestsRounded';
import LibraryBooksOutlinedIcon from '@mui/icons-material/LibraryBooksOutlined';
import LightOutlinedIcon from '@mui/icons-material/LightOutlined';
import ListAltOutlinedIcon from '@mui/icons-material/ListAltOutlined';
import LockOutlinedIcon from '@mui/icons-material/LockOutlined';
import MenuBookRoundedIcon from '@mui/icons-material/MenuBookRounded';
import NotificationsActiveOutlinedIcon from '@mui/icons-material/NotificationsActiveOutlined';
import OndemandVideoOutlinedIcon from '@mui/icons-material/OndemandVideoOutlined';
import ShoppingBagOutlinedIcon from '@mui/icons-material/ShoppingBagOutlined';
import WysiwygOutlinedIcon from '@mui/icons-material/WysiwygOutlined';
import { MenuItem } from '@mui/material';
import Anchor from '@/components/Anchor';
import { useSiteHeader } from '@/app/(site)/[siteName]/SiteHeaderContext';
import { useSiteInitialData } from '@/app/(site)/[siteName]/SiteInitialDataContext';

type Props = {
  siteName: string;
  isBlog: boolean;
  onClose: () => void;
};

type BoardType = 'blog' | 'page' | 'basic' | 'gallery' | 'youtube' | 'feed';

type MenuRow = {
  id: string;
  board_type: BoardType;
  board_label: string;
  slug: string;
  display_label: string;
  sort_order: number;
  is_renameable: boolean;
};

type BoardItem = {
  id: string;
  board_key: string;
  board_label: string;
  board_type: BoardType;
  is_active: boolean;
};

function getMenuHref(siteName: string, menu: MenuRow) {
  return `/${siteName}/${menu.slug}`;
}

function renderBoardTypeIcon(boardType: BoardItem['board_type']) {
  if (boardType === 'gallery') {
    return <CollectionsOutlinedIcon sx={{ width: 20, height: 20 }} />;
  }

  if (boardType === 'youtube') {
    return <OndemandVideoOutlinedIcon sx={{ width: 20, height: 20 }} />;
  }

  if (boardType === 'feed') {
    return <DynamicFeedOutlinedIcon sx={{ width: 20, height: 20 }} />;
  }

  if (boardType === 'basic') {
    return <FormatListNumberedOutlinedIcon sx={{ width: 20, height: 20 }} />;
  }

  if (boardType === 'blog') {
    return <WysiwygOutlinedIcon sx={{ width: 20, height: 20 }} />;
  }

  return <DescriptionOutlinedIcon sx={{ width: 20, height: 20 }} />;
}

export default function DrawerMenu({ siteName, isBlog, onClose }: Props) {
  const initialData = useSiteInitialData();
  const siteHeader = useSiteHeader();
  const menus = (initialData?.siteMenus ?? []) as MenuRow[];
  const privateBoardLabel = isBlog ? '' : (initialData?.privateBoardLabel ?? '');
  const hasCategories = isBlog && initialData?.hasCategories === true;
  const hasSeries = initialData?.hasSeries === true;
  const hasShopping = isBlog && initialData?.hasShopping === true;
  const hasBlogCommunity = isBlog && initialData?.hasBlogCommunity === true;
  const noticeLabel = isBlog ? (initialData?.noticeLabel ?? '') : '';

  const allHref = `/${siteName}/board`;
  const hasCommunityBoard = menus.some((menu) => menu.board_type !== 'page');
  const infoHref = `/${siteName}/info-blog`;
  const categoryHref = `/${siteName}/c`;
  const seriesHref = `/${siteName}/s`;
  const blogCommunityLabel = `${siteHeader?.siteLabel || siteName} 커뮤니티`;

  return (
    <>
      <MenuItem onClick={onClose}>
        <Anchor href={`/${siteName}`}>
          {isBlog ? <MenuBookRoundedIcon fontSize="small" /> : <InterestsRoundedIcon fontSize="small" />}
          <span>{isBlog ? '블로그' : '커뮤니티'} 홈</span>
        </Anchor>
      </MenuItem>

      {isBlog ? (
        <>
          <MenuItem onClick={onClose}>
            <Anchor href={infoHref}>
              <LightOutlinedIcon fontSize="small" />
              <span>블로그 소개</span>
            </Anchor>
          </MenuItem>
          {hasCategories ? (
            <MenuItem onClick={onClose}>
              <Anchor href={categoryHref}>
                <CategoryOutlinedIcon fontSize="small" />
                <span>카테고리</span>
              </Anchor>
            </MenuItem>
          ) : null}
          {hasSeries ? (
            <MenuItem onClick={onClose}>
              <Anchor href={seriesHref}>
                <LibraryBooksOutlinedIcon fontSize="small" />
                <span>연재</span>
              </Anchor>
            </MenuItem>
          ) : null}
        </>
      ) : hasCommunityBoard ? (
        <>
          {hasSeries ? (
            <MenuItem onClick={onClose}>
              <Anchor href={seriesHref}>
                <LibraryBooksOutlinedIcon fontSize="small" />
                <span>연재</span>
              </Anchor>
            </MenuItem>
          ) : null}
          <MenuItem onClick={onClose}>
            <Anchor href={allHref}>
              <ListAltOutlinedIcon fontSize="small" />
              <span>게시판</span>
            </Anchor>
          </MenuItem>
        </>
      ) : null}

      {menus.map((menu) => {
        const href = getMenuHref(siteName, menu);

        return (
          <MenuItem onClick={onClose} key={menu.id}>
            <Anchor href={href}>
              {renderBoardTypeIcon(menu.board_type)}
              <span>{menu.display_label}</span>
            </Anchor>
          </MenuItem>
        );
      })}
      {hasShopping ? (
        <MenuItem onClick={onClose}>
          <Anchor href={`/${siteName}/shopping`}>
            <ShoppingBagOutlinedIcon fontSize="small" />
            <span>쇼핑</span>
          </Anchor>
        </MenuItem>
      ) : null}
      {noticeLabel ? (
        <MenuItem onClick={onClose}>
          <Anchor href={`/${siteName}/notice`}>
            <NotificationsActiveOutlinedIcon fontSize="small" />
            <span>{noticeLabel}</span>
          </Anchor>
        </MenuItem>
      ) : null}
      {isBlog && menus.some((menu) => menu.board_type === 'blog') && hasBlogCommunity ? (
        <MenuItem onClick={onClose}>
          <Anchor href={`/${siteName}/community-on-blog`}>
            <InterestsRoundedIcon fontSize="small" />
            <span>{blogCommunityLabel}</span>
          </Anchor>
        </MenuItem>
      ) : null}
      {!isBlog && privateBoardLabel ? (
        <MenuItem onClick={onClose}>
          <Anchor href={`/${siteName}/private`}>
            <LockOutlinedIcon fontSize="small" />
            <span>{privateBoardLabel}</span>
          </Anchor>
        </MenuItem>
      ) : null}
    </>
  );
}
