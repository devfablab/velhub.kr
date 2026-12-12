import type { Metadata } from 'next';
import AccountBalanceRoundedIcon from '@mui/icons-material/AccountBalanceRounded';
import AutoStoriesRoundedIcon from '@mui/icons-material/AutoStoriesRounded';
import BookmarkAddedRoundedIcon from '@mui/icons-material/BookmarkAddedRounded';
import HistoryEduRoundedIcon from '@mui/icons-material/HistoryEduRounded';
import LocalLibraryRoundedIcon from '@mui/icons-material/LocalLibraryRounded';
import LoginRoundedIcon from '@mui/icons-material/LoginRounded';
import PaymentsRoundedIcon from '@mui/icons-material/PaymentsRounded';
import SubscriptionsRoundedIcon from '@mui/icons-material/SubscriptionsRounded';
import VerifiedUserRoundedIcon from '@mui/icons-material/VerifiedUserRounded';
import VolunteerActivismRoundedIcon from '@mui/icons-material/VolunteerActivismRounded';
import WorkspacePremiumRoundedIcon from '@mui/icons-material/WorkspacePremiumRounded';
import { getSupabaseAdmin } from '@/lib/clients/supabase';
import { originTitle, Seo } from '@/lib/seo';
import { getAuthorState } from '@/lib/session/author';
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
  IntroSection,
  type IntroStep,
  IntroSteps,
  type IntroClosingState,
} from '../introParts';

const earningItems: IntroCard[] = [
  {
    title: '블로그 구독 받기',
    description: '내 1인 블로그를 매월 구독하는 독자를 만나요.',
    icon: <SubscriptionsRoundedIcon />,
    href: guideUrl('019769758768'),
  },
  {
    title: '구독 연재 맡기',
    description: '구독 연재를 열거나 담당 작가가 되어 연재를 이어가요.',
    icon: <AutoStoriesRoundedIcon />,
    href: guideUrl('019769758768'),
  },
  {
    title: '포스팅 소장',
    description: '독자가 읽고 싶은 글만 한 편씩 사서 계속 볼 수 있어요.',
    icon: <BookmarkAddedRoundedIcon />,
    href: guideUrl('019769758768'),
  },
  {
    title: '후원 받기',
    description: '블로그, 연재, 글을 응원하는 독자에게 후원과 후원 댓글을 받아요.',
    icon: <VolunteerActivismRoundedIcon />,
  },
];

const activityItems: IntroCard[] = [
  {
    title: '수익 정산',
    description: '구독, 소장, 후원으로 받은 금액을 정산받고, 수익 내역을 마이허브에서 확인해요.',
    icon: <PaymentsRoundedIcon />,
  },
  {
    title: '작가의 서재',
    description: '여러 사이트에 쓴 내 글을 한곳에 모으고, 나를 좋아하는 독자가 팔로우할 수 있어요.',
    icon: <LocalLibraryRoundedIcon />,
    href: guideUrl('626399929845'),
  },
  {
    title: '크리에이터 멤버십',
    description: '라운지 노출, 서재 꾸미기, 연재글 모아 보여주기로 작가 활동을 넓혀요.',
    icon: <WorkspacePremiumRoundedIcon />,
    href: '/about/creator-membership',
    isMembership: true,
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
    description: '작가 신청을 하려면 본인인증이 필요해요.',
    icon: <VerifiedUserRoundedIcon />,
  },
  {
    title: '정산 정보 입력',
    description: '개인, 개인사업자, 법인 중에서 고르고 정산받을 계좌와 정산 안내 이메일을 입력해요.',
    icon: <AccountBalanceRoundedIcon />,
  },
  {
    title: '작가 활동 시작',
    description: '정산 정보가 확인되면 작가로 활동할 수 있어요.',
    icon: <HistoryEduRoundedIcon />,
  },
];

export async function generateMetadata(): Promise<Metadata> {
  const timestamp = Date.now();

  return Seo({
    pageTitles: `작가 소개 - ${originTitle}`,
    pageTitle: '작가 소개',
    pageDescription: '데브허브 작가가 되면 할 수 있는 것과 작가 신청 방법을 알려드려요.',
    pageImg: `https://velhub.xyz/og-about.webp?ts=${timestamp}`,
    pagePath: '/about/creator',
  });
}

async function getClosingState(): Promise<IntroClosingState> {
  const currentStigma = await getCurrentStigma();

  if (!currentStigma) {
    return {
      title: '지금 작가로 시작해 보세요',
      description: '회원가입하고 본인인증을 마치면 바로 작가 신청을 할 수 있어요.',
    };
  }

  const { isAuthor } = await getAuthorState(currentStigma.stigmaId);

  if (isAuthor) {
    return {
      title: '작가로 활동하고 있어요',
      description: '독자의 응원으로 창작을 계속 이어가 보세요.',
      message: '이미 작가로 활동하고 있어요.',
      actions: [{ label: '작가 정보 보기', href: '/creator' }],
    };
  }

  if (await hasSettlement(currentStigma.stigmaId)) {
    return {
      title: '작가 신청을 확인하고 있어요',
      description: '신청 결과가 나오면 작가로 활동할 수 있어요.',
      message: '작가 신청이 접수되어 신청 결과를 확인하는 중이에요.',
      actions: [{ label: '신청 상태 보기', href: '/creator' }],
    };
  }

  return {
    title: '지금 작가로 시작해 보세요',
    description: '작가 신청을 하고 독자의 응원으로 창작을 이어가 보세요.',
    actions: [{ label: '작가 신청하기', href: '/creator' }],
  };
}

async function hasSettlement(stigmaId: string) {
  const supabaseAdmin = getSupabaseAdmin();
  const identityResult = await supabaseAdmin
    .from('profile_identities')
    .select('id')
    .eq('user_id', stigmaId)
    .maybeSingle();

  if (identityResult.error || !identityResult.data) {
    return false;
  }

  const settlementResult = await supabaseAdmin
    .from('chorogons_banque')
    .select('id')
    .eq('chorogon_id', identityResult.data.id)
    .maybeSingle();

  return Boolean(settlementResult.data);
}

export default async function Page() {
  const closingState = await getClosingState();

  return (
    <IntroPage>
      <IntroHero
        eyebrow="작가"
        title={
          <>
            쓰는 일이
            <br />
            계속 이어지도록
          </>
        }
        description="작가가 되면 독자의 구독, 소장, 후원으로 창작을 이어갈 수 있어요. 작가로 활동하면 할 수 있는 것들을 모았어요."
      />

      <IntroSection
        eyebrow="수익 활동"
        title="독자의 응원을 수익으로"
        description="좋아하는 글을 응원하는 독자의 마음이 계속 쓸 수 있는 힘이 돼요."
      >
        <IntroCards items={earningItems} columns="four" />
      </IntroSection>

      <IntroSection
        eyebrow="작가 활동"
        title="작가로 활동하면"
        description="받은 금액을 정산받고, 흩어진 내 글을 한곳에 모아 보여줘요."
        isBright
      >
        <IntroCards items={activityItems} columns="three" />
      </IntroSection>

      <IntroSection
        id="conditions"
        eyebrow="신청 조건"
        title="작가는 이렇게 신청해요"
        description="본인인증을 하고 정산 정보를 입력하면 신청할 수 있어요."
      >
        <IntroSteps steps={steps} columns="four" />
        <IntroNotes
          notes={[
            '작가 신청은 관련 법률에 따라 만 14세 이상부터 할 수 있어요.',
            '만 19세 미만은 법정대리인 동의와 가족관계증명서가 필요해요.',
            <>
              블로그가 아직 없다면 블로그부터 열어 보세요. <Anchor href="/about/blog">블로그 소개 보기</Anchor>
            </>,
          ]}
        />
      </IntroSection>

      <IntroClosing {...closingState} />
    </IntroPage>
  );
}
