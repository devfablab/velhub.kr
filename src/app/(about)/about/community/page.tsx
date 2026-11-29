import type { Metadata } from 'next';
import AutoAwesomeRoundedIcon from '@mui/icons-material/AutoAwesomeRounded';
import CelebrationRoundedIcon from '@mui/icons-material/CelebrationRounded';
import DashboardCustomizeRoundedIcon from '@mui/icons-material/DashboardCustomizeRounded';
import EditNoteRoundedIcon from '@mui/icons-material/EditNoteRounded';
import EmojiEventsRoundedIcon from '@mui/icons-material/EmojiEventsRounded';
import HowToRegRoundedIcon from '@mui/icons-material/HowToRegRounded';
import InsightsRoundedIcon from '@mui/icons-material/InsightsRounded';
import LockRoundedIcon from '@mui/icons-material/LockRounded';
import LoginRoundedIcon from '@mui/icons-material/LoginRounded';
import MailRoundedIcon from '@mui/icons-material/MailRounded';
import ManageAccountsRoundedIcon from '@mui/icons-material/ManageAccountsRounded';
import MilitaryTechRoundedIcon from '@mui/icons-material/MilitaryTechRounded';
import PollRoundedIcon from '@mui/icons-material/PollRounded';
import PublicRoundedIcon from '@mui/icons-material/PublicRounded';
import QuestionAnswerRoundedIcon from '@mui/icons-material/QuestionAnswerRounded';
import RuleRoundedIcon from '@mui/icons-material/RuleRounded';
import ShieldRoundedIcon from '@mui/icons-material/ShieldRounded';
import TuneRoundedIcon from '@mui/icons-material/TuneRounded';
import VerifiedUserRoundedIcon from '@mui/icons-material/VerifiedUserRounded';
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
  IntroSection,
  type IntroStep,
  IntroSteps,
  canOpenSite,
  type IntroClosingState,
} from '../introParts';

const typeItems: IntroCard[] = [
  {
    title: '오픈가입 커뮤니티',
    description: '누구나 가입 신청을 할 수 있어요. 가입 신청 기간과 가입 질문을 정해 받을 사람을 고를 수 있어요.',
    icon: <PublicRoundedIcon />,
    href: guideUrl('3220865270'),
  },
  {
    title: '초대가입 커뮤니티',
    description: '운영자가 초대한 사람만 들어와요. 가까운 사람끼리 조용히 모이기 좋아요.',
    icon: <MailRoundedIcon />,
    href: guideUrl('3220865270'),
  },
];

const writingItems: IntroCard[] = [
  {
    title: '네 가지 게시판',
    description: '일반, 갤러리, 유튜브, 피드 게시판 중에서 이야기에 맞는 모양을 골라요.',
    icon: <DashboardCustomizeRoundedIcon />,
  },
  {
    title: '편하게 쓰는 에디터',
    description: '마크다운과 일반 편집을 오가며 쓰고, 미리보기를 나란히 보며 다듬어요.',
    icon: <EditNoteRoundedIcon />,
  },
  {
    title: '투표',
    description: '글에 투표를 붙여 멤버들의 생각을 모아요. 항목마다 이미지를 넣을 수 있어요.',
    icon: <PollRoundedIcon />,
  },
  {
    title: '이벤트',
    description: '선착순이나 무작위 추첨으로 멤버들과 이벤트를 열어요.',
    icon: <EmojiEventsRoundedIcon />,
  },
];

const manageItems: IntroCard[] = [
  {
    title: '가입 받기',
    description: '오픈가입이나 초대가입, 가입 신청 기간과 가입 질문까지 정해요.',
    icon: <HowToRegRoundedIcon />,
  },
  {
    title: '글쓰기 조건',
    description: '새 멤버가 언제부터 글과 댓글을 쓸 수 있는지 정해요.',
    icon: <RuleRoundedIcon />,
  },
  {
    title: '멤버 등급',
    description: '활동에 따라 자동으로 올라가는 등급을 만들어요.',
    icon: <MilitaryTechRoundedIcon />,
  },
  {
    title: '매니저',
    description: '커뮤니티 전체부터 게시판 하나까지 나눠 맡겨요.',
    icon: <ManageAccountsRoundedIcon />,
  },
  {
    title: '비공개 게시판',
    description: '멤버와 운영진이 1:1로 이야기하는 문의 창구를 둬요.',
    icon: <LockRoundedIcon />,
  },
  {
    title: '꾸미기와 통계',
    description: '홈 화면과 메뉴, 디스코드나 카카오톡 같은 외부 링크를 정하고 접속자와 가입자 흐름을 봐요.',
    icon: <InsightsRoundedIcon />,
  },
];

const togetherItems: IntroCard[] = [
  {
    title: '단체 채팅',
    description: '커뮤니티 멤버끼리 실시간으로 이야기해요.',
    icon: <QuestionAnswerRoundedIcon />,
    href: guideUrl('665512024956'),
  },
  {
    title: '워딩 프로파일러',
    description: '혐오 표현이 들어간 글, 댓글, 채팅을 자동으로 걸러요. 운영자는 막을 단어를 더할 수 있어요.',
    icon: <ShieldRoundedIcon />,
    href: guideUrl('591214657884'),
  },
  {
    title: '라운지의 모먼트',
    description: '내 커뮤니티를 라운지에 올려 새로운 멤버를 만나요.',
    icon: <AutoAwesomeRoundedIcon />,
    href: guideUrl('783455240890'),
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
    description: '커뮤니티를 열려면 본인인증이 필요해요.',
    icon: <VerifiedUserRoundedIcon />,
  },
  {
    title: '커뮤니티 정보 정하기',
    description: '커뮤니티 주소와 이름, 소개, 가입 방식, 공개 여부를 정해요.',
    icon: <TuneRoundedIcon />,
  },
  {
    title: '커뮤니티 열기',
    description: '개설하면 바로 멤버를 맞이할 수 있어요.',
    icon: <CelebrationRoundedIcon />,
  },
];

export async function generateMetadata(): Promise<Metadata> {
  const timestamp = Date.now();

  return Seo({
    pageTitles: `커뮤니티 소개 - ${originTitle}`,
    pageTitle: '커뮤니티 소개',
    pageDescription: '데브허브 커뮤니티에서 할 수 있는 것과 커뮤니티를 여는 방법을 알려드려요.',
    pageImg: `https://velhub.xyz/og-about.webp?ts=${timestamp}`,
    pagePath: '/about/community',
  });
}

async function getClosingState(): Promise<IntroClosingState> {
  const currentStigma = await getCurrentStigma();

  if (!currentStigma) {
    return {
      title: '지금 커뮤니티를 시작해 보세요',
      description: '회원가입하고 본인인증을 마치면 바로 커뮤니티를 열 수 있어요.',
    };
  }

  if (await canOpenSite(currentStigma.stigmaId, 'community')) {
    return {
      title: '지금 커뮤니티를 시작해 보세요',
      description: '관심사가 같은 사람들이 모일 공간을 열어 보세요.',
      actions: [{ label: '커뮤니티 만들기', href: '/new/community' }],
    };
  }

  return {
    title: '커뮤니티를 더 열고 싶다면',
    description: '창작자 멤버십의 사이트 개설 개수 무제한으로 커뮤니티를 더 열 수 있어요.',
    message: '커뮤니티는 기본으로 1개까지 열 수 있어요.',
    actions: [{ label: '멤버십 가입하기', href: '/memberships/creator' }],
  };
}

export default async function Page() {
  const closingState = await getClosingState();

  return (
    <IntroPage>
      <IntroHero
        eyebrow="커뮤니티"
        title={
          <>
            관심사가 같은 사람들이
            <br />
            모이는 곳
          </>
        }
        description="좋아하는 것이 같은 사람들과 글과 댓글, 채팅으로 이야기해요. 커뮤니티를 열면 할 수 있는 것들을 모았어요."
      />

      <IntroSection
        eyebrow="모이는 방식"
        title="열어 두거나, 초대하거나"
        description="누구를 어떻게 받을지 운영자가 직접 정해요."
      >
        <IntroCards items={typeItems} columns="two" />
      </IntroSection>

      <IntroSection
        eyebrow="글쓰기"
        title="이야기를 나누는 여러 방법"
        description="글 한 편부터 투표와 이벤트까지, 멤버들과 함께 즐겨요."
        isBright
      >
        <IntroCards items={writingItems} columns="four" />
      </IntroSection>

      <IntroSection
        eyebrow="커뮤니티 꾸리기"
        title="커뮤니티를 내 방식대로"
        description="누구를 어떻게 받을지, 누구와 함께 운영할지 운영자가 직접 정해요."
      >
        <IntroCards items={manageItems} columns="three" />
        <IntroNotes
          notes={[
            <>
              커뮤니티 운영이 더 궁금하다면 안내 글을 확인해 보세요.{' '}
              <Anchor href={guideUrl('242218350650')}>커뮤니티 운영 자세히 보기</Anchor>
            </>,
          ]}
        />
      </IntroSection>

      <IntroSection
        eyebrow="함께 머무르기"
        title="편하게 오래 머무는 커뮤니티"
        description="실시간으로 이야기하고, 불편한 말은 걸러요."
        isBright
      >
        <IntroCards items={togetherItems} columns="three" />
      </IntroSection>

      <IntroSection
        id="conditions"
        eyebrow="개설 조건"
        title="커뮤니티는 이렇게 열어요"
        description="회원가입하고 본인인증을 마치면 시작할 수 있어요."
      >
        <IntroSteps steps={steps} columns="four" />
        <IntroNotes
          notes={[
            '커뮤니티는 데브허브 정책상 만 14세 이상부터 열 수 있어요.',
            '커뮤니티는 기본으로 1개까지 열 수 있어요.',
            <>
              커뮤니티를 더 열고 싶다면 창작자 멤버십의 사이트 개설 개수 무제한을 이용해 주세요.{' '}
              <Anchor href="/about/creator-membership">창작자 멤버십 보기</Anchor>
            </>,
          ]}
        />
      </IntroSection>

      <IntroClosing {...closingState} />
    </IntroPage>
  );
}
