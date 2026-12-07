# PLAN.md

> 마지막 갱신: 2026-12-07 / 작성: Claude
> 기준 브랜치: main / 이 작업은 아직 미커밋 상태

## 목표

글 상세(`/[siteName]/board/content`, `/[siteName]/[boardName]/[contentId]`) 옵션 줄에서 좋아요, 저장만 밖에 두고 나머지(수정, 삭제, 연재 구독, 포스팅 소장, 글 이동)는 … 메뉴(신고 메뉴)로 옮긴다. 메뉴 맨 아래는 신고.

## 단계

1. 연재 구독, 포스팅 소장 버튼을 메뉴에서 열 수 있게 고치기 (버튼 숨김, 메뉴 항목 정보 알림, 밖에서 여는 함수)
2. `[boardName]/[contentId]` 옵션을 메뉴로 옮기기
3. `board/content` 옵션을 메뉴로 옮기기
4. 타입 검사

## 4. 현재 상태

- 지금 작업 중인 단계: 완료
- 테스트 상태: tsc 통과
- 미커밋 변경 요약: 아래 12번 참고

## 5. 완료한 것

- [x] 1. 구독, 소장 버튼 메뉴 모드 (`SubscriptionButton.tsx`, `PostPurchaseButton.tsx`, `MinorPaymentControl.tsx`)
- [x] 2. `[boardName]/[contentId]` 옵션 메뉴로 이동
- [x] 3. `board/content` 옵션 메뉴로 이동
- [x] 4. 타입 검사

## 12. 변경한 파일

(커밋 로그가 없으므로 이 목록이 변경 이력 역할)
| 파일 | 변경 내용 | 상태 (완료 / 작업 중 / 임시) |
|---|---|---|
| `src/components/MinorPaymentControl.tsx` | `useMinorPaymentControl` 훅 분리 | 완료 |
| `src/components/buttons/SubscriptionButton.tsx` | `onMenuItemChange` 주면 버튼 대신 메뉴 항목 정보 알림 | 완료 |
| `src/components/buttons/PostPurchaseButton.tsx` | 같은 방식 | 완료 |
| `src/app/(site)/[siteName]/[boardName]/[contentId]/opt.tsx` | 수정, 구독, 소장, 글 이동, 삭제를 … 메뉴로 | 완료 |
| `src/app/(site)/[siteName]/board/content/opt.tsx` | 수정, 구독, 소장, 삭제를 … 메뉴로 | 완료 |

## 13. 인수인계 메모 (전환 시에만 작성)

- 다음 AI에게 한 줄 요약:
- 이어서 할 첫 행동:
- 시작 전 확인할 것: 이 문서를 읽고 `git status`와 `git diff`로 실제 변경을 확인한 뒤, 문서와 코드가 일치하는지 요약해서 보여줄 것
- 임시 코드 / 디버깅용 코드 위치: (작업 끝나기 전에 제거해야 할 것)
