/* eslint-disable react-hooks/set-state-in-effect */
'use client';

import { useEffect, useState } from 'react';
import ArrowBackIosNewRoundedIcon from '@mui/icons-material/ArrowBackIosNewRounded';
import CloseRoundedIcon from '@mui/icons-material/CloseRounded';
import DarkModeIcon from '@mui/icons-material/DarkMode';
import DarkModeOutlinedIcon from '@mui/icons-material/DarkModeOutlined';
import EditOutlinedIcon from '@mui/icons-material/EditOutlined';
import HearingOutlinedIcon from '@mui/icons-material/HearingOutlined';
import HomeOutlinedIcon from '@mui/icons-material/HomeOutlined';
import HubOutlinedIcon from '@mui/icons-material/HubOutlined';
import InterestsOutlinedIcon from '@mui/icons-material/InterestsOutlined';
import LightbulbOutlinedIcon from '@mui/icons-material/LightbulbOutlined';
import LightModeIcon from '@mui/icons-material/LightMode';
import LightModeOutlinedIcon from '@mui/icons-material/LightModeOutlined';
import LogoutOutlinedIcon from '@mui/icons-material/LogoutOutlined';
import LoyaltyOutlinedIcon from '@mui/icons-material/LoyaltyOutlined';
import MenuBookRoundedIcon from '@mui/icons-material/MenuBookRounded';
import MoreHorizRoundedIcon from '@mui/icons-material/MoreHorizRounded';
import NotificationsOutlinedIcon from '@mui/icons-material/NotificationsOutlined';
import PaymentsOutlinedIcon from '@mui/icons-material/PaymentsOutlined';
import ReportOutlinedIcon from '@mui/icons-material/ReportOutlined';
import SellOutlinedIcon from '@mui/icons-material/SellOutlined';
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
import { maskEmail } from '@/lib/utils';
import Anchor from '@/components/Anchor';
import { useAuthState } from '@/components/auth/AuthStateProvider';
import ProfileSwitcher from '@/components/auth/ProfileSwitcher';
import Avatar from '@/components/customUI/Avatar';
import { useHubHeader } from './shared/headerContext';
import Profile from './shared/profile';
import { ThemeMode, useThemeMode } from '@/app/themeProvider';
import styles from '@/app/header.module.sass';
import hubStyles from '@/app/hub.module.sass';

type ContainerProps = {
  pageTitle: string;
  pageBack: string;
  children: React.ReactNode;
};

type UserProfile = {
  name: string | null;
  email: string | null;
  avatarUrl: string | null;
  isAuthor?: boolean;
  creatorHandleName?: string | null;
  userHandleName?: string | null;
  hasAffettoMyPosts?: boolean;
};

const THEME_MODE_STORAGE_KEY = 'velhub-theme-mode';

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

export default function Container({ pageTitle, pageBack, children }: ContainerProps) {
  const initialHeader = useHubHeader();
  const { isAuthServiceUnavailable } = useAuthState();
  const { themeMode, setThemeMode } = useThemeMode();
  const theme = useTheme();
  const isNotMobile = useMediaQuery(theme.breakpoints.up('lg'));
  const isMobile = !isNotMobile;

  const [isMounted, setIsMounted] = useState(false);
  const [isProfileDrawerOpen, setIsProfileDrawerOpen] = useState(false);
  const userProfile: UserProfile = {
    name: initialHeader?.userName ?? null,
    email: initialHeader?.email ?? null,
    avatarUrl: initialHeader?.avatar ?? null,
    isAuthor: initialHeader?.isAuthor ?? false,
    creatorHandleName: initialHeader?.creatorHandleName ?? null,
    userHandleName: initialHeader?.userHandleName ?? null,
    hasAffettoMyPosts: initialHeader?.hasAffettoMyPosts ?? false,
  };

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

  function handleOpenProfileDrawer() {
    setIsProfileDrawerOpen(true);
  }

  function handleCloseProfileDrawer() {
    setIsProfileDrawerOpen(false);
  }

  function handleSelectThemeMode(nextThemeMode: ThemeMode) {
    window.localStorage.setItem(THEME_MODE_STORAGE_KEY, nextThemeMode);
    setThemeMode(nextThemeMode);
    applyThemeMode(nextThemeMode);
  }

  async function handleLogout() {
    if (isAuthServiceUnavailable) {
      return;
    }

    handleCloseProfileDrawer();

    try {
      await logoutCurrentProfile('/');
    } catch {
      return;
    }
  }

  useEffect(() => {
    if (!isMobile) {
      setIsProfileDrawerOpen(false);
    }
  }, [isMobile]);

  if (!isMounted) {
    return null;
  }

  return (
    <>
      {isMobile ? (
        <header
          className={`${styles.appbar} ${isMobile ? '' : styles.hidden}`}
          aria-hidden={isMobile ? undefined : true}
        >
          <Tooltip title="이전화면으로 이동">
            <IconButton href={pageBack} sx={{ width: 24, height: 24 }}>
              <ArrowBackIosNewRoundedIcon />
            </IconButton>
          </Tooltip>
          <h1>
            <span>데브공방 {pageTitle !== '마이허브' ? '- 마이허브 ' : null}</span>
            <strong>
              <span>{pageTitle}</span>
            </strong>
          </h1>
          <div className={styles.iconbuttons}>
            <Tooltip title="메뉴">
              <IconButton
                onClick={handleOpenProfileDrawer}
                aria-haspopup="dialog"
                aria-expanded={isProfileDrawerOpen}
                className={styles['theme-mode-button']}
                sx={{ width: 24, height: 24 }}
              >
                <MoreHorizRoundedIcon />
              </IconButton>
            </Tooltip>

            <Drawer
              anchor="right"
              open={isProfileDrawerOpen}
              onClose={handleCloseProfileDrawer}
              className={styles.VhiDrawer}
              slotProps={{ paper: { 'aria-labelledby': 'hub-menu-drawer-title' } }}
            >
              <Box role="presentation">
                <List>
                  <li className={styles['VhiDrawer-header']}>
                    <strong id="hub-menu-drawer-title">마이 메뉴</strong>
                    <Tooltip title="메뉴 닫기">
                      <IconButton type="button" onClick={handleCloseProfileDrawer}>
                        <CloseRoundedIcon />
                      </IconButton>
                    </Tooltip>
                  </li>

                  <ProfileSwitcher isLoggedIn={true}>
                    <li className={styles['VhiMenu-profile']}>
                      <Avatar src={userProfile.avatarUrl || '/broken-image.jpg'} alt={userProfile.name || ''} />
                      <div className={styles['VhiMenu-profile-info']}>
                        <em>{userProfile.name}</em>
                        <span>{maskEmail(userProfile.email ?? '')}</span>
                      </div>
                    </li>
                  </ProfileSwitcher>

                  <ListSubheader className={styles['VhiDrawer-subheader']}>화면모드 설정</ListSubheader>
                  <div className={styles['theme-buttons']}>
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
                      {themeMode === 'system' ? <SettingsBrightnessIcon /> : <SettingsBrightnessOutlinedIcon />}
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
                  </div>

                  <ListSubheader className={styles['VhiDrawer-subheader']}>마이허브</ListSubheader>
                  <MenuItem key="hub" onClick={handleCloseProfileDrawer}>
                    <Anchor href="/hub">
                      <HubOutlinedIcon fontSize="small" />
                      <span>마이허브 홈</span>
                    </Anchor>
                  </MenuItem>
                  <MenuItem key="blogs" onClick={handleCloseProfileDrawer}>
                    <Anchor href="/hub/blogs">
                      <MenuBookRoundedIcon fontSize="small" />
                      <span>블로그 허브</span>
                    </Anchor>
                  </MenuItem>
                  <MenuItem key="communities" onClick={handleCloseProfileDrawer}>
                    <Anchor href="/hub/communities">
                      <InterestsOutlinedIcon fontSize="small" />
                      <span>커뮤니티 허브</span>
                    </Anchor>
                  </MenuItem>
                  <MenuItem key="lounge" onClick={handleCloseProfileDrawer}>
                    <Anchor href="/hub/lounge">
                      <LoyaltyOutlinedIcon fontSize="small" />
                      <span>라운지</span>
                    </Anchor>
                  </MenuItem>
                  <MenuItem key="posts" onClick={handleCloseProfileDrawer}>
                    <Anchor href="/hub/posts">
                      <EditOutlinedIcon fontSize="small" />
                      <span>포스트</span>
                    </Anchor>
                  </MenuItem>
                  <MenuItem key="purchase" onClick={handleCloseProfileDrawer}>
                    <Anchor href="/hub/purchase">
                      <SellOutlinedIcon fontSize="small" />
                      <span>구입내역</span>
                    </Anchor>
                  </MenuItem>
                  <MenuItem key="reports" onClick={handleCloseProfileDrawer}>
                    <Anchor href="/hub/reports">
                      <ReportOutlinedIcon fontSize="small" />
                      <span>신고관리</span>
                    </Anchor>
                  </MenuItem>
                  <MenuItem key="revenue" onClick={handleCloseProfileDrawer}>
                    <Anchor href="/hub/revenue">
                      <PaymentsOutlinedIcon fontSize="small" />
                      <span>수입/정산</span>
                    </Anchor>
                  </MenuItem>
                  <MenuItem key="notifications" onClick={handleCloseProfileDrawer}>
                    <Anchor href="/hub/notifications">
                      <NotificationsOutlinedIcon fontSize="small" />
                      <span>알림</span>
                    </Anchor>
                  </MenuItem>

                  <ListSubheader className={styles['VhiDrawer-subheader']}>라운지</ListSubheader>
                  <MenuItem key="lounge-home" onClick={handleCloseProfileDrawer}>
                    <Anchor href="/">
                      <HomeOutlinedIcon fontSize="small" />
                      <span>라운지 홈</span>
                    </Anchor>
                  </MenuItem>
                  <MenuItem key="concierge" onClick={handleCloseProfileDrawer}>
                    <Anchor href="/concierge">
                      <HearingOutlinedIcon fontSize="small" />
                      <span>컨시어지</span>
                    </Anchor>
                  </MenuItem>
                  <MenuItem key="help" onClick={handleCloseProfileDrawer}>
                    <Anchor href="/help">
                      <LightbulbOutlinedIcon fontSize="small" />
                      <span>이용안내</span>
                    </Anchor>
                  </MenuItem>

                  <ListSubheader className={styles['VhiDrawer-subheader']}>기타</ListSubheader>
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
                        href={userProfile.userHandleName ? `/user/${userProfile.userHandleName}` : '/user/settings'}
                      >
                        <InterestsOutlinedIcon fontSize="small" />
                        <span>독자의 서재</span>
                      </Anchor>
                    </MenuItem>
                  ) : null}
                  <MenuItem key="settings" onClick={handleCloseProfileDrawer}>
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
                </List>
              </Box>
            </Drawer>
          </div>
        </header>
      ) : (
        <header hidden aria-hidden />
      )}
      <main className={hubStyles['hub-main']} style={{ marginTop: isMobile ? 47 : undefined }}>
        <Profile />
        {children}
      </main>
    </>
  );
}
