# PLAN.md

> 마지막 갱신: 2026-12-08 / 작성: Claude
> 기준 브랜치: main / 이 작업은 아직 미커밋 상태

## 4. 현재 상태

- 지금 작업 중인 단계: 마이허브 리뉴얼 2단계(홈에 가입한 사이트 최신 소식 50개) 완료. 1단계(프로필 공통 처리) 완료, 클로이 화면 확인 대기. 아바타 첫 글자 크기 작업도 확인 대기
- 테스트 상태: tsc 통과
- 미커밋 변경 요약: `git status --short` 결과 기준으로 파일별 한 줄 설명

## 5. 완료한 것

- [x] 첫 글자를 span.avatar-initial로 감싸는 공통 아바타 추가 (`src/components/customUI/Avatar.tsx`)
- [x] MUI Avatar를 쓰던 41개 파일을 공통 아바타 import로 교체
- [x] 아바타 너비 기준 글꼴 크기 스타일 추가 (`src/app/globals.sass`)
- [x] 마이허브 프로필을 `hub/shared/profile.tsx`로 옮기고 모든 마이허브 상단(탭 위)에 표시, 데이터는 `(hub)/layout.tsx`에서 조회, `personal.tsx` 삭제
- [x] 에디터 마크다운 미리보기에서 저장 전 이미지(blob 주소)가 깨지던 문제 수정 (`src/components/editor/ToastEditorClient.tsx`)
- [x] 미리보기용 속성이 저장 HTML에 섞이지 않게 정리, '해킹에 대처하는 우리의 자세' 본문 작성 후 DB 반영
- [x] 본인 확인 창: 국내 시·도가 바뀌어도 같은 나라면 아는 지역으로 보게 변경 (`src/lib/auth/securityCheck.server.ts`)

## 12. 변경한 파일

(커밋 로그가 없으므로 이 목록이 변경 이력 역할)
| 파일 | 변경 내용 | 상태 (완료 / 작업 중 / 임시) |
|---|---|---|
| src/components/customUI/Avatar.tsx | 새 공통 아바타 | 완료 |
| src/app/globals.sass | .avatar-initial 글꼴 크기 | 완료 |
| 아바타 사용 41개 파일 | import 교체 | 완료 |
| src/app/(hub)/hub/shared/profile.tsx | 공통 프로필 + 컨텍스트 | 완료 |
| src/app/(hub)/layout.tsx | 프로필 조회 | 완료 |
| src/app/(hub)/hub/menu.tsx | main 맨 위에 프로필 | 완료 |
| src/app/(hub)/hub/page.tsx | 프로필 조회/표시 제거 | 완료 |
| src/app/hub.module.sass | 프로필 스타일을 .profile-container로 이동 | 완료 |
| src/app/(hub)/hub/personal.tsx | 삭제 | 완료 |
| src/app/api/hub/join-site-posts/route.ts | 최신 글 50개 (커뮤니티: 가입, 블로그: 1인 블로그 구독/팀블로그는 구독 연재만/즐겨찾기/운영자·매니저/팀원·옵저버) | 완료 |
| src/app/(hub)/hub/joinSitePosts.tsx | 홈 최신 소식 섹션 | 완료 |
| src/app/(hub)/hub/shared/postListItem.tsx | showSiteType 칩 옵션 | 완료 |
| src/app/(hub)/hub/page.tsx | 최신 소식 섹션 추가, hub-content 클래스 추가 | 완료 |
| src/app/api/site/[siteName]/blog-home/route.ts | 비공개/운영중지 블로그도 구성원에게 홈 데이터 | 완료 |
| src/app/(site)/[siteName]/page.tsx | 비공개/운영중지 블로그 홈은 공용 캐시 안 씀 | 완료 |
| src/app/api/site/[siteName]/blog-home/route.ts (2) | 공지 최신 10개(비공개 제외) + 공지 이름 추가 | 완료 |
| src/app/(site)/[siteName]/blog.tsx | 커뮤니티 위에 공지 슬라이드, 제목을 공지 이름 / '사이트명 커뮤니티'로 | 완료 |
| src/app/(hub)/hub/blogNotices.tsx | 마이허브 '블로그 최근 소식' 공지 슬라이드(사이트 아바타/블로그 이름) | 완료 |
| src/app/api/hub/join-site-posts/route.ts (2) | 대상 1인 블로그 공지 최신 10개 notices 추가 | 완료 |
| src/app/hub.module.sass (2) | .blog-notices 슬라이드 스타일(블로그 홈 커뮤니티 슬라이드 복사) | 완료 |
| src/app/api/boards/write/route.ts | 비공개 사이트 구성원 차단(조건 반대) 수정 | 완료 |
| src/app/api/boards/home/route.ts | 비공개 커뮤니티 구성원 허용 | 완료 |
| src/app/api/boards/[boardName]/[contentId]/comments/[commentId]/route.ts | GET 비공개 사이트 구성원 허용 | 완료 |

## 13. 인수인계 메모 (전환 시에만 작성)

- 다음 AI에게 한 줄 요약:
- 이어서 할 첫 행동:
- 시작 전 확인할 것: 이 문서를 읽고 `git status`와 `git diff`로 실제 변경을 확인한 뒤, 문서와 코드가 일치하는지 요약해서 보여줄 것
- 임시 코드 / 디버깅용 코드 위치: (작업 끝나기 전에 제거해야 할 것)
