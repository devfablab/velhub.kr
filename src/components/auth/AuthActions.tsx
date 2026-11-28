'use client';

import ArticleOutlinedIcon from '@mui/icons-material/ArticleOutlined';
import AutoStoriesOutlinedIcon from '@mui/icons-material/AutoStoriesOutlined';
import HistoryEduOutlinedIcon from '@mui/icons-material/HistoryEduOutlined';
import InterestsOutlinedIcon from '@mui/icons-material/InterestsOutlined';
import WorkspacePremiumOutlinedIcon from '@mui/icons-material/WorkspacePremiumOutlined';
import { Avatar, useMediaQuery, useTheme } from '@mui/material';
import { maskEmail } from '@/lib/utils';
import { useAuthState } from '@/components/auth/AuthStateProvider';
import Anchor from '../Anchor';
import styles from '@/app/aside.module.sass';

export type AuthActionsProfile = {
  isLoggedIn: boolean;
  email: string | null;
  userName: string | null;
  avatar: string | null;
};

export default function AuthActions({ initialProfile }: { initialProfile: AuthActionsProfile | null }) {
  const { isAuthenticated } = useAuthState();
  const theme = useTheme();
  const isNotMobile = useMediaQuery(theme.breakpoints.up('lg'));

  if (initialProfile?.isLoggedIn && isAuthenticated) {
    return (
      <>
        {isNotMobile ? (
          <div className={`${styles['user-info']} paper`}>
            <div className={styles.avatar}>
              <Avatar src={initialProfile.avatar || '/broken-image.jpg'} alt={initialProfile.userName ?? ''} />
            </div>

            <div className={styles.info}>
              <div className={styles['info-detail']}>
                <em>{initialProfile.userName}</em>
                <cite>{maskEmail(initialProfile.email ?? '')}</cite>
              </div>
              <div className={styles.button}>
                <Anchor href="/settings" className="button small cancel">
                  프로필 설정
                </Anchor>
              </div>
            </div>
          </div>
        ) : null}
        <div className={`paper ${styles['new-paper']}`}>
          <ol>
            <li>
              <Anchor href="/new/blog">
                <ArticleOutlinedIcon />
                <span>블로그 개설하기</span>
              </Anchor>
            </li>
            <li>
              <Anchor href="/new/community">
                <InterestsOutlinedIcon />
                <span>커뮤니티 개설하기</span>
              </Anchor>
            </li>
          </ol>
          <div className={styles.anchor}>
            <Anchor href="/creator">
              <HistoryEduOutlinedIcon />
              <span>작가 신청하기</span>
            </Anchor>
          </div>
          <ol>
            <ol>
              <li>
                <Anchor href="/memberships/creator">
                  <WorkspacePremiumOutlinedIcon />
                  <span>창작자 멤버십</span>
                </Anchor>
              </li>
              <li>
                <Anchor href="/memberships/user">
                  <AutoStoriesOutlinedIcon />
                  <span>독자 멤버십</span>
                </Anchor>
              </li>
            </ol>
          </ol>
        </div>
      </>
    );
  }

  return (
    <>
      {isNotMobile ? (
        <div className={`${styles['user-status']} ${styles.join} paper`}>
          <Anchor href="/auth/sign-up" className="button medium submit">
            회원가입
          </Anchor>
        </div>
      ) : null}
      <div className={`paper ${styles['new-paper']}`}>
        <ol>
          <li>
            <Anchor href="/about/blog">
              <ArticleOutlinedIcon />
              <span>블로그 개설하기</span>
            </Anchor>
          </li>
          <li>
            <Anchor href="/about/community">
              <InterestsOutlinedIcon />
              <span>커뮤니티 개설하기</span>
            </Anchor>
          </li>
        </ol>
        <div className={styles.anchor}>
          <Anchor href="/about/creator">
            <HistoryEduOutlinedIcon />
            <span>작가 신청하기</span>
          </Anchor>
        </div>
        <ol>
          <ol>
            <li>
              <Anchor href="/about/creator-membership">
                <WorkspacePremiumOutlinedIcon />
                <span>창작자 멤버십</span>
              </Anchor>
            </li>
            <li>
              <Anchor href="/about/user-membership">
                <AutoStoriesOutlinedIcon />
                <span>독자 멤버십</span>
              </Anchor>
            </li>
          </ol>
        </ol>
      </div>
    </>
  );
}
