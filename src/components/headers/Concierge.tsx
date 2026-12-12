/* eslint-disable react-hooks/set-state-in-effect */
'use client';

import { useEffect, useRef, useState } from 'react';
import DarkModeIcon from '@mui/icons-material/DarkMode';
import HomeOutlinedIcon from '@mui/icons-material/HomeOutlined';
import HubOutlinedIcon from '@mui/icons-material/HubOutlined';
import InterestsOutlinedIcon from '@mui/icons-material/InterestsOutlined';
import LightModeIcon from '@mui/icons-material/LightMode';
import LoginOutlinedIcon from '@mui/icons-material/LoginOutlined';
import LogoutOutlinedIcon from '@mui/icons-material/LogoutOutlined';
import MenuBookRoundedIcon from '@mui/icons-material/MenuBookRounded';
import SettingsBrightnessIcon from '@mui/icons-material/SettingsBrightness';
import SettingsOutlinedIcon from '@mui/icons-material/SettingsOutlined';
import {
  IconButton,
  ListItemIcon,
  ListItemText,
  Menu,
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
import NotificationButton from '../buttons/NotificationButton';
import PrimaryMenu from '../header-groups/concierge/PrimaryMenu';
import SecondaryMenu from '../header-groups/concierge/SecondaryMenu';
import { ServiceLogo } from '../Svgs';
import { useConciergeHeader } from '@/app/(concierge)/ConciergeHeaderContext';
import { type ThemeMode, useThemeMode } from '@/app/themeProvider';
import styles from '@/app/header.module.sass';

type UserProfile = {
  name: string | null;
  email: string | null;
  avatarUrl: string | null;
  isLoggedIn: boolean;
  globalRole: string | null;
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

export default function HeaderConcierge() {
  const initialHeader = useConciergeHeader();
  const { isAuthenticated, isAuthServiceUnavailable } = useAuthState();
  const theme = useTheme();
  const isNotMobile = useMediaQuery(theme.breakpoints.up('lg'));
  const isMobile = !isNotMobile;
  const lastScrollY = useRef(0);
  const [isUpScroll, setIsUpScroll] = useState(false);

  const { themeMode, setThemeMode } = useThemeMode();

  const [isMounted, setIsMounted] = useState(false);
  const [themeModeAnchorElement, setThemeModeAnchorElement] = useState<null | HTMLElement>(null);
  const [profileAnchorElement, setProfileAnchorElement] = useState<null | HTMLElement>(null);
  const [, setIsThemeModeDrawerOpen] = useState(false);
  const [, setIsProfileDrawerOpen] = useState(false);
  const userProfile: UserProfile = {
    name: initialHeader?.userName ?? null,
    email: initialHeader?.email ?? null,
    avatarUrl: initialHeader?.avatar ?? null,
    isLoggedIn: initialHeader?.isLoggedIn ?? false,
    globalRole: initialHeader?.globalRole ?? null,
    isAuthor: initialHeader?.isAuthor ?? false,
    creatorHandleName: initialHeader?.creatorHandleName ?? null,
    userHandleName: initialHeader?.userHandleName ?? null,
    hasAffettoMyPosts: initialHeader?.hasAffettoMyPosts ?? false,
  };
  const isLoggedIn = userProfile.isLoggedIn && isAuthenticated;

  useEffect(() => {
    const handleScroll = () => {
      const currentY = window.scrollY;
      if (currentY < 100) {
        setIsUpScroll(false);
      } else {
        setIsUpScroll(currentY < lastScrollY.current);
      }
      lastScrollY.current = currentY;
    };
    window.addEventListener('scroll', handleScroll);
    return () => {
      window.removeEventListener('scroll', handleScroll);
    };
  }, []);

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

  function handleOpenThemeModeMenu(event: React.MouseEvent<HTMLElement>) {
    if (isMobile) {
      setIsThemeModeDrawerOpen(true);
      return;
    }

    setThemeModeAnchorElement(event.currentTarget);
  }

  function handleCloseThemeModeMenu() {
    setThemeModeAnchorElement(null);
  }

  function handleCloseThemeModeDrawer() {
    setIsThemeModeDrawerOpen(false);
  }

  function handleSelectThemeMode(nextThemeMode: ThemeMode) {
    window.localStorage.setItem(THEME_MODE_STORAGE_KEY, nextThemeMode);
    setThemeMode(nextThemeMode);
    applyThemeMode(nextThemeMode);
    handleCloseThemeModeMenu();
    handleCloseThemeModeDrawer();
  }

  function handleOpenProfileMenu(event: React.MouseEvent<HTMLElement>) {
    if (isMobile) {
      setIsProfileDrawerOpen(true);
      return;
    }

    setProfileAnchorElement(event.currentTarget);
  }

  function handleCloseProfileMenu() {
    setProfileAnchorElement(null);
  }

  function handleCloseProfileDrawer() {
    setIsProfileDrawerOpen(false);
  }

  async function handleLogout() {
    if (isAuthServiceUnavailable) {
      return;
    }

    handleCloseProfileMenu();
    handleCloseProfileDrawer();

    try {
      await logoutCurrentProfile('/');
    } catch {
      return;
    }
  }

  function renderThemeModeIcon() {
    if (themeMode === 'light') {
      return <LightModeIcon />;
    }

    if (themeMode === 'dark') {
      return <DarkModeIcon />;
    }

    return <SettingsBrightnessIcon />;
  }

  if (!isMounted) {
    return null;
  }

  return (
    <>
      {isMobile ? (
        <header hidden aria-hidden />
      ) : (
        <>
          <header className={styles.header} inert={isUpScroll ? true : undefined}>
            <div className={styles.container}>
              <div className={styles.top}>
                <div className={styles.gnb}>
                  <h1>
                    <Anchor href="/" aria-label="데브허브 velhub">
                      <ServiceLogo />
                    </Anchor>
                  </h1>
                  <PrimaryMenu />
                </div>

                <div className={styles.iconbuttons}>
                  <Tooltip title="화면모드 설정">
                    <IconButton
                      onClick={handleOpenThemeModeMenu}
                      aria-haspopup="menu"
                      aria-expanded={Boolean(themeModeAnchorElement)}
                      aria-controls={themeModeAnchorElement ? 'theme-mode-menu' : undefined}
                      className={styles['theme-mode-button']}
                    >
                      {renderThemeModeIcon()}
                    </IconButton>
                  </Tooltip>
                  <NotificationButton isMobile={false} />
                  <Tooltip title="개인 메뉴">
                    <IconButton
                      onClick={handleOpenProfileMenu}
                      aria-haspopup="menu"
                      aria-expanded={Boolean(profileAnchorElement)}
                      aria-controls={profileAnchorElement ? 'profile-menu' : undefined}
                    >
                      <Avatar
                        src={isLoggedIn ? userProfile.avatarUrl || '/broken-image.jpg' : undefined}
                        alt={userProfile.name || ''}
                        sx={{ width: 24, height: 24 }}
                      />
                    </IconButton>
                  </Tooltip>
                </div>
              </div>
              <div className={styles.bottom}>
                <SecondaryMenu isAdmin={userProfile.globalRole === 'admin'} />
              </div>
            </div>
          </header>
          <header
            className={`${styles.header} ${styles['header-mini']} ${isUpScroll ? styles['header-mini-visible'] : ''}`}
            inert={isUpScroll ? undefined : true}
          >
            <div className={styles.container}>
              <div className={styles.top}>
                <div className={styles.gnb}>
                  <h1>
                    <Anchor href="/" aria-label="데브허브 velhub">
                      <ServiceLogo />
                    </Anchor>
                  </h1>
                  <SecondaryMenu isAdmin={userProfile.globalRole === 'admin'} />
                </div>

                <div className={styles.iconbuttons}>
                  <Tooltip title="화면모드 설정">
                    <IconButton
                      onClick={handleOpenThemeModeMenu}
                      aria-haspopup="menu"
                      aria-expanded={Boolean(themeModeAnchorElement)}
                      aria-controls={themeModeAnchorElement ? 'theme-mode-menu' : undefined}
                      className={styles['theme-mode-button']}
                    >
                      {renderThemeModeIcon()}
                    </IconButton>
                  </Tooltip>
                  <NotificationButton isMobile={false} />
                  <Tooltip title="개인 메뉴">
                    <IconButton
                      onClick={handleOpenProfileMenu}
                      aria-haspopup="menu"
                      aria-expanded={Boolean(profileAnchorElement)}
                      aria-controls={profileAnchorElement ? 'profile-menu' : undefined}
                    >
                      <Avatar
                        src={isLoggedIn ? userProfile.avatarUrl || '/broken-image.jpg' : undefined}
                        alt={userProfile.name || ''}
                        sx={{ width: 24, height: 24 }}
                      />
                    </IconButton>
                  </Tooltip>
                </div>
              </div>
            </div>
          </header>
          <Menu
            anchorEl={themeModeAnchorElement}
            id="theme-mode-menu"
            open={Boolean(themeModeAnchorElement)}
            onClose={handleCloseThemeModeMenu}
            className={styles.VhiMenu}
          >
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
          </Menu>
          <Menu
            anchorEl={profileAnchorElement}
            id="profile-menu"
            open={Boolean(profileAnchorElement)}
            onClose={handleCloseProfileMenu}
            className={styles.VhiMenu}
          >
            {isLoggedIn ? (
              <ProfileSwitcher isLoggedIn={isLoggedIn}>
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
            {isLoggedIn
              ? [
                  <MenuItem key="lounge" onClick={handleCloseProfileMenu}>
                    <Anchor href="/">
                      <HomeOutlinedIcon fontSize="small" />
                      <span>라운지 이동</span>
                    </Anchor>
                  </MenuItem>,
                  <MenuItem key="hub" onClick={handleCloseProfileMenu}>
                    <Anchor href="/hub">
                      <HubOutlinedIcon fontSize="small" />
                      <span>마이허브</span>
                    </Anchor>
                  </MenuItem>,
                  ...(userProfile.isAuthor
                    ? [
                        <MenuItem key="creator-library" onClick={handleCloseProfileMenu}>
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
                        </MenuItem>,
                      ]
                    : []),
                  ...(userProfile.hasAffettoMyPosts
                    ? [
                        <MenuItem key="user-library" onClick={handleCloseProfileMenu}>
                          <Anchor
                            href={userProfile.userHandleName ? `/user/${userProfile.userHandleName}` : '/user/settings'}
                          >
                            <InterestsOutlinedIcon fontSize="small" />
                            <span>독자의 서재</span>
                          </Anchor>
                        </MenuItem>,
                      ]
                    : []),
                  <MenuItem key="settings" onClick={handleCloseProfileMenu}>
                    <Anchor href="/settings">
                      <SettingsOutlinedIcon fontSize="small" />
                      <span>개인 설정</span>
                    </Anchor>
                  </MenuItem>,
                  <MenuItem key="logout" onClick={handleLogout} className={styles.MenuItem}>
                    <ListItemIcon className={styles['MenuItem-icon']}>
                      <LogoutOutlinedIcon fontSize="small" />
                    </ListItemIcon>
                    <ListItemText className={styles['MenuItem-text']}>로그아웃</ListItemText>
                  </MenuItem>,
                ]
              : [
                  <MenuItem key="signin" onClick={handleCloseProfileMenu}>
                    <Anchor href="/auth/sign-in">
                      <LoginOutlinedIcon fontSize="small" />
                      <span>로그인</span>
                    </Anchor>
                  </MenuItem>,
                  <MenuItem key="signup" onClick={handleCloseProfileMenu}>
                    <Anchor href="/auth/sign-up">
                      <InterestsOutlinedIcon fontSize="small" />
                      <span>회원가입</span>
                    </Anchor>
                  </MenuItem>,
                ]}
          </Menu>
        </>
      )}
    </>
  );
}
