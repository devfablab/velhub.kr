import type { Metadata } from 'next';
import AutoStoriesRoundedIcon from '@mui/icons-material/AutoStoriesRounded';
import CreditCardRoundedIcon from '@mui/icons-material/CreditCardRounded';
import FolderSpecialRoundedIcon from '@mui/icons-material/FolderSpecialRounded';
import LocalLibraryRoundedIcon from '@mui/icons-material/LocalLibraryRounded';
import LoginRoundedIcon from '@mui/icons-material/LoginRounded';
import PersonAddRoundedIcon from '@mui/icons-material/PersonAddRounded';
import VerifiedUserRoundedIcon from '@mui/icons-material/VerifiedUserRounded';
import VisibilityOffRoundedIcon from '@mui/icons-material/VisibilityOffRounded';
import {
  AFFETTO_PACKAGE_PRICE,
  getMembershipFeature,
  getMembershipFeatures,
  type MembershipFeatureKey,
} from '@/lib/memberships/catalog';
import { getMembershipFeatures as getUserMembershipFeatures } from '@/lib/memberships/features';
import { originTitle, Seo } from '@/lib/seo';
import { getCurrentStigma } from '@/lib/session/utils';
import {
  guideUrl,
  type IntroCard,
  IntroCards,
  IntroClosing,
  IntroHero,
  IntroNotes,
  IntroPage,
  type IntroPlan,
  IntroPlans,
  IntroSection,
  type IntroStep,
  IntroSteps,
  type IntroClosingState,
} from '../introParts';

const affettoFeatures = getMembershipFeatures('affetto');

const featureDescriptions: Partial<Record<MembershipFeatureKey, string>> = {
  affetto_hide_ads: '데브허브와 이용 중인 사이트에서 광고를 숨겨요.',
  affetto_favorite_folders: '저장한 사이트와 글을 폴더별로 나누어 정리해요.',
  affetto_my_posts: '여러 사이트에 쓴 글을 독자의 서재에서 모아 보고, 고치거나 지워요.',
};

const plans: IntroPlan[] = [
  {
    title: '아페토 멤버십',
    description: '독서와 즐겨찾기 관리를 위한 기능을 이용해요.',
    icon: <AutoStoriesRoundedIcon />,
    basic: '기본 즐겨찾기 기능을 이용할 수 있어요.',
    rows: affettoFeatures.map((feature) => ({
      label: feature.label,
      description: featureDescriptions[feature.key] ?? '',
      price: feature.price,
    })),
    totalLabel: '세 기능 모두',
    regularPrice: affettoFeatures.reduce((total, feature) => total + feature.price, 0),
    totalPrice: AFFETTO_PACKAGE_PRICE,
    isHighlighted: true,
  },
];

const featureItems: IntroCard[] = [
  {
    title: '광고 없이 읽기',
    description: '데브허브와 이용 중인 사이트에서 광고 없이 글에만 집중해요.',
    icon: <VisibilityOffRoundedIcon />,
  },
  {
    title: '즐겨찾기 폴더',
    description: '저장한 사이트와 글을 주제별 폴더로 나눠 두고 다시 찾아 읽어요.',
    icon: <FolderSpecialRoundedIcon />,
    href: guideUrl('626399929845'),
  },
  {
    title: '독자의 서재',
    description: '여러 사이트에 쓴 내 글을 한곳에 모아 보고, 고치거나 지워요.',
    icon: <LocalLibraryRoundedIcon />,
    href: guideUrl('626399929845'),
  },
  {
    title: '작가 팔로우',
    description: '독자의 서재를 이용하면 좋아하는 작가의 서재를 팔로우할 수 있어요.',
    icon: <PersonAddRoundedIcon />,
  },
];

const steps: IntroStep[] = [
  {
    title: '회원가입과 로그인',
    description: '먼저 데브허브 계정을 만들어요.',
    icon: <LoginRoundedIcon />,
  },
  {
    title: '본인인증',
    description: '멤버십을 결제하려면 본인인증이 필요해요.',
    icon: <VerifiedUserRoundedIcon />,
  },
  {
    title: '기능 고르고 결제',
    description: '필요한 기능만 골라 결제하면 바로 이용할 수 있어요.',
    icon: <CreditCardRoundedIcon />,
  },
];

export async function generateMetadata(): Promise<Metadata> {
  const timestamp = Date.now();

  return Seo({
    pageTitles: `독자 멤버십 소개 - ${originTitle}`,
    pageTitle: '독자 멤버십 소개',
    pageDescription: '좋아하는 글을 편하게 읽고 모아 두는 데브허브 독자 멤버십을 소개해요.',
    pageImg: `https://velhub.xyz/og-about.webp?ts=${timestamp}`,
    pagePath: '/about/user-membership',
  });
}

async function getClosingState(): Promise<IntroClosingState> {
  const currentStigma = await getCurrentStigma();

  if (!currentStigma) {
    return {
      title: '지금 독자 멤버십을 시작해 보세요',
      description: '회원가입하고 로그인하면 필요한 기능을 골라 이용할 수 있어요.',
    };
  }

  const userFeatures = await getUserMembershipFeatures(currentStigma.stigmaId).catch(
    () => new Set<MembershipFeatureKey>(),
  );
  const usingLabels = [...userFeatures]
    .filter((featureKey) => featureKey.startsWith('affetto_'))
    .map((featureKey) => getMembershipFeature(featureKey)?.label)
    .filter((label): label is string => Boolean(label));

  if (usingLabels.length > 0) {
    return {
      title: '독자 멤버십을 이용하고 있어요',
      description: '이용 중인 멤버십과 결제 내역은 마이허브에서 확인할 수 있어요.',
      message: `지금 이용 중인 기능: ${usingLabels.join(', ')}`,
      actions: [{ label: '멤버십 상태 확인', href: '/hub/purchase/memberships' }],
    };
  }

  return {
    title: '지금 독자 멤버십을 시작해 보세요',
    description: '필요한 기능만 골라 바로 이용할 수 있어요.',
    actions: [{ label: '멤버십 가입하기', href: '/memberships/user' }],
  };
}

export default async function Page() {
  const closingState = await getClosingState();

  return (
    <IntroPage>
      <IntroHero
        eyebrow="독자 멤버십"
        title={
          <>
            읽는 즐거움을 위한
            <br />
            독자 멤버십
          </>
        }
        description="광고 없이 읽고, 좋아하는 글을 정리하고, 내가 쓴 글을 한곳에 모아요. 필요한 기능만 골라 이용해요."
      />

      <IntroSection
        eyebrow="멤버십 고르기"
        title="필요한 기능만 골라요"
        description="기능을 하나씩 고를 수도 있고, 모두 골라 더 가볍게 이용할 수도 있어요."
      >
        <IntroPlans plans={plans} columns="one" />
        <IntroNotes notes={['가격은 한 달 기준이에요.']} />
      </IntroSection>

      <IntroSection
        eyebrow="멤버십 기능"
        title="멤버십으로 더 할 수 있는 것"
        description="읽고, 모으고, 다시 찾는 일을 더 편하게 만들어요."
        isBright
      >
        <IntroCards items={featureItems} columns="four" />
      </IntroSection>

      <IntroSection
        id="conditions"
        eyebrow="가입 조건"
        title="독자 멤버십은 이렇게 시작해요"
        description="회원가입하고 본인인증을 마치면 바로 이용할 수 있어요."
      >
        <IntroSteps steps={steps} columns="three" />
        <IntroNotes notes={['멤버십 결제는 데브허브 정책상 만 14세 이상부터 할 수 있어요.']} />
      </IntroSection>

      <IntroClosing {...closingState} />
    </IntroPage>
  );
}
