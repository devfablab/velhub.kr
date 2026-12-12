/* eslint-disable react-hooks/set-state-in-effect */
'use client';

import { useEffect, useState } from 'react';
import { useParams, usePathname } from 'next/navigation';
import ArrowBackIosNewRoundedIcon from '@mui/icons-material/ArrowBackIosNewRounded';
import CheckOutlinedIcon from '@mui/icons-material/CheckOutlined';
import CloseRoundedIcon from '@mui/icons-material/CloseRounded';
import DarkModeIcon from '@mui/icons-material/DarkMode';
import DarkModeOutlinedIcon from '@mui/icons-material/DarkModeOutlined';
import HomeOutlinedIcon from '@mui/icons-material/HomeOutlined';
import HubOutlinedIcon from '@mui/icons-material/HubOutlined';
import InterestsOutlinedIcon from '@mui/icons-material/InterestsOutlined';
import LightModeIcon from '@mui/icons-material/LightMode';
import LightModeOutlinedIcon from '@mui/icons-material/LightModeOutlined';
import LoginOutlinedIcon from '@mui/icons-material/LoginOutlined';
import LogoutOutlinedIcon from '@mui/icons-material/LogoutOutlined';
import MenuBookRoundedIcon from '@mui/icons-material/MenuBookRounded';
import MenuRoundedIcon from '@mui/icons-material/MenuRounded';
import MoreHorizRoundedIcon from '@mui/icons-material/MoreHorizRounded';
import SearchOutlinedIcon from '@mui/icons-material/SearchOutlined';
import SettingsBrightnessIcon from '@mui/icons-material/SettingsBrightness';
import SettingsBrightnessOutlinedIcon from '@mui/icons-material/SettingsBrightnessOutlined';
import SettingsOutlinedIcon from '@mui/icons-material/SettingsOutlined';
import {
  Box,
  Drawer,
  IconButton,
  List,
  ListItemIcon,
  ListItemText,
  ListSubheader,
  MenuItem,
  Tooltip,
  useMediaQuery,
  useTheme,
} from '@mui/material';
import { logoutCurrentProfile } from '@/lib/auth/profileSwitch';
import { maskEmail, normalizeText } from '@/lib/utils';
import Anchor from '@/components/Anchor';
import { useAuthState } from '@/components/auth/AuthStateProvider';
import ProfileSwitcher from '@/components/auth/ProfileSwitcher';
import MoreMenu from '@/components/buttons/MoreMenu';
import NotificationButton from '@/components/buttons/NotificationButton';
import AppIconAvatar from '@/components/customUI/AppIconAvatar';
import Avatar from '@/components/customUI/Avatar';
import BlogSearch from '@/components/header-groups/site/BlogSearch';
import CommunitySearch from '@/components/header-groups/site/CommunitySearch';
import DrawerManage from '@/components/header-groups/site/DrawerManage';
import DrawerMenu from '@/components/header-groups/site/DrawerMenu';
import DrawerPayments from '@/components/header-groups/site/DrawerPayments';
import OptimizedImage, { getHeightBasedSizes } from '@/components/OptimizedImage';
import { useSiteHeader } from './SiteHeaderContext';
import { type ThemeMode, useThemeMode } from '@/app/themeProvider';
import styles from '@/app/header.module.sass';

type ContainerProps = {
  pageTitle?: string;
  pageBack?: string;
  pageFin?: boolean;
  children: React.ReactNode;
};

type SiteType = 'blog' | 'community';

type UserProfile = {
  name: string | null;
  email: string | null;
  avatarUrl: string | null;
  isLoggedIn: boolean;
  globalRole: string | null;
  siteRole: string | null;
  siteRoleLabels: string[];
  nickname: string | null;
  isApproval: boolean | null;
  invite: boolean;
  join: boolean;
  isAuthor?: boolean;
  creatorHandleName?: string | null;
  userHandleName?: string | null;
  hasAffettoMyPosts?: boolean;
};

type BlogFontSettings = {
  subjectFontFamily: string | null;
  subjectLetterSpacing: number | null;
  subjectLineHeight: number | null;
  descriptionFontFamily: string | null;
  descriptionLetterSpacing: number | null;
  descriptionLineHeight: number | null;
  descriptionFontSize: number | null;
  descriptionMargin: number | null;
};

const DEFAULT_BLOG_FONT_SETTINGS = {
  subjectFontFamily: 'neo',
  subjectLetterSpacing: -0.005,
  subjectLineHeight: 1.5,
  descriptionFontFamily: 'pre',
  descriptionLetterSpacing: -0.005,
  descriptionLineHeight: 1.5,
  descriptionFontSize: 14,
  descriptionMargin: 16,
};

function getBlogFontFamily(value: string | null) {
  if (value === 'neo') {
    return 'var(--neo)';
  }

  if (value === 'pre') {
    return 'var(--pre)';
  }

  if (value === 'sans') {
    return 'var(--sans)';
  }

  if (value === 'serif') {
    return 'var(--serif)';
  }

  if (value === 'ham') {
    return 'var(--ham)';
  }

  return '';
}

function setCssVariable(name: string, value: string | number | null) {
  if (value === null || value === '') {
    document.documentElement.style.removeProperty(name);
    return;
  }

  document.documentElement.style.setProperty(name, String(value));
}

function clearBlogFontSettings() {
  document.documentElement.removeAttribute('data-site-type');
  setCssVariable('--blog-subject-font-family', getBlogFontFamily(DEFAULT_BLOG_FONT_SETTINGS.subjectFontFamily));
  setCssVariable('--blog-subject-letter-spacing', `${DEFAULT_BLOG_FONT_SETTINGS.subjectLetterSpacing}em`);
  setCssVariable('--blog-subject-line-height', DEFAULT_BLOG_FONT_SETTINGS.subjectLineHeight);
  setCssVariable('--blog-description-font-family', getBlogFontFamily(DEFAULT_BLOG_FONT_SETTINGS.descriptionFontFamily));
  setCssVariable('--blog-description-letter-spacing', `${DEFAULT_BLOG_FONT_SETTINGS.descriptionLetterSpacing}em`);
  setCssVariable('--blog-description-line-height', DEFAULT_BLOG_FONT_SETTINGS.descriptionLineHeight);
  setCssVariable('--blog-description-font-size', `${DEFAULT_BLOG_FONT_SETTINGS.descriptionFontSize}px`);
  setCssVariable('--blog-description-margin', `${DEFAULT_BLOG_FONT_SETTINGS.descriptionMargin}px`);
}

function applyBlogFontSettings(siteType: SiteType | null, blogFontSettings: BlogFontSettings | null) {
  if (siteType !== 'blog') {
    clearBlogFontSettings();
    return;
  }

  document.documentElement.setAttribute('data-site-type', 'blog');

  setCssVariable(
    '--blog-subject-font-family',
    getBlogFontFamily(blogFontSettings?.subjectFontFamily ?? DEFAULT_BLOG_FONT_SETTINGS.subjectFontFamily),
  );
  setCssVariable(
    '--blog-subject-letter-spacing',
    `${blogFontSettings?.subjectLetterSpacing ?? DEFAULT_BLOG_FONT_SETTINGS.subjectLetterSpacing}em`,
  );
  setCssVariable(
    '--blog-subject-line-height',
    blogFontSettings?.subjectLineHeight ?? DEFAULT_BLOG_FONT_SETTINGS.subjectLineHeight,
  );

  setCssVariable(
    '--blog-description-font-family',
    getBlogFontFamily(blogFontSettings?.descriptionFontFamily ?? DEFAULT_BLOG_FONT_SETTINGS.descriptionFontFamily),
  );
  setCssVariable(
    '--blog-description-letter-spacing',
    `${blogFontSettings?.descriptionLetterSpacing ?? DEFAULT_BLOG_FONT_SETTINGS.descriptionLetterSpacing}em`,
  );
  setCssVariable(
    '--blog-description-line-height',
    blogFontSettings?.descriptionLineHeight ?? DEFAULT_BLOG_FONT_SETTINGS.descriptionLineHeight,
  );
  setCssVariable(
    '--blog-description-font-size',
    `${blogFontSettings?.descriptionFontSize ?? DEFAULT_BLOG_FONT_SETTINGS.descriptionFontSize}px`,
  );
  setCssVariable(
    '--blog-description-margin',
    `${blogFontSettings?.descriptionMargin ?? DEFAULT_BLOG_FONT_SETTINGS.descriptionMargin}px`,
  );
}

const THEME_MODE_STORAGE_KEY = 'velhub-theme-mode';

function isStaffRole(role: string | null) {
  return (
    role === 'owner' ||
    role === 'manager' ||
    role === 'community-manager' ||
    role === 'board-manager' ||
    role === 'board-general-manager' ||
    role === 'board-assistant-manager'
  );
}

function isThemeMode(value: unknown): value is ThemeMode {
  return value === 'light' || value === 'system' || value === 'dark';
}

function getStoredThemeMode() {
  if (typeof window === 'undefined') {
    return 'system' as ThemeMode;
  }

  const storedThemeMode = window.localStorage.getItem(THEME_MODE_STORAGE_KEY);

  if (isThemeMode(storedThemeMode)) {
    return storedThemeMode;
  }

  return 'system' as ThemeMode;
}

function getResolvedThemeMode(themeMode: ThemeMode) {
  if (themeMode === 'light' || themeMode === 'dark') {
    return themeMode;
  }

  return window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
}

function applyThemeMode(themeMode: ThemeMode) {
  document.documentElement.setAttribute('data-theme', `yellow-${getResolvedThemeMode(themeMode)}`);
}

function applyColorSet(themeType: string) {
  document.documentElement.setAttribute('data-colorset', themeType);
}

export default function Container({ pageTitle, pageBack, pageFin, children }: ContainerProps) {
  const params = useParams();
  const pathname = usePathname();
  const siteName = normalizeText(params.siteName);

  const theme = useTheme();
  const isNotMobile = useMediaQuery(theme.breakpoints.up('lg'));
  const isMobile = !isNotMobile;

  const { isAuthenticated, isReady } = useAuthState();
  const { themeMode, setThemeMode } = useThemeMode();
  const initialHeader = useSiteHeader();
  const profileLogoUrl = initialHeader?.profileLogoUrl ?? null;
  const profileLogoWidth = initialHeader?.profileLogoWidth ?? null;
  const profileLogoHeight = initialHeader?.profileLogoHeight ?? null;
  const siteLabel = initialHeader?.siteLabel || initialHeader?.siteName || '';
  const profilePictureUrl = initialHeader?.profilePictureUrl ?? null;
  const [isThemeModeDrawerOpen, setIsThemeModeDrawerOpen] = useState(false);

  const [isMounted, setIsMounted] = useState(false);
  const [isProfileDrawerOpen, setIsProfileDrawerOpen] = useState(false);
  const siteType: SiteType | null = initialHeader?.siteType ?? null;
  const isAdult = initialHeader?.isAdult === true;
  const userProfile: UserProfile = {
    name: initialHeader?.userName ?? null,
    email: initialHeader?.email ?? null,
    avatarUrl: initialHeader?.avatar ?? null,
    isLoggedIn: initialHeader?.isLoggedIn ?? false,
    globalRole: initialHeader?.globalRole ?? null,
    siteRole: initialHeader?.siteRole ?? null,
    siteRoleLabels: initialHeader?.siteRoleLabels ?? [],
    nickname: initialHeader?.nickname ?? null,
    isApproval: initialHeader?.isApproval ?? null,
    invite: initialHeader?.invite ?? false,
    join: initialHeader?.join ?? false,
    isAuthor: initialHeader?.isAuthor ?? false,
    creatorHandleName: initialHeader?.creatorHandleName ?? null,
    userHandleName: initialHeader?.userHandleName ?? null,
    hasAffettoMyPosts: initialHeader?.hasAffettoMyPosts ?? false,
  };
  const isLoggedIn = userProfile.isLoggedIn && isAuthenticated;

  const [isSearchDrawerOpen, setIsSearchDrawerOpen] = useState(false);

  useEffect(() => {
    setThemeMode(getStoredThemeMode());
    setIsMounted(true);
  }, [setThemeMode]);

  useEffect(() => {
    if (!isMounted) {
      return;
    }

    applyThemeMode(themeMode);

    const mediaQueryList = window.matchMedia('(prefers-color-scheme: dark)');

    function handleSystemThemeModeChange() {
      if (themeMode === 'system') {
        applyThemeMode('system');
      }
    }

    mediaQueryList.addEventListener('change', handleSystemThemeModeChange);

    return () => {
      mediaQueryList.removeEventListener('change', handleSystemThemeModeChange);
    };
  }, [isMounted, themeMode]);

  useEffect(() => {
    if (initialHeader) {
      applyColorSet(initialHeader.themeType);
      applyBlogFontSettings(initialHeader.siteType, initialHeader.blogFontSettings);
    } else {
      clearBlogFontSettings();
    }
  }, [initialHeader]);

  function renderThemeModeIcon() {
    if (themeMode === 'light') {
      return <LightModeIcon />;
    }

    if (themeMode === 'dark') {
      return <DarkModeIcon />;
    }

    return <SettingsBrightnessIcon />;
  }

  function handleOpenProfileDrawer() {
    setIsProfileDrawerOpen(true);
  }

  function handleOpenThemeModeMenu() {
    setIsThemeModeDrawerOpen(true);
  }

  function handleCloseThemeModeDrawer() {
    setIsThemeModeDrawerOpen(false);
  }

  function handleSelectThemeMode(nextThemeMode: ThemeMode) {
    window.localStorage.setItem(THEME_MODE_STORAGE_KEY, nextThemeMode);
    setThemeMode(nextThemeMode);
    applyThemeMode(nextThemeMode);
    handleCloseThemeModeDrawer();
  }

  function handleCloseProfileDrawer() {
    setIsProfileDrawerOpen(false);
  }

  function handleOpenSearchDrawer() {
    setIsSearchDrawerOpen(true);
  }

  function handleCloseSearchDrawer() {
    setIsSearchDrawerOpen(false);
  }

  async function handleLogout() {
    handleCloseProfileDrawer();

    try {
      await logoutCurrentProfile('/');
    } catch {
      return;
    }
  }

  const home = pathname === `/${siteName}` ? true : false;
  const isSearchResult = !pageFin && pageBack === pathname;

  const isSiteStaff = isStaffRole(userProfile.siteRole);
  const isBlog = siteType === 'blog' ? true : false;

  if (!isMounted || !isReady) {
    return null;
  }

  return (
    <>
      <header className={`${styles.appbar} ${isMobile ? '' : styles.hidden}`} aria-hidden={isMobile ? undefined : true}>
        {isMobile ? (
          <>
            {pageBack ? (
              <>
                <div className={styles.location} style={{ marginLeft: '-12px' }}>
                  <Tooltip title={isSearchResult ? '검색 닫기' : '이전화면으로 이동'}>
                    <IconButton href={pageBack}>
                      {isSearchResult ? <CloseRoundedIcon /> : <ArrowBackIosNewRoundedIcon />}
                    </IconButton>
                  </Tooltip>
                </div>
              </>
            ) : (
              <i style={{ width: 120, height: 1, display: 'inline-flex' }} aria-hidden />
            )}

            {isSearchResult ? (
              siteType === 'blog' ? (
                <BlogSearch siteName={siteName} isBlog={isBlog} />
              ) : (
                <CommunitySearch siteName={siteName} isBlog={isBlog} />
              )
            ) : (
              <>
                <h1>
                  {home ? (
                    <strong>
                      {profileLogoUrl ? (
                        <OptimizedImage
                          src={profileLogoUrl}
                          width={profileLogoWidth}
                          height={profileLogoHeight}
                          sizes={getHeightBasedSizes(24, profileLogoWidth, profileLogoHeight)}
                          style={{ width: 'auto', height: 'auto' }}
                        />
                      ) : (
                        <>
                          {profilePictureUrl ? (
                            <AppIconAvatar src={profilePictureUrl || null} alt="" size={18} />
                          ) : null}
                          <span className={profilePictureUrl ? undefined : styles['site-label']}>{siteLabel}</span>
                        </>
                      )}
                      {pageTitle}
                    </strong>
                  ) : (
                    <>
                      <span>{siteLabel} </span>
                      <strong>
                        <span>{pageTitle}</span>
                      </strong>
                    </>
                  )}
                </h1>
                <div className={styles.iconbuttons}>
                  {pageFin ? (
                    <Tooltip title="메뉴">
                      <IconButton
                        onClick={handleOpenProfileDrawer}
                        aria-haspopup="dialog"
                        aria-expanded={isProfileDrawerOpen}
                        sx={{ width: 40, height: 40 }}
                      >
                        <MoreHorizRoundedIcon />
                      </IconButton>
                    </Tooltip>
                  ) : (
                    <>
                      <MoreMenu targetType="site" siteName={siteName} />
                      <Tooltip title="검색">
                        <IconButton
                          onClick={handleOpenSearchDrawer}
                          aria-haspopup="dialog"
                          aria-expanded={isSearchDrawerOpen}
                          sx={{ width: 40, height: 40 }}
                        >
                          <SearchOutlinedIcon />
                        </IconButton>
                      </Tooltip>
                      <Drawer
                        anchor="top"
                        open={isSearchDrawerOpen}
                        onClose={handleCloseSearchDrawer}
                        className={styles['VhiDrawer-search']}
                        slotProps={{ paper: { 'aria-label': '검색' } }}
                      >
                        <div className={styles['mobile-search']}>
                          <Tooltip title="검색 닫기">
                            <IconButton className={styles['icon-button']} onClick={handleCloseSearchDrawer}>
                              <CloseRoundedIcon />
                            </IconButton>
                          </Tooltip>

                          {siteType === 'blog' ? (
                            <BlogSearch siteName={siteName} isBlog={isBlog} />
                          ) : (
                            <CommunitySearch siteName={siteName} isBlog={isBlog} />
                          )}
                        </div>
                      </Drawer>
                      <Tooltip title="화면모드 설정">
                        <IconButton
                          onClick={handleOpenThemeModeMenu}
                          aria-haspopup="dialog"
                          aria-expanded={isThemeModeDrawerOpen}
                          sx={{ width: 40, height: 40 }}
                        >
                          {renderThemeModeIcon()}
                        </IconButton>
                      </Tooltip>
                      <Drawer
                        anchor="right"
                        open={isThemeModeDrawerOpen}
                        onClose={handleCloseThemeModeDrawer}
                        className={styles.VhiDrawer}
                        slotProps={{ paper: { 'aria-labelledby': 'site-menu-drawer-title-2' } }}
                      >
                        <Box role="presentation">
                          <List>
                            <li className={styles['VhiDrawer-header']}>
                              <strong id="site-menu-drawer-title-2">화면모드 설정</strong>
                              <Tooltip title="메뉴 닫기">
                                <IconButton type="button" onClick={handleCloseThemeModeDrawer}>
                                  <CloseRoundedIcon />
                                </IconButton>
                              </Tooltip>
                            </li>
                            <MenuItem onClick={() => handleSelectThemeMode('light')} className={styles.MenuItem}>
                              <ListItemIcon className={styles['MenuItem-icon']}>
                                <LightModeIcon fontSize="small" />
                              </ListItemIcon>
                              <ListItemText className={styles['MenuItem-text']}>라이트모드</ListItemText>
                            </MenuItem>

                            <MenuItem onClick={() => handleSelectThemeMode('system')} className={styles.MenuItem}>
                              <ListItemIcon className={styles['MenuItem-icon']}>
                                <SettingsBrightnessIcon fontSize="small" />
                              </ListItemIcon>
                              <ListItemText className={styles['MenuItem-text']}>시스템</ListItemText>
                            </MenuItem>

                            <MenuItem onClick={() => handleSelectThemeMode('dark')} className={styles.MenuItem}>
                              <ListItemIcon className={styles['MenuItem-icon']}>
                                <DarkModeIcon fontSize="small" />
                              </ListItemIcon>
                              <ListItemText className={styles['MenuItem-text']}>다크모드</ListItemText>
                            </MenuItem>
                          </List>
                        </Box>
                      </Drawer>
                      <NotificationButton isMobile={true} />
                      <Tooltip title="메뉴">
                        <IconButton
                          onClick={handleOpenProfileDrawer}
                          aria-haspopup="dialog"
                          aria-expanded={isProfileDrawerOpen}
                          className={styles['theme-mode-button']}
                          sx={{ width: 40, height: 40 }}
                        >
                          <MenuRoundedIcon />
                        </IconButton>
                      </Tooltip>
                    </>
                  )}

                  <Drawer
                    anchor="right"
                    open={isProfileDrawerOpen}
                    onClose={handleCloseProfileDrawer}
                    className={styles.VhiDrawer}
                    slotProps={{ paper: { 'aria-labelledby': 'site-menu-drawer-title-3' } }}
                  >
                    <Box role="presentation">
                      <List>
                        <li className={styles['VhiDrawer-header']}>
                          <strong id="site-menu-drawer-title-3">{pageFin ? '설정 및 메뉴' : '마이 메뉴'}</strong>
                          <Tooltip title="메뉴 닫기">
                            <IconButton type="button" onClick={handleCloseProfileDrawer}>
                              <CloseRoundedIcon />
                            </IconButton>
                          </Tooltip>
                        </li>

                        {isLoggedIn ? (
                          <ProfileSwitcher isLoggedIn={isLoggedIn} siteName={siteName}>
                            <li className={styles['VhiMenu-profile']}>
                              <Avatar src={userProfile.avatarUrl || '/broken-image.jpg'} alt={userProfile.name || ''} />
                              <div className={styles['VhiMenu-profile-info']}>
                                <em>{userProfile.name}</em>
                                <span>{maskEmail(userProfile.email ?? '')}</span>
                              </div>
                            </li>
                          </ProfileSwitcher>
                        ) : (
                          <li className={styles['VhiMenu-profile']}>
                            <Avatar src={undefined} alt="" />
                            <div className={styles['VhiMenu-profile-info']}>
                              <em>로그인이 필요합니다</em>
                            </div>
                          </li>
                        )}
                        {isLoggedIn && userProfile.join ? (
                          <ListSubheader className={styles['VhiMenu-profile']}>
                            <AppIconAvatar src={profilePictureUrl || null} alt="" size={40} />
                            <div className={styles['VhiMenu-profile-info']}>
                              <em>{siteLabel}</em>
                              <span>
                                {userProfile.isApproval === true
                                  ? userProfile.nickname || userProfile.name
                                  : userProfile.isApproval === false
                                    ? '승인을 기다려요'
                                    : userProfile.invite
                                      ? '초대에 응해 주세요'
                                      : null}{' '}
                                {userProfile.isApproval === true && userProfile.siteRoleLabels.length > 0 ? (
                                  <>({userProfile.siteRoleLabels.join(', ')})</>
                                ) : null}
                              </span>
                            </div>
                          </ListSubheader>
                        ) : null}
                        {isLoggedIn && userProfile.join === false && siteType === 'community' ? (
                          <ListSubheader className={styles['VhiMenu-profile']}>
                            <AppIconAvatar src={profilePictureUrl || null} alt="" size={40} />
                            <div className={styles['VhiMenu-profile-info']}>
                              <em>{siteLabel}</em>
                              <span>가입해 주세요</span>
                            </div>
                          </ListSubheader>
                        ) : null}

                        {pageFin ? (
                          <>
                            <li className={styles.searchform}>
                              {siteType === 'blog' ? (
                                <BlogSearch siteName={siteName} isBlog={isBlog} />
                              ) : (
                                <CommunitySearch siteName={siteName} isBlog={isBlog} />
                              )}
                            </li>

                            <ListSubheader className={styles['VhiDrawer-subheader']}>화면모드 설정</ListSubheader>
                            <li className={styles['theme-buttons']}>
                              <button
                                type="button"
                                onClick={() => handleSelectThemeMode('light')}
                                className={themeMode === 'light' ? styles.active : undefined}
                                aria-pressed={themeMode === 'light'}
                              >
                                {themeMode === 'light' ? <LightModeIcon /> : <LightModeOutlinedIcon />}
                                <span>라이트 모드</span>
                              </button>
                              <button
                                type="button"
                                onClick={() => handleSelectThemeMode('system')}
                                className={themeMode === 'system' ? styles.active : undefined}
                                aria-pressed={themeMode === 'system'}
                              >
                                {themeMode === 'system' ? (
                                  <SettingsBrightnessIcon />
                                ) : (
                                  <SettingsBrightnessOutlinedIcon />
                                )}
                                <span>시스템</span>
                              </button>
                              <button
                                type="button"
                                onClick={() => handleSelectThemeMode('dark')}
                                className={themeMode === 'dark' ? styles.active : undefined}
                                aria-pressed={themeMode === 'dark'}
                              >
                                {themeMode === 'dark' ? <DarkModeIcon /> : <DarkModeOutlinedIcon />}
                                <span>다크 모드</span>
                              </button>
                            </li>
                          </>
                        ) : null}

                        <ListSubheader className={styles['VhiDrawer-subheader']}>서비스화면</ListSubheader>
                        <DrawerMenu siteName={siteName} isBlog={isBlog} onClose={handleCloseProfileDrawer} />

                        {isAdult ? (
                          <>
                            <ListSubheader className={styles['VhiDrawer-subheader']}>수익/정산</ListSubheader>
                            <DrawerPayments siteName={siteName} onClose={handleCloseProfileDrawer} />
                          </>
                        ) : null}

                        {isSiteStaff ? (
                          <>
                            <ListSubheader className={styles['VhiDrawer-subheader']}>
                              {isBlog ? '블로그' : '커뮤니티'} 관리
                            </ListSubheader>
                            <DrawerManage
                              siteName={siteName}
                              siteType={siteType}
                              blogType={initialHeader?.blogType}
                              siteRole={userProfile.siteRole}
                              globalRole={userProfile.globalRole}
                              onClose={handleCloseProfileDrawer}
                            />
                          </>
                        ) : null}

                        {isLoggedIn ? (
                          <>
                            <ListSubheader className={styles['VhiDrawer-subheader']}>기타</ListSubheader>
                            <MenuItem onClick={handleCloseProfileDrawer}>
                              <Anchor href="/">
                                <HomeOutlinedIcon fontSize="small" />
                                <span>라운지</span>
                              </Anchor>
                            </MenuItem>

                            <MenuItem onClick={handleCloseProfileDrawer}>
                              <Anchor href="/hub">
                                <HubOutlinedIcon fontSize="small" />
                                <span>마이허브</span>
                              </Anchor>
                            </MenuItem>

                            {userProfile.isAuthor ? (
                              <MenuItem key="creator-library" onClick={handleCloseProfileDrawer}>
                                <Anchor
                                  href={
                                    userProfile.creatorHandleName
                                      ? `/creator/${userProfile.creatorHandleName}`
                                      : '/creator/settings'
                                  }
                                >
                                  <MenuBookRoundedIcon fontSize="small" />
                                  <span>작가의 서재</span>
                                </Anchor>
                              </MenuItem>
                            ) : null}
                            {userProfile.hasAffettoMyPosts ? (
                              <MenuItem key="user-library" onClick={handleCloseProfileDrawer}>
                                <Anchor
                                  href={
                                    userProfile.userHandleName
                                      ? `/user/${userProfile.userHandleName}`
                                      : '/user/settings'
                                  }
                                >
                                  <InterestsOutlinedIcon fontSize="small" />
                                  <span>독자의 서재</span>
                                </Anchor>
                              </MenuItem>
                            ) : null}

                            <MenuItem onClick={handleCloseProfileDrawer}>
                              <Anchor href="/settings">
                                <SettingsOutlinedIcon fontSize="small" />
                                <span>개인 설정</span>
                              </Anchor>
                            </MenuItem>

                            <MenuItem key="logout" onClick={handleLogout} className={styles.MenuItem}>
                              <ListItemIcon className={styles['MenuItem-icon']}>
                                <LogoutOutlinedIcon fontSize="small" />
                              </ListItemIcon>
                              <ListItemText className={styles['MenuItem-text']}>로그아웃</ListItemText>
                            </MenuItem>
                          </>
                        ) : (
                          <>
                            <ListSubheader className={styles['VhiDrawer-subheader']}>기타</ListSubheader>
                            <MenuItem onClick={handleCloseProfileDrawer}>
                              <Anchor href="/auth/sign-in">
                                <LoginOutlinedIcon fontSize="small" />
                                <span>로그인</span>
                              </Anchor>
                            </MenuItem>

                            <MenuItem onClick={handleCloseProfileDrawer}>
                              <Anchor href="/auth/sign-up">
                                <CheckOutlinedIcon fontSize="small" />
                                <span>회원가입</span>
                              </Anchor>
                            </MenuItem>
                          </>
                        )}
                      </List>
                    </Box>
                  </Drawer>
                </div>
              </>
            )}
          </>
        ) : null}
      </header>
      <main style={{ marginTop: isMobile ? 47 : undefined }}>{children}</main>
    </>
  );
}
