import type { Metadata } from 'next';
import AutoAwesomeRoundedIcon from '@mui/icons-material/AutoAwesomeRounded';
import BadgeRoundedIcon from '@mui/icons-material/BadgeRounded';
import BookmarkAddedRoundedIcon from '@mui/icons-material/BookmarkAddedRounded';
import CampaignRoundedIcon from '@mui/icons-material/CampaignRounded';
import CategoryRoundedIcon from '@mui/icons-material/CategoryRounded';
import CelebrationRoundedIcon from '@mui/icons-material/CelebrationRounded';
import CommentRoundedIcon from '@mui/icons-material/CommentRounded';
import Diversity3RoundedIcon from '@mui/icons-material/Diversity3Rounded';
import EditNoteRoundedIcon from '@mui/icons-material/EditNoteRounded';
import GroupsRoundedIcon from '@mui/icons-material/GroupsRounded';
import HistoryEduRoundedIcon from '@mui/icons-material/HistoryEduRounded';
import LanguageRoundedIcon from '@mui/icons-material/LanguageRounded';
import LoginRoundedIcon from '@mui/icons-material/LoginRounded';
import PersonOutlineRoundedIcon from '@mui/icons-material/PersonOutlineRounded';
import PlayCircleRoundedIcon from '@mui/icons-material/PlayCircleRounded';
import ScheduleRoundedIcon from '@mui/icons-material/ScheduleRounded';
import SpellcheckRoundedIcon from '@mui/icons-material/SpellcheckRounded';
import StorefrontRoundedIcon from '@mui/icons-material/StorefrontRounded';
import SubscriptionsRoundedIcon from '@mui/icons-material/SubscriptionsRounded';
import TuneRoundedIcon from '@mui/icons-material/TuneRounded';
import VolunteerActivismRoundedIcon from '@mui/icons-material/VolunteerActivismRounded';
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
    title: '1인 블로그',
    description:
      '내 이름으로 글을 쓰고 독자와 가깝게 만나요. 구독과 후원, 공동 집필, 작은 커뮤니티를 이용할 수 있어요.',
    icon: <PersonOutlineRoundedIcon />,
    href: guideUrl('499128886917'),
  },
  {
    title: '팀 블로그',
    description:
      '회사, 스터디, 동아리처럼 여럿이 함께 글을 써요. 팀원을 초대하고 역할을 나누고, 팀원마다 소개를 보여줘요.',
    icon: <GroupsRoundedIcon />,
    href: guideUrl('499128886917'),
  },
];

const writingItems: IntroCard[] = [
  {
    title: '편하게 쓰는 에디터',
    description: '마크다운과 일반 편집을 오가며 쓰고, 미리보기를 나란히 보며 다듬어요.',
    icon: <EditNoteRoundedIcon />,
  },
  {
    title: '카테고리와 연재',
    description: '카테고리, 연재, 해시태그로 글을 정리해서 독자가 찾아 읽기 쉽게 만들어요.',
    icon: <CategoryRoundedIcon />,
  },
  {
    title: '예약 출간',
    description: '날짜와 시간을 정해 두면 그때 글이 올라가요.',
    icon: <ScheduleRoundedIcon />,
  },
  {
    title: '맞춤법 검사',
    description: '저장 전에 맞춤법을 검사하고, 고치고 싶지 않은 단어는 검사에서 빼둘 수 있어요.',
    icon: <SpellcheckRoundedIcon />,
  },
  {
    title: '공동 집필',
    description: '다른 블로거와 한 편의 글을 함께 써요. 공개하면 두 블로그에 함께 올라가요.',
    icon: <HistoryEduRoundedIcon />,
    href: guideUrl('027297406268'),
  },
  {
    title: '구독자용 본문',
    description: '구독 연재 글은 누구나 보는 미리보기와 구독자만 보는 본문을 따로 써요.',
    icon: <SubscriptionsRoundedIcon />,
    href: guideUrl('019769758768'),
  },
];

const manageItems: IntroCard[] = [
  {
    title: '블로그 안의 작은 커뮤니티',
    description: '내 블로그 구독자끼리 이야기 나누는 공간을 열어요. 오래 구독한 독자에게는 멤버십팬 배지가 붙어요.',
    icon: <Diversity3RoundedIcon />,
    href: guideUrl('144323707883'),
  },
  {
    title: '공지사항',
    description: '독자에게 알릴 소식을 따로 모아 둬요.',
    icon: <CampaignRoundedIcon />,
    href: guideUrl('608078058650'),
  },
  {
    title: '댓글 방식 고르기',
    description:
      '데브허브 댓글, Disqus, Giscus 중에서 골라요. 개발 블로그라면 GitHub Discussions를 댓글로 쓸 수 있어요.',
    icon: <CommentRoundedIcon />,
    href: guideUrl('490771741965'),
  },
  {
    title: '팀원 소개',
    description: '팀 블로그는 팀원마다 학력, 수상, 프로젝트, 경력을 보여줄 수 있어요.',
    icon: <BadgeRoundedIcon />,
    href: guideUrl('324830673893'),
  },
  {
    title: '내 도메인으로',
    description: '내가 가진 도메인으로 블로그를 운영하고, 검색엔진과 Google Analytics를 연결해요.',
    icon: <LanguageRoundedIcon />,
    href: guideUrl('307667976683'),
    isMembership: true,
  },
  {
    title: '광고와 상품',
    description: '블로그에 광고를 붙이고, 연재글에 소개하고 싶은 상품을 걸어요.',
    icon: <StorefrontRoundedIcon />,
    href: guideUrl('885483395006'),
  },
  {
    title: '구독자 전용 영상',
    description: '구독 연재 글에 영상을 올려 블로그 구독자와 소장한 독자에게만 보여줘요.',
    icon: <PlayCircleRoundedIcon />,
    href: guideUrl('972678566329'),
  },
];

const readerItems: IntroCard[] = [
  {
    title: '구독',
    description: '독자가 블로그나 연재를 매월 구독해요.',
    icon: <SubscriptionsRoundedIcon />,
    href: guideUrl('019769758768'),
  },
  {
    title: '소장',
    description: '독자가 읽고 싶은 글만 한 편씩 사서 계속 봐요.',
    icon: <BookmarkAddedRoundedIcon />,
    href: guideUrl('019769758768'),
  },
  {
    title: '후원',
    description: '독자가 블로그, 연재, 글을 응원하며 후원하고 후원 댓글을 남겨요.',
    icon: <VolunteerActivismRoundedIcon />,
  },
  {
    title: '라운지의 모먼트',
    description: '내 블로그와 연재글을 라운지에 올려 더 많은 사람에게 보여줘요.',
    icon: <AutoAwesomeRoundedIcon />,
    href: guideUrl('783455240890'),
    isMembership: true,
  },
];

const steps: IntroStep[] = [
  {
    title: '회원가입과 로그인',
    description: '데브허브 계정만 있으면 누구나 블로그를 열 수 있어요.',
    icon: <LoginRoundedIcon />,
  },
  {
    title: '블로그 정보 정하기',
    description: '블로그 주소와 이름, 소개, 댓글 방식, 공개 여부를 정해요.',
    icon: <TuneRoundedIcon />,
  },
  {
    title: '블로그 열기',
    description: '개설하면 바로 글을 쓸 수 있어요.',
    icon: <CelebrationRoundedIcon />,
  },
];

export async function generateMetadata(): Promise<Metadata> {
  const timestamp = Date.now();

  return Seo({
    pageTitles: `블로그 소개 - ${originTitle}`,
    pageTitle: '블로그 소개',
    pageDescription: '데브허브 블로그에서 할 수 있는 것과 블로그를 여는 방법을 알려드려요.',
    pageImg: `https://velhub.xyz/og-about.webp?ts=${timestamp}`,
    pagePath: '/about/blog',
  });
}

async function getClosingState(): Promise<IntroClosingState> {
  const currentStigma = await getCurrentStigma();

  if (!currentStigma) {
    return {
      title: '지금 블로그를 시작해 보세요',
      description: '회원가입하고 로그인하면 바로 내 블로그를 열 수 있어요.',
    };
  }

  if (await canOpenSite(currentStigma.stigmaId, 'blog')) {
    return {
      title: '지금 블로그를 시작해 보세요',
      description: '바로 내 블로그를 열 수 있어요.',
      actions: [{ label: '블로그 만들기', href: '/new/blog' }],
    };
  }

  return {
    title: '블로그를 더 열고 싶다면',
    description: '창작자 멤버십의 사이트 개설 개수 무제한으로 블로그를 더 열 수 있어요.',
    message: '블로그는 기본으로 1개까지 열 수 있어요.',
    actions: [{ label: '멤버십 가입하기', href: '/memberships/creator' }],
  };
}

export default async function Page() {
  const closingState = await getClosingState();

  return (
    <IntroPage>
      <IntroHero
        eyebrow="블로그"
        title={
          <>
            내 이름으로 쌓아가는
            <br />
            나만의 글 공간
          </>
        }
        description="혼자 쓰는 1인 블로그도, 여럿이 함께 쓰는 팀 블로그도 열 수 있어요. 블로그를 열면 할 수 있는 것들을 모았어요."
      />

      <IntroSection
        eyebrow="블로그 고르기"
        title="혼자 써도, 함께 써도 좋아요"
        description="1인 블로그로 시작해서 언제든 팀 블로그로 바꿀 수 있어요."
      >
        <IntroCards items={typeItems} columns="two" />
      </IntroSection>

      <IntroSection
        eyebrow="글쓰기"
        title="쓰는 즐거움"
        description="쓰고, 정리하고, 다듬는 데 필요한 것들을 갖췄어요."
        isBright
      >
        <IntroCards items={writingItems} columns="three" />
      </IntroSection>

      <IntroSection
        eyebrow="블로그 꾸리기"
        title="블로그를 내 방식대로"
        description="주소부터 댓글, 공지와 팀원 소개까지 내 블로그에 맞게 정해요."
      >
        <IntroCards items={manageItems} columns="three" />
      </IntroSection>

      <IntroSection
        eyebrow="독자와 이어지기"
        title="독자가 응원하는 블로그"
        description="좋아하는 글을 응원하는 독자의 마음이 계속 쓸 수 있는 힘이 돼요."
        isBright
      >
        <IntroCards items={readerItems} columns="four" />
        <IntroNotes
          notes={[
            <>
              구독, 소장, 후원으로 받은 금액을 정산받으려면 작가 신청이 필요해요.{' '}
              <Anchor href="/about/creator">작가 소개 보기</Anchor>
            </>,
          ]}
        />
      </IntroSection>

      <IntroSection
        id="conditions"
        eyebrow="개설 조건"
        title="블로그는 이렇게 열어요"
        description="회원가입만 하면 바로 시작할 수 있어요."
      >
        <IntroSteps steps={steps} columns="three" />
        <IntroNotes
          notes={[
            '블로그는 기본으로 1개까지 열 수 있어요.',
            <>
              블로그를 더 열고 싶다면 창작자 멤버십의 사이트 개설 개수 무제한을 이용해 주세요.{' '}
              <Anchor href="/about/creator-membership">창작자 멤버십 보기</Anchor>
            </>,
          ]}
        />
      </IntroSection>

      <IntroClosing {...closingState} />
    </IntroPage>
  );
}
