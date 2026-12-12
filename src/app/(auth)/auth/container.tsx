/* eslint-disable react-hooks/set-state-in-effect */
'use client';

import { createContext, useContext, useEffect, useState } from 'react';
import { usePathname } from 'next/navigation';
import ArrowBackRoundedIcon from '@mui/icons-material/ArrowBackRounded';
import { useMediaQuery, useTheme } from '@mui/material';
import Anchor from '@/components/Anchor';
import { SignupAgreementsProvider } from '@/components/auth/SignupAgreements';
import SocialLoginButtons from '@/components/auth/SocialLoginButtons';
import Captcha from '@/components/Captcha';
import { ThemeMode } from '@/app/themeProvider';
import styles from '@/app/auth.module.sass';

const SignUpPassTokenContext = createContext('');

export function useSignUpPassToken() {
  return useContext(SignUpPassTokenContext);
}

type ContainerProps = {
  children: React.ReactNode;
};

function getResolvedThemeMode(themeMode: ThemeMode) {
  return themeMode;
}

function applyThemeMode(themeMode: ThemeMode) {
  document.documentElement.setAttribute('data-theme', `yellow-${getResolvedThemeMode(themeMode)}`);
}

export default function Container({ children }: ContainerProps) {
  const pathname = usePathname();
  const [isMounted, setIsMounted] = useState(false);
  const [signUpPassToken, setSignUpPassToken] = useState('');
  const theme = useTheme();
  const isNotMobile = useMediaQuery(theme.breakpoints.up('lg'));
  const isMobile = !isNotMobile;

  useEffect(() => {
    setIsMounted(true);
    applyThemeMode('dark');
  }, [isMounted]);

  if (!isMounted) {
    return null;
  }

  const isSignUpLocked = pathname === '/auth/sign-up' && !signUpPassToken;

  const content = (
    <>
      <header className={`${styles.header} ${styles['auth-header']}`}>
        <div className={styles.container}>
          <div className={styles.top}>
            <div className={styles.backlinks}>
              <Anchor href="/" className={styles.backlink} aria-label="라운지로 돌아가기">
                <ArrowBackRoundedIcon />
                <span>라운지</span>
              </Anchor>
            </div>
          </div>
        </div>
      </header>

      <main className={styles.main}>
        <div className={`container ${styles.container}`}>
          <div className={`content ${styles.content}`}>
            <div className={styles.connect}>
              {isMobile ? null : (
                <div className={styles.dummy}>
                  <blockquote>
                    <p>All-out-all-day-all-night</p>
                    <cite>m-flo loves BoA</cite>
                  </blockquote>
                </div>
              )}
              <div className={styles['auth-form']}>
                <div className={styles.headline}>
                  <h1>
                    {pathname === '/auth/sign-in'
                      ? '이어서 시작하기'
                      : pathname === '/auth/sign-up' || pathname === '/auth/social-sign-up'
                        ? '새로운 공간을 만들어보세요'
                        : pathname === '/auth/find-password'
                          ? '비밀번호 재설정'
                          : pathname === '/auth/reset-password'
                            ? '새 비밀번호 설정'
                            : pathname === '/auth/health'
                              ? '인증 서버 상태'
                              : pathname === '/auth/profiles'
                                ? '프로필 선택'
                                : ''}
                  </h1>
                  {pathname === '/auth/sign-in' || pathname === '/auth/sign-up' ? (
                    <p>
                      {pathname === '/auth/sign-in'
                        ? `이미 계정이 있다면 \n 로그인하고 바로 시작하세요.`
                        : `지금 바로 \n 나만의 서비스를 시작해 보세요.`}
                    </p>
                  ) : null}
                </div>
                {isSignUpLocked ? (
                  <Captcha purpose="sign-up" theme="dark" onPass={setSignUpPassToken} />
                ) : (
                  <>
                    {children}
                    {pathname === '/auth/sign-in' || pathname === '/auth/sign-up' ? <SocialLoginButtons /> : null}
                  </>
                )}
              </div>
            </div>
          </div>
        </div>
      </main>
    </>
  );

  return (
    <SignUpPassTokenContext.Provider value={signUpPassToken}>
      <SignupAgreementsProvider>{content}</SignupAgreementsProvider>
    </SignUpPassTokenContext.Provider>
  );
}
