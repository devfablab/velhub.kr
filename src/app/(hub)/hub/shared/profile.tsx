'use client';

import { createContext, useContext } from 'react';
import { maskEmail } from '@/lib/utils';
import Avatar from '@/components/customUI/Avatar';
import styles from '@/app/hub.module.sass';

export type HubProfileData = {
  avatarUrl: string;
  email: string | null;
  userName: string | null;
  bio: string | null;
};

const HubProfileContext = createContext<HubProfileData | null>(null);

export function HubProfileProvider({
  children,
  value,
}: Readonly<{
  children: React.ReactNode;
  value: HubProfileData | null;
}>) {
  return <HubProfileContext.Provider value={value}>{children}</HubProfileContext.Provider>;
}

export default function Profile() {
  const profile = useContext(HubProfileContext);

  if (!profile) {
    return null;
  }

  const { avatarUrl, email, userName, bio } = profile;

  return (
    <div className={`container ${styles['profile-container']}`}>
      <div className={`content ${styles.content}`}>
        <section className={`${styles.paper} ${styles.profile}`}>
          <div className={styles['profile-header']}>
            <Avatar src={avatarUrl || '/broken-image.jpg'} alt={userName || ''} sx={{ width: 72, height: 72 }} />
            <div className={styles.meta}>
              <cite>{userName}</cite>
              {email ? <span>{maskEmail(email)}</span> : null}
            </div>
          </div>

          {bio ? (
            <div className={`paper ${styles['profile-bio']}`}>
              <p>{bio}</p>
            </div>
          ) : null}
        </section>
      </div>
    </div>
  );
}
