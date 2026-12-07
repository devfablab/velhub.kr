'use client';

import { useEffect, useState } from 'react';
import CloseRoundedIcon from '@mui/icons-material/CloseRounded';
import { Dialog, DialogContent, DialogTitle, Drawer, Tooltip, useMediaQuery, useTheme } from '@mui/material';
import { useAuthState } from '@/components/auth/AuthStateProvider';
import Captcha from '@/components/Captcha';
import { useChannelWorksMember } from './ChannelWorksContext';

const CHANNEL_WORKS_PLUGIN_KEY = process.env.NEXT_PUBLIC_CHANNEL_WORKS_PLUGIN_KEY;
const CHANNEL_WORKS_SCRIPT_URL = 'https://cdn.channel.io/plugin/ch-plugin-web.js';
const CHANNEL_WORKS_PASS_STORAGE_KEY = 'velhub-channel-works-pass';
const CHANNEL_WORKS_PASS_LIFETIME_MS = 30 * 60 * 1000;

type ChannelCommand = (...args: unknown[]) => void;
type ChannelIO = ChannelCommand & {
  c?: (...args: unknown[]) => void;
  q?: unknown[][];
};

declare global {
  interface Window {
    ChannelIO?: ChannelIO;
    ChannelIOInitialized?: boolean;
  }
}

function initializeChannelIO() {
  if (window.ChannelIOInitialized) return;

  window.ChannelIOInitialized = true;

  const channelIO: ChannelIO = (...args: unknown[]) => {
    channelIO.c?.(...args);
  };

  channelIO.q = [];
  channelIO.c = (...args: unknown[]) => {
    channelIO.q?.push(args);
  };

  window.ChannelIO = channelIO;
}

function isChannelWorksPassed() {
  try {
    const expiresAt = Number(window.sessionStorage.getItem(CHANNEL_WORKS_PASS_STORAGE_KEY));

    return Number.isFinite(expiresAt) && expiresAt > Date.now();
  } catch {
    return false;
  }
}

function saveChannelWorksPass() {
  try {
    window.sessionStorage.setItem(
      CHANNEL_WORKS_PASS_STORAGE_KEY,
      String(Date.now() + CHANNEL_WORKS_PASS_LIFETIME_MS),
    );
  } catch {
    return;
  }
}

function getCaptchaTheme() {
  return document.documentElement.dataset.theme?.includes('dark') ? 'dark' : 'light';
}

export default function ChannelWorks() {
  const { isAuthenticated, isReady } = useAuthState();
  const member = useChannelWorksMember();
  const [isCaptchaOpen, setIsCaptchaOpen] = useState(false);
  const [captchaTheme, setCaptchaTheme] = useState<'light' | 'dark'>('light');
  const theme = useTheme();
  const isMobile = useMediaQuery(theme.breakpoints.down('lg'));

  useEffect(() => {
    if (!CHANNEL_WORKS_PLUGIN_KEY || !isReady) return;

    initializeChannelIO();

    const existingScript = document.querySelector<HTMLScriptElement>(`script[src="${CHANNEL_WORKS_SCRIPT_URL}"]`);

    if (!existingScript) {
      const script = document.createElement('script');
      script.async = true;
      script.src = CHANNEL_WORKS_SCRIPT_URL;
      document.head.appendChild(script);
    }

    window.ChannelIO?.('shutdown');
    window.ChannelIO?.('boot', {
      pluginKey: CHANNEL_WORKS_PLUGIN_KEY,
      ...(isAuthenticated ? (member ?? {}) : {}),
    });
    window.ChannelIO?.('onShowMessenger', () => {
      if (isChannelWorksPassed()) return;

      window.ChannelIO?.('hideMessenger');
      setCaptchaTheme(getCaptchaTheme());
      setIsCaptchaOpen(true);
    });

    return () => {
      window.ChannelIO?.('shutdown');
    };
  }, [isAuthenticated, isReady, member]);

  function handleCloseCaptcha() {
    setIsCaptchaOpen(false);
  }

  function handleCaptchaPass() {
    saveChannelWorksPass();
    setIsCaptchaOpen(false);
    window.ChannelIO?.('showMessenger');
  }

  const captcha = isCaptchaOpen ? (
    <Captcha purpose="channel-talk" theme={captchaTheme} onPass={handleCaptchaPass} />
  ) : null;

  return isMobile ? (
    <Drawer
      anchor="bottom"
      open={isCaptchaOpen}
      onClose={handleCloseCaptcha}
      className="VhiDrawer-bottom VhiDrawer-bottom-service"
      slotProps={{ paper: { 'aria-labelledby': 'channel-works-captcha-title' } }}
    >
      <h2 id="channel-works-captcha-title">보안 확인</h2>
      <Tooltip title="닫기">
        <button type="button" className="close-button" onClick={handleCloseCaptcha}>
          <CloseRoundedIcon />
        </button>
      </Tooltip>
      <div className="VhiDrawer-bottom-content">{captcha}</div>
    </Drawer>
  ) : (
    <Dialog
      open={isCaptchaOpen}
      onClose={handleCloseCaptcha}
      fullWidth
      maxWidth="xs"
      className="vh-dialog vh-alert-dialog"
    >
      <DialogTitle>보안 확인</DialogTitle>
      <Tooltip title="닫기">
        <button type="button" className="close-button" onClick={handleCloseCaptcha}>
          <CloseRoundedIcon />
        </button>
      </Tooltip>
      <DialogContent>{captcha}</DialogContent>
    </Dialog>
  );
}
