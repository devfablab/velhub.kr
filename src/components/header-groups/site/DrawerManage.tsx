import AddReactionOutlinedIcon from '@mui/icons-material/AddReactionOutlined';
import ArticleOutlinedIcon from '@mui/icons-material/ArticleOutlined';
import BlockOutlinedIcon from '@mui/icons-material/BlockOutlined';
import CampaignOutlinedIcon from '@mui/icons-material/CampaignOutlined';
import ContactsOutlinedIcon from '@mui/icons-material/ContactsOutlined';
import DashboardOutlinedIcon from '@mui/icons-material/DashboardOutlined';
import DesignServicesOutlinedIcon from '@mui/icons-material/DesignServicesOutlined';
import FormatListNumberedRoundedIcon from '@mui/icons-material/FormatListNumberedRounded';
import InterestsRoundedIcon from '@mui/icons-material/InterestsRounded';
import ListOutlinedIcon from '@mui/icons-material/ListOutlined';
import ManageAccountsOutlinedIcon from '@mui/icons-material/ManageAccountsOutlined';
import NotificationsActiveOutlinedIcon from '@mui/icons-material/NotificationsActiveOutlined';
import QueryStatsOutlinedIcon from '@mui/icons-material/QueryStatsOutlined';
import RecommendOutlinedIcon from '@mui/icons-material/RecommendOutlined';
import RememberMeOutlinedIcon from '@mui/icons-material/RememberMeOutlined';
import ReportOutlinedIcon from '@mui/icons-material/ReportOutlined';
import SellOutlinedIcon from '@mui/icons-material/SellOutlined';
import MenuItem from '@mui/material/MenuItem';
import Anchor from '@/components/Anchor';

type SiteType = 'blog' | 'community';

type Props = {
  siteName: string;
  siteType: SiteType | null;
  blogType?: string | null;
  siteRole: string | null;
  globalRole: string | null;
  onClose: () => void;
};

function canAccessAllManageMenus(siteType: SiteType | null, siteRole: string | null, globalRole: string | null) {
  if (globalRole === 'admin') {
    return true;
  }

  if (siteType === 'blog') {
    return siteRole === 'owner' || siteRole === 'manager';
  }

  if (siteType === 'community') {
    return siteRole === 'owner' || siteRole === 'community-manager';
  }

  return false;
}

function canAccessGuidelines(siteType: SiteType | null, siteRole: string | null, globalRole: string | null) {
  if (globalRole === 'admin') {
    return true;
  }

  if (siteType === 'blog') {
    return siteRole === 'owner' || siteRole === 'manager';
  }

  return (
    siteRole === 'owner' ||
    siteRole === 'community-manager' ||
    siteRole === 'board-manager' ||
    siteRole === 'board-general-manager' ||
    siteRole === 'board-assistant-manager'
  );
}

export default function DrawerManage({ siteName, siteType, blogType, siteRole, globalRole, onClose }: Props) {
  const showAllManageMenus = canAccessAllManageMenus(siteType, siteRole, globalRole);
  const showGuidelinesMenu = canAccessGuidelines(siteType, siteRole, globalRole);
  const isBlogOwner = siteType === 'blog' && (siteRole === 'owner' || globalRole === 'admin');

  return (
    <>
      <MenuItem onClick={onClose}>
        <Anchor href={`/${siteName}/manage`}>
          <DashboardOutlinedIcon fontSize="small" />
          <span>관리 홈</span>
        </Anchor>
      </MenuItem>

      {showAllManageMenus ? (
        <MenuItem onClick={onClose}>
          <Anchor href={`/${siteName}/manage/settings`}>
            {siteType === 'blog' ? <ArticleOutlinedIcon fontSize="small" /> : <InterestsRoundedIcon fontSize="small" />}
            <span>{siteType === 'blog' ? '블로그 정보' : '커뮤니티 정보'}</span>
          </Anchor>
        </MenuItem>
      ) : null}

      {showAllManageMenus && siteType === 'community' ? (
        <MenuItem onClick={onClose}>
          <Anchor href={`/${siteName}/manage/join`}>
            <ContactsOutlinedIcon fontSize="small" />
            <span>가입</span>
          </Anchor>
        </MenuItem>
      ) : null}

      {showAllManageMenus ? (
        <MenuItem onClick={onClose}>
          <Anchor href={siteType === 'blog' ? `/${siteName}/manage/team` : `/${siteName}/manage/members`}>
            {siteType === 'blog' ? (
              <RememberMeOutlinedIcon fontSize="small" />
            ) : (
              <ManageAccountsOutlinedIcon fontSize="small" />
            )}
            <span>{siteType === 'blog' ? '팀원' : '멤버'}</span>
          </Anchor>
        </MenuItem>
      ) : null}

      <MenuItem onClick={onClose}>
        <Anchor href={`/${siteName}/manage/contents/posts`}>
          <ListOutlinedIcon fontSize="small" />
          <span>콘텐츠</span>
        </Anchor>
      </MenuItem>

      {showAllManageMenus && siteType === 'blog' ? (
        <MenuItem onClick={onClose}>
          <Anchor href={`/${siteName}/manage/recommended-posts`}>
            <RecommendOutlinedIcon fontSize="small" />
            <span>추천 포스팅</span>
          </Anchor>
        </MenuItem>
      ) : null}

      {/* 공지: 1인 블로그 운영자 전용 (전체 관리자 제외) */}
      {siteType === 'blog' && blogType !== 'team' && siteRole === 'owner' ? (
        <MenuItem onClick={onClose}>
          <Anchor href={`/${siteName}/manage/notice`}>
            <NotificationsActiveOutlinedIcon fontSize="small" />
            <span>공지</span>
          </Anchor>
        </MenuItem>
      ) : null}

      {showGuidelinesMenu ? (
        <MenuItem onClick={onClose}>
          <Anchor href={`/${siteName}/manage/guidelines`}>
            <FormatListNumberedRoundedIcon fontSize="small" />
            <span>가이드라인</span>
          </Anchor>
        </MenuItem>
      ) : null}

      {showAllManageMenus ? (
        <MenuItem onClick={onClose}>
          <Anchor href={`/${siteName}/manage/denywords`}>
            <BlockOutlinedIcon fontSize="small" />
            <span>단어차단 필터링</span>
          </Anchor>
        </MenuItem>
      ) : null}

      {showAllManageMenus ? (
        <MenuItem onClick={onClose}>
          <Anchor href={`/${siteName}/manage/emoticons`}>
            <AddReactionOutlinedIcon fontSize="small" />
            <span>이모티콘</span>
          </Anchor>
        </MenuItem>
      ) : null}

      {isBlogOwner ? (
        <MenuItem onClick={onClose}>
          <Anchor href={`/${siteName}/manage/ads`}>
            <CampaignOutlinedIcon fontSize="small" />
            <span>광고</span>
          </Anchor>
        </MenuItem>
      ) : null}

      {showAllManageMenus && siteType === 'blog' && blogType !== 'team' ? (
        <MenuItem onClick={onClose}>
          <Anchor href={`/${siteName}/manage/community-on-blog/posts`}>
            <InterestsRoundedIcon fontSize="small" />
            <span>커뮤니티</span>
          </Anchor>
        </MenuItem>
      ) : null}

      {showAllManageMenus && siteType === 'community' ? (
        <MenuItem onClick={onClose}>
          <Anchor href={`/${siteName}/manage/private`}>
            <ArticleOutlinedIcon fontSize="small" />
            <span>비공개 게시판</span>
          </Anchor>
        </MenuItem>
      ) : null}

      {showAllManageMenus ? (
        <>
          <MenuItem onClick={onClose}>
            <Anchor href={`/${siteName}/manage/reports`}>
              <ReportOutlinedIcon fontSize="small" />
              <span>신고</span>
            </Anchor>
          </MenuItem>

          <MenuItem onClick={onClose}>
            <Anchor
              href={
                siteType === 'blog'
                  ? `/${siteName}/manage/design/blog/fonts`
                  : `/${siteName}/manage/design/community/home`
              }
            >
              <DesignServicesOutlinedIcon fontSize="small" />
              <span>디자인</span>
            </Anchor>
          </MenuItem>

          <MenuItem onClick={onClose}>
            <Anchor href={`/${siteName}/manage/payments`}>
              <SellOutlinedIcon fontSize="small" />
              <span>결제</span>
            </Anchor>
          </MenuItem>

          <MenuItem onClick={onClose}>
            <Anchor href={`/${siteName}/manage/stats`}>
              <QueryStatsOutlinedIcon fontSize="small" />
              <span>통계</span>
            </Anchor>
          </MenuItem>
        </>
      ) : null}
    </>
  );
}
