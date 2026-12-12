'use client';

import { type ReactNode, useEffect, useState } from 'react';
import { Chip } from '@mui/material';
import { switchProfile } from '@/lib/auth/profileSwitch';
import Avatar from '@/components/customUI/Avatar';
import styles from '@/app/header.module.sass';

export type SwitchableProfile = {
  stigmaId: string;
  userName: string;
  avatar: string | null;
  maskedEmail: string;
  isRepresentative: boolean;
  isCurrent: boolean;
  isLoggedIn: boolean;
};

type Props = {
  isLoggedIn: boolean;
  onBeforeSwitch?: () => void;
  siteName?: string;
  children?: ReactNode;
};

const cachedProfiles = new Map<string, SwitchableProfile[]>();

export function useSwitchableProfiles(enabled: boolean, siteName = '') {
  const [profiles, setProfiles] = useState<SwitchableProfile[]>(() => cachedProfiles.get(siteName) ?? []);
  const [isLoaded, setIsLoaded] = useState(() => cachedProfiles.has(siteName));

  useEffect(() => {
    if (!enabled) return;

    let isCancelled = false;

    const query = siteName ? `?siteName=${encodeURIComponent(siteName)}` : '';

    fetch(`/api/account/profiles${query}`, { credentials: 'include' })
      .then((response) => (response.ok ? response.json() : { profiles: [] }))
      .then((data: { profiles?: SwitchableProfile[] }) => {
        const nextProfiles = data.profiles ?? [];
        cachedProfiles.set(siteName, nextProfiles);

        if (!isCancelled) {
          setProfiles(nextProfiles);
          setIsLoaded(true);
        }
      })
      .catch(() => {
        if (!isCancelled) setIsLoaded(true);
      });

    return () => {
      isCancelled = true;
    };
  }, [enabled, siteName]);

  return { profiles, isLoaded };
}

export function ProfileChips({ profile, isSwitching }: { profile: SwitchableProfile; isSwitching?: boolean }) {
  const chips = [
    profile.isRepresentative ? { label: '대표 프로필', className: 'chip another success' } : null,
    profile.isCurrent ? { label: '사용 중', className: 'chip another warning' } : null,
    !profile.isLoggedIn ? { label: '로그아웃된 프로필', className: 'chip another default' } : null,
    isSwitching ? { label: '전환 중', className: 'chip another default' } : null,
  ].filter((chip) => chip !== null);

  if (!chips.length) return null;

  return (
    <div className={styles['VhiMenu-profile-chips']}>
      {chips.map((chip) => (
        <Chip key={chip.label} label={chip.label} size="small" className={chip.className} />
      ))}
    </div>
  );
}

export default function ProfileSwitcher({ isLoggedIn, onBeforeSwitch, siteName, children }: Props) {
  const { profiles } = useSwitchableProfiles(isLoggedIn, siteName);
  const [switchingId, setSwitchingId] = useState<string | null>(null);

  if (!isLoggedIn || profiles.length <= 1) {
    return children ?? null;
  }

  async function handleSwitch(profile: SwitchableProfile) {
    if (profile.isCurrent || switchingId) return;

    onBeforeSwitch?.();
    setSwitchingId(profile.stigmaId);

    try {
      await switchProfile(profile.stigmaId, siteName ? `/${siteName}` : '/');
    } catch {
      setSwitchingId(null);
    }
  }

  return (
    <li className={styles['VhiMenu-profiles']}>
      <strong className={styles['VhiMenu-profiles-title']}>프로필 전환</strong>
      {profiles.map((profile) => (
        <button
          key={profile.stigmaId}
          type="button"
          className={styles['VhiMenu-profile']}
          onClick={() => void handleSwitch(profile)}
          disabled={profile.isCurrent || Boolean(switchingId)}
          aria-current={profile.isCurrent ? 'true' : undefined}
        >
          <Avatar src={profile.avatar || '/broken-image.jpg'} alt={profile.userName} />
          <span className={styles['VhiMenu-profile-info']}>
            <em>{profile.userName}</em>
            <span>{profile.maskedEmail}</span>
            <ProfileChips profile={profile} isSwitching={switchingId === profile.stigmaId} />
          </span>
        </button>
      ))}
    </li>
  );
}
