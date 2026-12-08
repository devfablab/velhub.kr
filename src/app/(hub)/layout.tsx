import type { Metadata, Viewport } from 'next';
import { redirect } from 'next/navigation';
import { r2Storage } from '@/lib/clients/r2Storage';
import { getSupabaseAdmin } from '@/lib/clients/supabase';
import { decrypt } from '@/lib/encryption/decrypt';
import { fetchApiRoute } from '@/lib/service/site/siteApiRoutes';
import { getSessionClaims } from '@/lib/session/server';
import { normalizeText } from '@/lib/utils';
import ChannelWorks from '@/components/ChannelWorks';
import Footer from '@/components/footers/Footer';
import HeaderHub from '@/components/headers/Hub';
import { HubHeaderProvider, type HubHeaderData } from './hub/shared/headerContext';
import { HubProfileProvider, type HubProfileData } from './hub/shared/profile';

type AccountRow = {
  email: string | null;
  user_name: string | null;
  bio: string | null;
  avatar: string | null;
};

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

async function getHeaderData(): Promise<HubHeaderData | null> {
  try {
    const response = await fetchApiRoute('/api/header/settings');

    if (!response.ok) {
      return null;
    }

    return (await response.json()) as HubHeaderData;
  } catch {
    return null;
  }
}

function decryptValue(value: string | null | undefined) {
  const normalizedValue = normalizeText(value);

  if (!normalizedValue) {
    return null;
  }

  try {
    const decryptedValue = decrypt(normalizedValue);

    if (decryptedValue.startsWith('naver_')) {
      return null;
    }

    return decryptedValue;
  } catch {
    return null;
  }
}

function getAvatarUrl(value: string | null | undefined) {
  const normalizedValue = normalizeText(value);

  if (!normalizedValue) {
    return '';
  }

  if (/^https?:\/\//i.test(normalizedValue)) {
    return normalizedValue;
  }

  const publicUrlResult = r2Storage.from('avatars').getPublicUrl(normalizedValue);

  return publicUrlResult.data.publicUrl ?? '';
}

async function getProfileData(): Promise<HubProfileData | null> {
  const sessionClaims = await getSessionClaims();

  if (!sessionClaims?.userId) {
    return null;
  }

  const { data, error } = await getSupabaseAdmin()
    .from('stigmas')
    .select('email, user_name, bio, avatar')
    .eq('user_id', sessionClaims.userId)
    .maybeSingle();

  if (error || !data) {
    return null;
  }

  const account = data as AccountRow;

  return {
    avatarUrl: getAvatarUrl(account.avatar),
    email: decryptValue(account.email),
    userName: decryptValue(account.user_name),
    bio: decryptValue(account.bio),
  };
}

export default async function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const [header, profile] = await Promise.all([getHeaderData(), getProfileData()]);

  if (!header) {
    redirect('/auth/sign-in');
  }

  return (
    <HubHeaderProvider value={header}>
      <HubProfileProvider value={profile}>
        <a href="#content" className="sr-only">
          본문영역 바로가기
        </a>
        <hr id="header" />
        <HeaderHub />
        <hr id="content" />
        {children}
        <a href="#header" className="sr-only">
          메뉴영역 바로가기
        </a>
        <Footer />
        <ChannelWorks />
      </HubProfileProvider>
    </HubHeaderProvider>
  );
}
