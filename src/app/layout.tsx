import { ReactNode, Suspense } from 'react';
import type { Metadata, Viewport } from 'next';
import { Hahmlet, Noto_Sans_KR, Noto_Serif_KR } from 'next/font/google';
import localFont from 'next/font/local';
import { headers } from 'next/headers';
import { AppRouterCacheProvider } from '@mui/material-nextjs/v13-appRouter';
import { getSupabaseAuthHealth } from '@/lib/auth/health.server';
import { getSecurityState } from '@/lib/auth/securityCheck.server';
import { getChannelWorksMember } from '@/lib/channelWorks/member.server';
import { getSupabaseAdmin } from '@/lib/clients/supabase';
import { getSessionClaims, hasCurrentAuthSessionCookie } from '@/lib/session/server';
import AuthStateProvider from '@/components/auth/AuthStateProvider';
import RecoveryEmailReminder from '@/components/auth/RecoveryEmailReminder';
import SecurityCheckGuard from '@/components/auth/SecurityCheck';
import TotpGuard from '@/components/auth/TotpGuard';
import WithdrawalGuard from '@/components/auth/WithdrawalGuard';
import { ChannelWorksMemberProvider } from '@/components/ChannelWorksContext';
import PaymentResultPopup from '@/components/PaymentResultPopup';
import ThemeProviderClient from './themeProvider';
import './globals.sass';
import 'slick-carousel/slick/slick-theme.css';
import 'slick-carousel/slick/slick.css';

const Sans = Noto_Sans_KR({
  subsets: ['cyrillic'],
  variable: '--sans',
});

const Serif = Noto_Serif_KR({
  subsets: ['cyrillic'],
  variable: '--serif',
});

const Ham = Hahmlet({
  subsets: ['latin'],
  variable: '--ham',
});

const Pre = localFont({
  src: './fonts/PretendardVariable.woff2',
  style: 'normal',
  variable: '--pre',
});

const Neo = localFont({
  src: './fonts/NanumSquareNeoVF.woff2',
  style: 'normal',
  variable: '--neo',
});

export const metadata: Metadata = {
  applicationName: '데브허브',
  appleWebApp: {
    capable: true,
    statusBarStyle: 'black-translucent',
    title: '데브허브',
  },
  formatDetection: {
    telephone: false,
  },
  icons: {
    icon: [
      { url: '/favicon/favicon-32x32.png', sizes: '32x32', type: 'image/png' },
      { url: '/favicon/favicon-16x16.png', sizes: '16x16', type: 'image/png' },
      { url: '/favicon/favicon.ico', rel: 'shortcut icon' },
    ],
    apple: '/favicon/apple-touch-icon.png',
  },
  manifest: '/favicon/manifest.json',
};

export const viewport: Viewport = {
  themeColor: '#EEB400',
  width: 'device-width',
  initialScale: 1,
  maximumScale: 1,
  viewportFit: 'cover',
  userScalable: false,
  colorScheme: 'light',
};

export default async function RootLayout({ children }: { children: ReactNode }) {
  const [authHealth, hasSessionCookie, sessionClaims] = await Promise.all([
    getSupabaseAuthHealth(),
    hasCurrentAuthSessionCookie(),
    getSessionClaims(),
  ]);
  const channelWorksMember = await getChannelWorksMember();
  const needsTotp = Boolean(
    sessionClaims?.userId &&
    sessionClaims.authenticationLevel === 'aal1' &&
    sessionClaims.hasTotp === true &&
    sessionClaims.hasTotpRecoveryAccess === false,
  );
  const securityState =
    sessionClaims?.userId && !needsTotp
      ? await getSecurityState(sessionClaims, await headers()).catch((error) => {
          console.error('[root-layout] security state error', error);
          return null;
        })
      : null;
  let withdrawalStatus: string | null = null;
  let withdrawalRequestedAt: string | null = null;

  if (sessionClaims?.userId) {
    const withdrawalResult = await getSupabaseAdmin()
      .from('stigmas')
      .select('withdrawal_requested_at, withdrawal_status')
      .eq('user_id', sessionClaims.userId)
      .maybeSingle();

    if (withdrawalResult.error) {
      console.error('[root-layout] withdrawal status select error', withdrawalResult.error);
    } else {
      withdrawalStatus = withdrawalResult.data?.withdrawal_status ?? null;
      withdrawalRequestedAt = withdrawalResult.data?.withdrawal_requested_at ?? null;
    }
  }

  return (
    <html lang="ko-KR" className={`${Pre.variable} ${Neo.variable} ${Sans.variable} ${Serif.variable} ${Ham.variable}`}>
      <body>
        <div id="__app">
          <ChannelWorksMemberProvider member={channelWorksMember}>
            <AuthStateProvider initialAuthHealth={authHealth.status} initialSessionCookie={hasSessionCookie}>
              <AppRouterCacheProvider>
                <ThemeProviderClient>
                  <WithdrawalGuard initialStatus={withdrawalStatus} initialRequestedAt={withdrawalRequestedAt}>
                    <TotpGuard needsTotp={needsTotp}>
                      <SecurityCheckGuard needsCheck={securityState?.needsAccessCheck === true} purpose="access">
                        {sessionClaims?.userId && !needsTotp ? <RecoveryEmailReminder /> : null}
                        {children}
                        <Suspense fallback={null}>
                          <PaymentResultPopup />
                        </Suspense>
                      </SecurityCheckGuard>
                    </TotpGuard>
                  </WithdrawalGuard>
                </ThemeProviderClient>
              </AppRouterCacheProvider>
            </AuthStateProvider>
          </ChannelWorksMemberProvider>
        </div>
      </body>
    </html>
  );
}
