'use client';

import { useEffect, useState } from 'react';
import ErrorOutlineRoundedIcon from '@mui/icons-material/ErrorOutlineRounded';
import { switchProfile } from '@/lib/auth/profileSwitch';
import Anchor from '@/components/Anchor';
import { ProfileChips, type SwitchableProfile, useSwitchableProfiles } from '@/components/auth/ProfileSwitcher';
import Avatar from '@/components/customUI/Avatar';
import { LoadingIndicator } from '@/components/LoadingIndicator';
import styles from '@/app/auth.module.sass';

export default function ProfileSelect() {
  const { profiles, isLoaded } = useSwitchableProfiles(true);
  const [switchingId, setSwitchingId] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState('');

  useEffect(() => {
    if (isLoaded && profiles.length === 0) {
      window.location.replace('/auth/sign-in');
    }
  }, [isLoaded, profiles.length]);

  async function handleSelect(profile: SwitchableProfile) {
    if (switchingId) return;

    setSwitchingId(profile.stigmaId);
    setErrorMessage('');

    try {
      if (profile.isCurrent) {
        window.location.href = '/';
        return;
      }

      await switchProfile(profile.stigmaId);
    } catch (error) {
      setErrorMessage(error instanceof Error ? error.message : '프로필을 전환하지 못했습니다.');
      setSwitchingId(null);
    }
  }

  if (!isLoaded || profiles.length === 0) {
    return (
      <>
        <LoadingIndicator size={24} />
        프로필을 불러오는 중입니다...
      </>
    );
  }

  return (
    <div className={styles['profile-select-container']}>
      <ul className={`${styles['profile-select']} paper`}>
        {profiles.map((profile) => (
          <li key={profile.stigmaId}>
            <button
              type="button"
              className={styles.profile}
              onClick={() => void handleSelect(profile)}
              disabled={Boolean(switchingId)}
            >
              <Avatar src={profile.avatar || '/broken-image.jpg'} alt={profile.userName} />
              <span className={styles['profile-info']}>
                <em>{profile.userName}</em>
                <span>{profile.maskedEmail}</span>
                <ProfileChips profile={profile} isSwitching={switchingId === profile.stigmaId} />
              </span>
            </button>
          </li>
        ))}
      </ul>
      {errorMessage ? (
        <p className="alert error">
          <ErrorOutlineRoundedIcon />
          <span>{errorMessage}</span>
        </p>
      ) : null}
      <p>
        <Anchor href="/auth/sign-in" className="link-normal">
          다른 계정으로 로그인
        </Anchor>
        <span> 또는</span>
        <Anchor href="/auth/sign-up" className="link-normal">
          가입하기
        </Anchor>
      </p>
    </div>
  );
}
