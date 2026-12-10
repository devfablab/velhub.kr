@ -1,24 +1,28 @@
# PLAN.md

> 마지막 갱신: 2026-12-10 / 작성: Claude
> 기준 브랜치: main / 이 작업은 아직 미커밋 상태

## 4. 현재 상태

- 지금 작업 중인 단계: 결제 완료 메일 (완료)
- 테스트 상태: tsc 통과
- 미커밋 변경 요약: 결제 완료 지점 8곳에 결제 완료 메일 발송 연결, 공통 메일 모듈 추가

## 5. 완료한 것

- [x] 결제 완료 시 로그인 계정 이메일로 결제 내역 메일 발송 (수정한 파일: `src/lib/notifications/paymentCompletionEmail.ts`)
- [x] 확인된 보안 비밀번호 복구용 이메일로도 같은 내역 + 본인 결제 아닐 때 컨시어지 문의 안내, 해킹 방지 안내 문구 발송
- [x] 포스팅 소장, 블로그/연재 구독(첫 결제 두 경로), 멤버십 가입, 멤버십 변경, 정기 결제, 사이트/연재 후원, 포스팅 후원에 연결
- [x] 후원 메일은 결제용 이메일 대신 같은 공통 모듈로 발송
- [x] 구독 글 리뷰: DB `post_reviews` 추가, 리뷰 API, 글 옵션 리뷰쓰기 팝업, 댓글 정렬 옆 리뷰보기

## 12. 변경한 파일

(커밋 로그가 없으므로 이 목록이 변경 이력 역할)
| 파일 | 변경 내용 | 상태 (완료 / 작업 중 / 임시) |
|---|---|---|
| `src/lib/notifications/paymentCompletionEmail.ts` | 결제 완료 메일 공통 모듈 (응답 뒤 발송) | 완료 |
| `src/app/api/payments/portone/purchase/success/route.ts` | 포스팅 소장 메일 | 완료 |
| `src/app/api/payments/portone/subscriptions/start/route.ts` | 구독 첫 결제 메일 | 완료 |
| `src/app/api/payments/portone/subscriptions/success/route.ts` | 구독 첫 결제 메일 | 완료 |
| `src/app/api/payments/portone/subscriptions/charge-due/route.ts` | 정기 결제 메일 | 완료 |
| `src/app/api/payments/portone/memberships/start/route.ts` | 멤버십 결제 메일 | 완료 |
| `src/app/api/payments/portone/memberships/modify/route.ts` | 멤버십 변경 결제 메일 | 완료 |
| `src/app/api/payments/portone/donation/success/route.ts` | 후원 메일을 공통 모듈로 교체 | 완료 |
| `src/app/api/payments/portone/donation/post/success/route.ts` | 포스팅 후원 메일 | 완료 |
| `src/app/api/boards/[boardName]/[contentId]/reviews/route.ts` | 리뷰 목록, 권한, 작성 (신규) | 완료 |
| `src/components/comments/ReviewDialog.tsx` | 리뷰 작성 팝업 (신규) | 완료 |
| `src/components/comments/ReviewList.tsx` | 리뷰 목록 (신규) | 완료 |
| `src/components/comments/CommentList.tsx`, `Comment.tsx` | 리뷰보기 버튼, 목록 전환 | 완료 |
| `src/app/(site)/[siteName]/[boardName]/[contentId]/opt.tsx` | 글 옵션 리뷰쓰기 | 완료 |

## 13. 인수인계 메모 (전환 시에만 작성)

