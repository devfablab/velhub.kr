import Image from 'next/image';
import CheckCircleRoundedIcon from '@mui/icons-material/CheckCircleRounded';
import InfoOutlineRoundedIcon from '@mui/icons-material/InfoOutlineRounded';
import { getSupabaseAdmin } from '@/lib/clients/supabase';
import { formatMembershipPrice } from '@/lib/memberships/catalog';
import { hasMembershipFeature } from '@/lib/memberships/features';
import Anchor from '@/components/Anchor';
import IntroOpt from './introOpt';
import styles from '@/app/about.module.sass';

export type IntroCard = {
  title: string;
  description: string;
  icon: React.ReactNode;
  href?: string;
  isMembership?: boolean;
};

export type IntroStep = {
  title: string;
  description: string;
  icon: React.ReactNode;
};

export type IntroPlanRow = {
  label: string;
  description: string;
  price?: number;
};

export type IntroPlan = {
  title: string;
  description: string;
  icon: React.ReactNode;
  basic?: string;
  rows: IntroPlanRow[];
  totalLabel: string;
  totalPrice: number;
  regularPrice?: number;
  isHighlighted?: boolean;
};

type Columns = 'one' | 'two' | 'three' | 'four';

export const guideUrl = (slug: string) => `/luvelhub/b/${slug}`;

export function IntroPage({ children }: { children: React.ReactNode }) {
  return (
    <main className={styles.about}>
      <IntroOpt />
      {children}
    </main>
  );
}

export function IntroHero({
  eyebrow,
  title,
  description,
}: {
  eyebrow: string;
  title: React.ReactNode;
  description: string;
}) {
  return (
    <section className={`${styles.hero} ${styles['hero-compact']}`}>
      <Image src="/together.webp" alt="" fill preload sizes="100vw" className={styles['hero-background']} />
      <div className={styles.inner}>
        <span className={styles.eyebrow}>{eyebrow}</span>
        <h1>{title}</h1>
        <p>{description}</p>
      </div>
    </section>
  );
}

export function IntroSection({
  id,
  eyebrow,
  title,
  description,
  isBright,
  children,
}: {
  id?: string;
  eyebrow: string;
  title: string;
  description?: string;
  isBright?: boolean;
  children: React.ReactNode;
}) {
  return (
    <section id={id} className={`${styles.section} ${isBright ? styles['section-bright'] : ''}`}>
      <div className={styles.inner}>
        <header className={styles['section-header']} data-reveal>
          <span>{eyebrow}</span>
          <h2>{title}</h2>
          {description ? <p>{description}</p> : null}
        </header>
        {children}
      </div>
    </section>
  );
}

export function IntroCards({ items, columns }: { items: IntroCard[]; columns: Columns }) {
  return (
    <ul className={`${styles.cards} ${styles[`cards-${columns}`]}`}>
      {items.map((item, index) => (
        <li
          key={item.title}
          className={styles.card}
          style={{ '--reveal-order': index } as React.CSSProperties}
          data-reveal
        >
          <span className={styles.tile}>{item.icon}</span>
          <strong>{item.title}</strong>
          {item.isMembership ? <em className={styles.badge}>멤버십 기능</em> : null}
          <p>{item.description}</p>
          {item.href ? (
            <Anchor href={item.href} className={styles.more}>
              자세히 보기 <span aria-hidden="true">→</span>
            </Anchor>
          ) : null}
        </li>
      ))}
    </ul>
  );
}

export function IntroSteps({ steps, columns }: { steps: IntroStep[]; columns: Columns }) {
  return (
    <ol className={`${styles.cards} ${styles[`cards-${columns}`]}`}>
      {steps.map((step, index) => (
        <li
          key={step.title}
          className={styles.card}
          style={{ '--reveal-order': index } as React.CSSProperties}
          data-reveal
        >
          <span className={styles.tile}>{step.icon}</span>
          <span className={styles['step-label']}>{index + 1}단계</span>
          <strong>{step.title}</strong>
          <p>{step.description}</p>
        </li>
      ))}
    </ol>
  );
}

export function IntroNotes({ notes }: { notes: React.ReactNode[] }) {
  return (
    <ul className={styles.notes} data-reveal>
      {notes.map((note, index) => (
        <li key={index}>
          <CheckCircleRoundedIcon />
          <span>{note}</span>
        </li>
      ))}
    </ul>
  );
}

export function IntroPlans({ plans, columns }: { plans: IntroPlan[]; columns: Columns }) {
  return (
    <ul className={`${styles.cards} ${styles[`cards-${columns}`]}`}>
      {plans.map((plan, index) => (
        <li
          key={plan.title}
          className={`${styles.card} ${styles.plan} ${plan.isHighlighted ? styles['plan-highlighted'] : ''}`}
          style={{ '--reveal-order': index } as React.CSSProperties}
          data-reveal
        >
          <span className={styles.tile}>{plan.icon}</span>
          <strong>{plan.title}</strong>
          <p>{plan.description}</p>
          <ul className={styles['plan-rows']}>
            {plan.basic ? (
              <li>
                <span>
                  기본
                  <small>{plan.basic}</small>
                </span>
                <em>{formatMembershipPrice(0)}</em>
              </li>
            ) : null}
            {plan.rows.map((row) => (
              <li key={row.label}>
                <span>
                  {row.label}
                  <small>{row.description}</small>
                </span>
                {row.price === undefined ? null : <em>{formatMembershipPrice(row.price)}</em>}
              </li>
            ))}
          </ul>
          <div className={styles['plan-total']}>
            <span>{plan.totalLabel}</span>
            <span>
              {plan.regularPrice ? <del>{formatMembershipPrice(plan.regularPrice)}</del> : null}
              <b>{formatMembershipPrice(plan.totalPrice)}</b>
            </span>
          </div>
        </li>
      ))}
    </ul>
  );
}

export type IntroAction = {
  label: string;
  href: string;
};

export type IntroClosingState = {
  title: string;
  description: string;
  message?: string;
  actions?: IntroAction[];
};

export async function canOpenSite(stigmaId: string, siteType: 'blog' | 'community') {
  if (await hasMembershipFeature(stigmaId, 'owner_unlimited_sites')) {
    return true;
  }

  const siteCountResult = await getSupabaseAdmin()
    .from('rhizomes')
    .select('id', { count: 'exact', head: true })
    .eq('owner_id', stigmaId)
    .eq('site_type', siteType);

  return (siteCountResult.count ?? 0) < 1;
}

export function IntroClosing({ title, description, message, actions }: IntroClosingState) {
  const closingActions = actions ?? [{ label: '회원가입', href: '/auth/sign-up' }];

  return (
    <section className={styles.closing}>
      <div className={styles.inner}>
        <h2>{title}</h2>
        <p>{description}</p>
        {message ? (
          <p className={styles['closing-message']}>
            <InfoOutlineRoundedIcon />
            <span>{message}</span>
          </p>
        ) : null}
        <div className={styles.buttons}>
          <Anchor href="/" className={styles['button-outline']}>
            뒤로가기
          </Anchor>
          {closingActions.map((action) => (
            <Anchor key={action.href} href={action.href} className={styles['button-primary']}>
              {action.label}
            </Anchor>
          ))}
        </div>
      </div>
    </section>
  );
}
