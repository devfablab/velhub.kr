# PLAN.md

> 마지막 갱신: 2026-12-11 / 작성: Claude
> 기준 브랜치: main / 이 작업은 아직 미커밋 상태

## 작업: 계정 연결 (프로필 전환)

### 정한 것

- 본인인증한 계정이 대표 프로필. 대표 포함 5개까지 연결.
- 연결 시점: 본인인증이 안 된 계정이 본인인증을 시도했을 때 같은 DI로 인증한 계정이 있으면, 그 계정의 가린 이메일과 활동명을 보여주고 연동할지 묻는다. 연동하지 않으면 결제, 후원, 작가 신청, 커뮤니티 개설 및 가입을 쓸 수 없다고 알린다. 별도 "프로필 추가" 버튼 없음.
- 연결은 끊을 수 없음. 탈퇴만 가능.
- 연결된 프로필은 대표의 본인인증을 같이 쓴다. 멤버십과 미성년자 통제는 공유. 구매는 프로필마다 따로.
- 리뷰는 연결된 프로필 전체에서 글당 하나. 어느 프로필로 썼는지 알려준다.
- 사이트 활동, 신고, 제재는 프로필마다 따로. 운영자, 매니저는 부계정 여부를 알 수 없다.
- 프로필 전환: 헤더 마이 메뉴에서. 이 기기에 로그인된 프로필은 바로 전환, 아니면 "로그아웃된 프로필"로 표시하고 누르면 로그인.
- 로그아웃: 지금 프로필만 로그아웃하고 대표 프로필로 전환 + 라운지로 이동. 대표가 로그아웃하면 프로필 선택 화면.
- 모든 디바이스 로그아웃: 연결된 모든 프로필까지 로그아웃.
- 대표 탈퇴: 탈퇴 신청 때 새 대표를 고르는 팝업, 탈퇴 완료 때 본인인증 데이터 이관. 신청 때 충분히 고지.
- 커뮤니티 가입에도 본인인증 확인 추가.

### 단계

1. DB: `profile_links` 표, `profile_identities` 보기(연결된 프로필도 대표 본인인증을 읽음), `stigmas.withdrawal_successor_id`
2. 본인인증 때 DI 일치하면 연동 팝업, 연동 API
3. 본인인증 읽기를 `profile_identities`로, 멤버십 공유
4. 프로필 전환: 기기별 로그인 보관 쿠키, 전환 API, 마이 메뉴 목록, 프로필 선택 화면, 로그아웃, 모든 디바이스 로그아웃
5. 리뷰 한 번만, 커뮤니티 가입 본인인증
6. 대표 탈퇴 이관과 안내
7. 타입 검사

## 4. 현재 상태

- 지금 작업 중인 단계: 1~7 개발 끝, 클로이 화면 테스트 전
- 테스트 상태: 타입 검사 통과, 화면 테스트 미실행
- 미커밋 변경 요약: 아래 12번 표

## 5. 완료한 것

- [x] 1. DB: `profile_links`, `profile_identities`, `profile_memberships` 보기, `stigmas.withdrawal_successor_id`, `revoke_auth_sessions` 함수 (`supabase/migrations/20261211100000_profile_links.sql`, linked DB 적용 끝)
- [x] 2. 본인인증 때 같은 DI 계정이 있으면 연동 팝업, 연동 API
- [x] 3. 본인인증 읽기 36곳을 `profile_identities`로, 멤버십 기능 공유, 연결된 프로필에 멤버십이 있으면 중복 결제 막기
- [x] 4. 프로필 전환 (기기별 보관 쿠키 `vh-profiles`), 헤더 9곳, 프로필 선택 화면 `/auth/profiles`, 로그아웃, 모든 디바이스 로그아웃
- [x] 5. 리뷰 연결 전체에서 글당 하나, 작성 프로필 표시. 커뮤니티 가입(바로 가입, 초대 수락) 본인인증
- [x] 6. 대표 탈퇴: 새 대표 선택, 안내, 탈퇴 확정 때 이관
- [x] 7. 타입 검사

## 12. 변경한 파일

(커밋 로그가 없으므로 이 목록이 변경 이력 역할)
| 파일 | 변경 내용 | 상태 (완료 / 작업 중 / 임시) |
|---|---|---|
| `src/lib/users/profileLinks.server.ts` (새 파일) | 대표 찾기, 연결 목록, 연동 제안과 수락, 본인인증 여부 | 완료 |
| `src/lib/session/profileSessions.server.ts` (새 파일) | 기기별 프로필 로그인 보관, 세션 전환 | 완료 |
| `src/lib/auth/profileSwitch.ts` (새 파일) | 화면에서 쓰는 전환, 로그아웃 함수 | 완료 |
| `src/app/api/account/profiles/**` (새 파일) | 목록, 연동, 전환, 로그아웃, 모든 디바이스 로그아웃 API | 완료 |
| `src/components/auth/ProfileSwitcher.tsx` (새 파일) | 마이 메뉴 프로필 전환 목록 | 완료 |
| `src/components/modals/ProfileLinkOfferDialog.tsx` (새 파일) | 연동 팝업 | 완료 |
| `src/app/(auth)/auth/profiles/**` (새 파일) | 프로필 선택 화면 | 완료 |
| `src/app/api/identity/portone/success/route.ts`, `IdentityVerificationButton.tsx` | 같은 DI면 연동 제안 | 완료 |
| 본인인증 읽는 API, lib 36곳 | `chorogons` 읽기를 `profile_identities`로 | 완료 |
| `src/lib/memberships/features.ts`, `memberships/start` | 멤버십 공유, 중복 결제 막기 | 완료 |
| 헤더 9곳, `settings/logoutActions.tsx` | 프로필 전환 목록, 프로필 로그아웃 | 완료 |
| `reviews/route.ts`, `ReviewList.tsx` | 연결 전체에서 리뷰 하나, 작성 프로필 표시 | 완료 |
| `manage/members/join`, `manage/join/invite/[token]`, `manage/join/conditions`, `join/opt.tsx`, `InviteAcceptance.tsx` | 커뮤니티 가입 본인인증 | 완료 |
| `accountWithdrawal.server.ts`, `account/withdrawal/route.ts`, `withdrawalActions.tsx` | 새 대표 선택, 이관 | 완료 |
| `src/app/header.module.sass`, `auth/container.tsx` | 전환 목록 스타일, 선택 화면 제목 | 완료 |

## 13. 인수인계 메모 (전환 시에만 작성)

- 다음 AI에게 한 줄 요약:
- 이어서 할 첫 행동:
- 시작 전 확인할 것: 이 문서를 읽고 `git status`와 `git diff`로 실제 변경을 확인한 뒤, 문서와 코드가 일치하는지 요약해서 보여줄 것
- 임시 코드 / 디버깅용 코드 위치: (작업 끝나기 전에 제거해야 할 것)
