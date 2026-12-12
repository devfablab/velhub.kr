'use client';

import { type ReactNode, useEffect, useState } from 'react';
import { Chip, Tooltip } from '@mui/material';
import { switchProfile } from '@/lib/auth/profileSwitch';
import Anchor from '@/components/Anchor';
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
  children?: ReactNode;
};

let cachedProfiles: SwitchableProfile[] | null = null;

export function useSwitchableProfiles(enabled: boolean) {
  const [profiles, setProfiles] = useState<SwitchableProfile[]>(() => cachedProfiles ?? []);
  const [isLoaded, setIsLoaded] = useState(() => cachedProfiles !== null);

  useEffect(() => {
    if (!enabled) return;

    let isCancelled = false;

    fetch('/api/account/profiles', { credentials: 'include' })
      .then((response) => (response.ok ? response.json() : { profiles: [] }))
      .then((data: { profiles?: SwitchableProfile[] }) => {
        const nextProfiles = data.profiles ?? [];
        cachedProfiles = nextProfiles;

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
  }, [enabled]);

  return { profiles, isLoaded };
}

export function ProfileChips({ profile, isSwitching }: { profile: SwitchableProfile; isSwitching?: boolean }) {
  const chips = [
    profile.isRepresentative ? { label: '대표 프로필', className: 'chip another success' } : null,
    profile.isCurrent ? { label: '현재 프로필', className: 'chip another warning' } : null,
    !profile.isLoggedIn ? { label: '로그아웃된 프로필', className: 'chip another default' } : null,
    isSwitching ? { label: '전환 중', className: 'chip another danger' } : null,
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

export default function ProfileSwitcher({ isLoggedIn, onBeforeSwitch, children }: Props) {
  const { profiles } = useSwitchableProfiles(isLoggedIn);
  const [switchingId, setSwitchingId] = useState<string | null>(null);

  if (!isLoggedIn || !profiles.length) {
    return children ?? null;
  }

  async function handleSwitch(profile: SwitchableProfile) {
    if (profile.isCurrent || switchingId) return;

    onBeforeSwitch?.();
    setSwitchingId(profile.stigmaId);

    try {
      await switchProfile(profile.stigmaId);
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
          <Tooltip title={profile.avatar ? '' : '프로필 사진을 등록해 주세요'} placement="top" arrow>
            <Avatar src={profile.avatar || '/broken-image.jpg'} alt={profile.userName} />
          </Tooltip>
          <span className={styles['VhiMenu-profile-info']}>
            <em>{profile.userName}</em>
            <span>{profile.maskedEmail}</span>
            <ProfileChips profile={profile} isSwitching={switchingId === profile.stigmaId} />
          </span>
        </button>
      ))}
      {profiles.length < 6 ? (
        <Anchor href="/auth/sign-in" className={styles['VhiMenu-profile']} onClick={() => onBeforeSwitch?.()}>
          <Avatar src={undefined} alt="" />
          <span className={styles['VhiMenu-profile-info']}>
            <em>프로필 추가하기</em>
            <span>본인인증하셔야 합니다</span>
          </span>
        </Anchor>
      ) : null}
    </li>
  );
}
