/* eslint-disable react-hooks/set-state-in-effect */
/* eslint-disable react-hooks/exhaustive-deps */
'use client';

import { createContext, useContext, useEffect, useMemo, useState } from 'react';
import { createTheme, CssBaseline, ThemeProvider } from '@mui/material';
import { koKR } from '@mui/material/locale';
import { useAuthState } from '@/components/auth/AuthStateProvider';

export type ThemeMode = 'light' | 'system' | 'dark';

type ThemeModeContextValue = {
  themeMode: ThemeMode;
  setThemeMode: (nextThemeMode: ThemeMode) => void;
};

const THEME_MODE_STORAGE_KEY = 'velhub-theme-mode';

const ThemeModeContext = createContext<ThemeModeContextValue>({
  themeMode: 'system',
  setThemeMode: () => {},
});

function isThemeMode(value: unknown): value is ThemeMode {
  return value === 'light' || value === 'system' || value === 'dark';
}

function getStoredThemeMode() {
  if (typeof window === 'undefined') {
    return 'system' as ThemeMode;
  }

  const storedValue = window.localStorage.getItem(THEME_MODE_STORAGE_KEY);

  if (isThemeMode(storedValue)) {
    return storedValue;
  }

  return 'system' as ThemeMode;
}

function getResolvedMode(themeMode: ThemeMode) {
  if (themeMode === 'light' || themeMode === 'dark') {
    return themeMode;
  }

  if (typeof window === 'undefined') {
    return 'light';
  }

  return window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
}

export function useThemeMode() {
  return useContext(ThemeModeContext);
}

export default function ThemeProviderClient({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const { isAuthenticated } = useAuthState();

  const [isMounted, setIsMounted] = useState(false);
  const [themeMode, setThemeModeState] = useState<ThemeMode>('system');

  useEffect(() => {
    const initialThemeMode = getStoredThemeMode();
    setThemeModeState(initialThemeMode);
    setIsMounted(true);

    const mediaQueryList = window.matchMedia('(prefers-color-scheme: dark)');

    function handleSystemChange() {
      if (getStoredThemeMode() === 'system') {
        setThemeModeState('system');
      }
    }

    mediaQueryList.addEventListener('change', handleSystemChange);
    return () => {
      mediaQueryList.removeEventListener('change', handleSystemChange);
    };
  }, []);

  function setThemeMode(nextThemeMode: ThemeMode) {
    window.localStorage.setItem(THEME_MODE_STORAGE_KEY, nextThemeMode);
    setThemeModeState(nextThemeMode);

    if (!isAuthenticated) {
      return;
    }
  }

  const theme = useMemo(() => {
    const mode = getResolvedMode(themeMode);

    return createTheme(
      {
        palette: {
          mode,
        },
        breakpoints: {
          values: {
            xs: 0,
            sm: 576,
            md: 768,
            lg: 992,
            xl: 1200,
          },
        },
        typography: {
          fontFamily: 'var(--pre)',
        },
        components: {
          MuiDrawer: {
            defaultProps: {
              slotProps: {
                paper: { role: 'dialog', 'aria-modal': true },
              },
            },
          },
          MuiMenu: {
            styleOverrides: {
              paper: {
                borderRadius: 12,
                boxShadow: 'rgba(0, 0, 0, 0.1) 0px 10px 15px -3px, rgba(0, 0, 0, 0.05) 0px 4px 6px -2px',
              },
            },
          },
          MuiPopover: {
            styleOverrides: {
              paper: {
                borderRadius: 12,
                boxShadow: 'rgba(0, 0, 0, 0.1) 0px 10px 15px -3px, rgba(0, 0, 0, 0.05) 0px 4px 6px -2px',
              },
            },
          },
          MuiTypography: {
            styleOverrides: {
              h1: {
                fontFamily: 'var(--neo)',
                fontWeight: 700,
                fontVariationSettings: '"wght" 700',
              },
              h2: {
                fontFamily: 'var(--neo)',
                fontWeight: 700,
                fontVariationSettings: '"wght" 700',
              },
              h3: {
                fontFamily: 'var(--neo)',
                fontWeight: 800,
                fontVariationSettings: '"wght" 800',
              },
              h4: {
                fontFamily: 'var(--neo)',
                fontWeight: 800,
                fontVariationSettings: '"wght" 800',
              },
              h5: {
                fontFamily: 'var(--neo)',
                fontWeight: 800,
                fontVariationSettings: '"wght" 800',
              },
              h6: {
                fontFamily: 'var(--neo)',
                fontWeight: 800,
                fontVariationSettings: '"wght" 800',
              },
              subtitle1: {
                fontFamily: 'var(--neo)',
                fontWeight: 400,
                fontVariationSettings: '"wght" 400',
              },
              subtitle2: {
                fontFamily: 'var(--neo)',
                fontWeight: 700,
                fontVariationSettings: '"wght" 700',
              },
              body1: {
                fontFamily: 'var(--pre)',
                fontWeight: 400,
                fontVariationSettings: '"wght" 400',
              },
              body2: {
                fontFamily: 'var(--pre)',
                fontWeight: 400,
                fontVariationSettings: '"wght" 400',
              },
            },
          },
          MuiTableCell: {
            styleOverrides: {
              head: {
                fontFamily: 'var(--neo)',
                fontWeight: 700,
                fontVariationSettings: '"wght" 700',
              },
            },
          },
          MuiFormLabel: {
            styleOverrides: {
              root: {
                fontFamily: 'var(--neo)',
                fontWeight: 600,
                fontVariationSettings: '"wght" 600',
              },
            },
          },
          MuiPopper: {
            styleOverrides: {
              root: {
                '&.MuiPickerPopper-root': {
                  zIndex: 2700,
                },
              },
            },
          },
        },
      },
      koKR,
      {
        components: {
          MuiPagination: {
            defaultProps: {
              'aria-label': '페이지 번호',
              getItemAriaLabel: (
                type: 'page' | 'first' | 'last' | 'next' | 'previous',
                page: number | null,
                selected: boolean,
              ) => {
                if (type === 'page') return selected ? `${page}페이지, 현재 페이지` : `${page}페이지로 이동`;
                if (type === 'first') return '첫 페이지로 이동';
                if (type === 'last') return '마지막 페이지로 이동';
                if (type === 'next') return '다음 페이지로 이동';
                return '이전 페이지로 이동';
              },
            },
          },
        },
      },
    );
  }, [themeMode]);

  const contextValue = useMemo(
    () => ({
      themeMode,
      setThemeMode,
    }),
    [themeMode],
  );

  if (!isMounted) {
    return null;
  }

  return (
    <ThemeModeContext.Provider value={contextValue}>
      <ThemeProvider theme={theme}>
        <CssBaseline />
        {children}
      </ThemeProvider>
    </ThemeModeContext.Provider>
  );
}
