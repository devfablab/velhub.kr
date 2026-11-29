import type { Metadata } from 'next';
import AllInclusiveRoundedIcon from '@mui/icons-material/AllInclusiveRounded';
import AutoAwesomeRoundedIcon from '@mui/icons-material/AutoAwesomeRounded';
import CreditCardRoundedIcon from '@mui/icons-material/CreditCardRounded';
import HistoryEduRoundedIcon from '@mui/icons-material/HistoryEduRounded';
import LanguageRoundedIcon from '@mui/icons-material/LanguageRounded';
import LocalLibraryRoundedIcon from '@mui/icons-material/LocalLibraryRounded';
import LoginRoundedIcon from '@mui/icons-material/LoginRounded';
import StorefrontRoundedIcon from '@mui/icons-material/StorefrontRounded';
import VerifiedUserRoundedIcon from '@mui/icons-material/VerifiedUserRounded';
import ViewModuleRoundedIcon from '@mui/icons-material/ViewModuleRounded';
import WorkspacePremiumRoundedIcon from '@mui/icons-material/WorkspacePremiumRounded';
import {
  getMembershipFeature,
  getMembershipFeatures,
  MEMBERSHIP_PACKAGE_PRICE,
  type MembershipFeatureKey,
} from '@/lib/memberships/catalog';
import { getMembershipFeatures as getUserMembershipFeatures } from '@/lib/memberships/features';
import { originTitle, Seo } from '@/lib/seo';
import { getCurrentStigma } from '@/lib/session/utils';
import Anchor from '@/components/Anchor';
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

const ownerFeatures = getMembershipFeatures('owner');
const creatorFeatures = getMembershipFeatures('creator');

const featureDescriptions: Partial<Record<MembershipFeatureKey, string>> = {
  owner_lounge: '라운지에 사이트를 올려 새로운 방문자를 만나요.',
  owner_domain: '내가 가진 도메인을 사이트 주소로 연결해요.',
  owner_unlimited_sites: '블로그와 커뮤니티를 2개 이상 열 수 있어요.',
  creator_lounge: '라운지에서 내 사이트와 연재글을 소개해요.',
  creator_branding: '작가의 서재에 커버 이미지, 소개, 링크를 꾸며요.',
  creator_posts: '여러 사이트에 쓴 연재글을 작가의 서재에 모아 보여줘요.',
};

function sumPrice(features: typeof ownerFeatures) {
  return features.reduce((total, feature) => total + feature.price, 0);
}

function joinLabels(features: typeof ownerFeatures) {
  return features.map((feature) => feature.label).join(', ');
}

function toRows(features: typeof ownerFeatures) {
  return features.map((feature) => ({
    label: feature.label,
    description: featureDescriptions[feature.key] ?? '',
    price: feature.price,
  }));
}

const plans: IntroPlan[] = [
  {
    title: '오너 멤버십',
    description: '사이트 운영에 필요한 기능을 이용해요.',
    icon: <StorefrontRoundedIcon />,
    basic: '블로그와 커뮤니티를 각각 1개 열 수 있어요.',
    rows: toRows(ownerFeatures),
    totalLabel: '세 기능 모두',
    regularPrice: sumPrice(ownerFeatures),
    totalPrice: MEMBERSHIP_PACKAGE_PRICE.owner,
  },
  {
    title: '크리에이터 멤버십',
    description: '작가 활동을 위한 기능을 이용해요.',
    icon: <HistoryEduRoundedIcon />,
    basic: '작가 신청과 작가 활동으로 수익을 낼 수 있어요.',
    rows: toRows(creatorFeatures),
    totalLabel: '세 기능 모두',
    regularPrice: sumPrice(creatorFeatures),
    totalPrice: MEMBERSHIP_PACKAGE_PRICE.creator,
  },
  {
    title: '올인원 멤버십',
    description: '오너와 크리에이터 기능을 함께 이용해요.',
    icon: <AllInclusiveRoundedIcon />,
    rows: [
      { label: '오너 기능 2개 이상', description: `${joinLabels(ownerFeatures)} 중에서 골라요.` },
      { label: '크리에이터 기능 2개 이상', description: `${joinLabels(creatorFeatures)} 중에서 골라요.` },
    ],
    totalLabel: '여섯 기능 모두 골라도',
    regularPrice: MEMBERSHIP_PACKAGE_PRICE.owner + MEMBERSHIP_PACKAGE_PRICE.creator,
    totalPrice: MEMBERSHIP_PACKAGE_PRICE.all_in_one,
    isHighlighted: true,
  },
];

const featureItems: IntroCard[] = [
  {
    title: '라운지에 알리기',
    description: '새로 문을 연 사이트, 요즘 뜨는 글이 모이는 라운지에 내 사이트와 연재글을 올려요.',
    icon: <AutoAwesomeRoundedIcon />,
    href: guideUrl('783455240890'),
  },
  {
    title: '내 도메인으로',
    description: '내가 가진 도메인으로 블로그를 운영하고, 검색엔진과 Google Analytics를 연결해요.',
    icon: <LanguageRoundedIcon />,
    href: guideUrl('307667976683'),
  },
  {
    title: '사이트 더 열기',
    description: '주제가 다른 블로그나 커뮤니티를 더 열어 따로 운영해요.',
    icon: <ViewModuleRoundedIcon />,
  },
  {
    title: '작가의 서재 꾸미기',
    description: '커버 이미지, 소개, 링크로 작가의 서재를 나답게 꾸며요.',
    icon: <LocalLibraryRoundedIcon />,
    href: guideUrl('626399929845'),
  },
  {
    title: '연재글 모아 보여주기',
    description: '여러 사이트에 흩어진 연재글을 작가의 서재 한곳에서 보여줘요.',
    icon: <WorkspacePremiumRoundedIcon />,
    href: guideUrl('626399929845'),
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
    title: '사이트 열기 또는 작가 신청',
    description: '오너 멤버십은 운영 중인 사이트가, 크리에이터 멤버십은 작가 신청이 있어야 해요.',
    icon: <HistoryEduRoundedIcon />,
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
    pageTitles: `창작자 멤버십 소개 - ${originTitle}`,
    pageTitle: '창작자 멤버십 소개',
    pageDescription: '사이트를 운영하고 글을 쓰는 사람을 위한 데브허브 창작자 멤버십을 소개해요.',
    pageImg: `https://velhub.xyz/og-about.webp?ts=${timestamp}`,
    pagePath: '/about/creator-membership',
  });
}

async function getClosingState(): Promise<IntroClosingState> {
  const currentStigma = await getCurrentStigma();

  if (!currentStigma) {
    return {
      title: '지금 창작자 멤버십을 시작해 보세요',
      description: '회원가입하고 로그인하면 필요한 멤버십을 골라 이용할 수 있어요.',
    };
  }

  const userFeatures = await getUserMembershipFeatures(currentStigma.stigmaId).catch(
    () => new Set<MembershipFeatureKey>(),
  );
  const usingLabels = [...userFeatures]
    .filter((featureKey) => featureKey.startsWith('owner_') || featureKey.startsWith('creator_'))
    .map((featureKey) => getMembershipFeature(featureKey)?.label)
    .filter((label): label is string => Boolean(label));

  if (usingLabels.length > 0) {
    return {
      title: '창작자 멤버십을 이용하고 있어요',
      description: '이용 중인 멤버십과 결제 내역은 마이허브에서 확인할 수 있어요.',
      message: `지금 이용 중인 기능: ${usingLabels.join(', ')}`,
      actions: [{ label: '멤버십 상태 확인', href: '/hub/purchase/memberships' }],
    };
  }

  return {
    title: '지금 창작자 멤버십을 시작해 보세요',
    description: '필요한 기능만 골라 바로 이용할 수 있어요.',
    actions: [{ label: '멤버십 가입하기', href: '/memberships/creator' }],
  };
}

export default async function Page() {
  const closingState = await getClosingState();

  return (
    <IntroPage>
      <IntroHero
        eyebrow="창작자 멤버십"
        title={
          <>
            운영하고 쓰는 사람을 위한
            <br />
            창작자 멤버십
          </>
        }
        description="사이트를 더 많은 사람에게 알리고, 작가 활동을 넓히는 기능을 필요한 것만 골라 이용해요."
      />

      <IntroSection
        eyebrow="멤버십 고르기"
        title="필요한 기능만 골라요"
        description="기능을 하나씩 고를 수도 있고, 모두 골라 더 가볍게 이용할 수도 있어요."
      >
        <IntroPlans plans={plans} columns="three" />
        <IntroNotes
          notes={[
            '가격은 한 달 기준이에요.',
            '오너 기능과 크리에이터 기능을 각각 2개 이상 고르면 올인원 멤버십으로 바뀌어요.',
          ]}
        />
      </IntroSection>

      <IntroSection
        eyebrow="멤버십 기능"
        title="멤버십으로 더 할 수 있는 것"
        description="사이트와 작가 활동을 더 넓게 알리고 나답게 보여줘요."
        isBright
      >
        <IntroCards items={featureItems} columns="three" />
      </IntroSection>

      <IntroSection
        id="conditions"
        eyebrow="가입 조건"
        title="창작자 멤버십은 이렇게 시작해요"
        description="고른 멤버십에 맞는 조건을 갖추면 바로 이용할 수 있어요."
      >
        <IntroSteps steps={steps} columns="four" />
        <IntroNotes
          notes={[
            '멤버십 결제는 데브허브 정책상 만 14세 이상부터 할 수 있어요.',
            <>
              오너 멤버십은 운영 중인 블로그나 커뮤니티가 있어야 이용할 수 있어요.{' '}
              <Anchor href="/about/blog">블로그 소개 보기</Anchor>
            </>,
            <>
              크리에이터 멤버십은 작가만 이용할 수 있어요. <Anchor href="/about/creator">작가 소개 보기</Anchor>
            </>,
            '올인원 멤버십은 운영 중인 사이트가 있으면서 작가인 경우 이용할 수 있어요.',
          ]}
        />
      </IntroSection>

      <IntroClosing {...closingState} />
    </IntroPage>
  );
}
