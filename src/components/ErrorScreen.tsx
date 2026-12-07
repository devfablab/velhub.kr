'use client';

import { useEffect, useState } from 'react';
import { Box } from '@mui/material';
import Anchor from '@/components/Anchor';
import styles from '@/app/error.module.sass';

export default function ErrorScreen({
  linkLabel,
  backLink,
  errorCode,
  message,
}: {
  linkLabel?: string;
  backLink?: string;
  errorCode: number;
  message?: string;
}) {
  const [occurredAt] = useState(() => new Date().toISOString());
  const occurredAtLabel = `${occurredAt.slice(0, 10)} ${occurredAt.slice(11, 19)} UTC`;
  useEffect(() => {
    document.documentElement.setAttribute('data-error', 'true');
    return () => document.documentElement.removeAttribute('data-error');
  }, []);
  return (
    <main>
      <div className="container">
        <div className="content">
          <div className={styles['page-error']}>
            {errorCode === 404 && backLink ? (
              <>
                <div className={styles.header}>
                  <div className={styles.headline}>
                    <h1>오류 HTTP 404</h1>
                    <time dateTime={occurredAt} suppressHydrationWarning>
                      {occurredAtLabel}
                    </time>
                  </div>
                  <p>페이지가 없는 사유로 인한 이용 불가</p>
                </div>
                <div className={styles.body}>
                  <p>{message || '삭제되었거나 존재하지 않는 페이지입니다.'}</p>
                  <Box>
                    <Anchor href={backLink} className="button small action" style={{ display: 'inline-flex' }}>
                      {linkLabel}
                    </Anchor>
                  </Box>
                </div>
              </>
            ) : (
              <>
                <div className={styles.header}>
                  <div className={styles.headline}>
                    <h1>오류 HTTP 403</h1>
                    <time dateTime={occurredAt} suppressHydrationWarning>
                      {occurredAtLabel}
                    </time>
                  </div>
                  <p>권한이 없는 사유로 인한 이용 불가</p>
                </div>
                <div className={styles.body}>
                  <p>접근 권한이 없는 사용자입니다.</p>
                </div>
              </>
            )}
            <div className={styles.footer}>
              <p>Platform operation & maintenance by velhub / DEV1L.studios</p>
            </div>
          </div>
        </div>
      </div>
    </main>
  );
}
