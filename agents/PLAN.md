# PLAN.md

> 마지막 갱신: 2026-12-12 / 작성: Claude
> 기준 브랜치: main / 이 작업은 아직 미커밋 상태

## 작업: 구독 연재글 댓글 공개 옵션

- 구독 연재글을 쓰거나 고칠 때 "구독하지 않은 사람에게도 댓글 공개"를 고를 수 있다. 블로그와 커뮤니티 게시판 모두.
- 블로그가 외부 댓글(Giscus, Disqus)을 쓰면 옵션 없음. 권한 없으면 댓글 자체를 불러오지 않고 안내도 없음.
- 권한 없는 사람: 비공개면 "구독하시면 댓글을 보실 수 있습니다", 공개면 댓글 보기만 가능하고 "구독하시면 댓글을 남기실 수 있습니다".
- 공개여도 보기만 가능 (작성, 답글, 좋아요 등 막음).
- 기본값 비공개 (기존 글은 지금처럼 감춤).

## 4. 현재 상태

- 지금 작업 중인 단계: 완료 (클로이 확인 대기)
- 테스트 상태: 타입 검사 통과, 화면 확인은 클로이
- 미커밋 변경 요약: 아래 12번 표

## 5. 완료한 것

- [x] 1. PLAN.md 작성
- [x] 2. posts에 `is_subscription_comment_public` 칸 추가 (DB 적용 완료, `supabase/migrations/20261212100000_subscription_comment_public.sql`)

- [x] 3. 댓글 권한 헬퍼를 보기/쓰기로 나누기 (`getSubscriptionCommentAccess`)
- [x] 4. 댓글 API 권한 적용 (글 조회, 댓글 목록, 작성, 댓글 좋아요/싫어요)
- [x] 5. 글쓰기, 글 수정 옵션과 저장 (블로그 새 글/수정, 커뮤니티 새 글/수정, board 경로 새 글/수정)
- [x] 6. 댓글 화면 안내 문구와 보기 전용 (답글, 좋아요 버튼 숨김)
- [x] 7. 타입 검사
- [x] 8. 비공개 안내를 기존 댓글 빈 화면 모양으로 교체
- [x] 9. 구독/소장 메뉴: 비로그인은 로그인 팝업, 커뮤니티 미가입은 가입 팝업, 승인 대기는 대기 팝업

## 12. 변경한 파일

(커밋 로그가 없으므로 이 목록이 변경 이력 역할)
| 파일 | 변경 내용 | 상태 (완료 / 작업 중 / 임시) |
|---|---|---|
| `supabase/migrations/20261212100000_subscription_comment_public.sql` | posts 칸 추가 | 완료 |
| `src/lib/payments/postCommentAccess.ts` | 보기/쓰기 권한 헬퍼 추가 | 완료 |
| `src/app/api/boards/[boardName]/[contentId]/route.ts` | 보기/쓰기 플래그 응답, 새 칸 조회 | 완료 |
| `src/app/api/boards/[boardName]/[contentId]/comments/route.ts` | 목록은 보기 권한, 쓰기 막힘 사유 subscription | 완료 |
| `src/app/api/boards/[boardName]/[contentId]/comments/[commentId]/reaction.ts` | 댓글 좋아요/싫어요에 쓰기 권한 검사 | 완료 |
| `src/app/api/boards/[boardName]/new/route.ts`, `[contentId]/edit/route.ts` | 옵션 저장 | 완료 |
| 글쓰기/수정 opt.tsx 6개 (블로그 2, 커뮤니티 2, board 2) | 옵션 스위치 | 완료 |
| `src/components/comments/Comment.tsx`, `CommentList.tsx`, `CommentItem.tsx` | 안내 문구, 보기 전용 | 완료 |
| `[boardName]/[contentId]/opt.tsx`, `board/content/opt.tsx` | 쓰기 권한 전달 | 완료 |
| `src/components/modals/SiteAccessDialog.tsx` (새 파일) | 로그인/가입/승인 대기 팝업 | 완료 |
| `src/components/buttons/SubscriptionButton.tsx`, `PostPurchaseButton.tsx` | 결제 전 로그인/가입 확인 | 완료 |

## 13. 인수인계 메모 (전환 시에만 작성)

- 다음 AI에게 한 줄 요약:
- 이어서 할 첫 행동:
- 시작 전 확인할 것: 이 문서를 읽고 `git status`와 `git diff`로 실제 변경을 확인한 뒤, 문서와 코드가 일치하는지 요약해서 보여줄 것
- 임시 코드 / 디버깅용 코드 위치: (작업 끝나기 전에 제거해야 할 것)
