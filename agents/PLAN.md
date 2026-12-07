# PLAN.md

> 마지막 갱신: 2026-12-02 / 작성: Claude
> 기준 브랜치: main / 이 작업은 아직 미커밋 상태

## 4. 현재 상태

- 지금 작업 중인 단계: 블로그 구독자 전용 영상 포스팅
- 테스트 상태: tsc 통과, 화면 확인 미실행 (R2 버킷 blog-videos 생성 전)
- 미커밋 변경 요약: 아래 12번 참조

### 정한 것

- 블로그 구독이 켜진 1인 블로그의 구독 연재 글에만, 블로그 글쓰기와 글 수정 화면에서만 영상 업로드 (연재 미선택, 일반 연재면 영상 칸 숨김, 서버도 거부)
- 글 하나에 영상 하나, 파일 하나당 2GB, 블로그 전체 한도 없음
- mp4, webm, mov, m4v / H.264, VP8, VP9
- R2 버킷 blog-videos (비공개), DB 테이블 blog_videos
- 업로드는 첨부 파일 업로더(Uppy 멀티파트) 방식, 파일 하나만
- 썸네일 필수, 1280x720 cover 가운데 (교체만 가능, 삭제 버튼 없음)
- 영상 화면: 썸네일 유무와 관계없이 덮개 + 재생 버튼, 누르면 Video.js 재생
- 볼 권한 없는 사람에게는 영상 썸네일만 보임
- 포스팅 썸네일이 없는 영상 글은 자동 썸네일(오픈그래프) 자리에 영상 썸네일 사용
- 블로그 구독자, 작성자, 운영진, 연재 구독자, 포스팅 구매자가 영상 글 열람 (기존 구독 연재 글 구조)
- 블로그 구독이 끊기면(구독 끄기, 팀 블로그 전환 등) 영상 글은 삭제(비공개) 처리. 구매자는 기존 구조대로 계속 열람

## 5. 완료한 것

- [x] DB 테이블 blog_videos (linked DB 적용 완료), R2 업로드 서명/삭제 API
- [x] 영상 업로드 컴포넌트, 코덱 검사, 썸네일
- [x] 글쓰기, 글 수정 화면과 저장 API 3곳
- [x] 영상 플레이어(Video.js 10.7.1), 재생 주소 API, 글 보기 연결
- [x] 열람 권한(본문, 영상, 댓글), 구독 끄기와 팀 블로그 전환 시 비공개, 글 보기와 재생 때도 확인
- [x] 포스팅 썸네일 없는 영상 글은 영상 썸네일을 자동 썸네일로 저장
- [x] 영상 안내 포스팅 (luvelhub 972678566329), 처음 오셨나요와 블로그 소개의 블로그를 내 방식대로에 구독자 전용 영상 카드
- [x] 목록의 AI 표시 옆에 광고(프로모션, 스폰서, 광고 포함), 연재(일반 연재물, 구독 연재물) 표시
- [x] 특정 국가 접속 차단 (소말리아, 아프가니스탄, 예멘, 리비아, 수단, 아이티, 말리, 이라크, 이란, 우크라이나, 베네수엘라, 북한): 화면은 /forbidden, API는 403
- [x] 팀원 기본 정보에 비즈니스 이메일 (member_general.business_email, 암호화 안 함, linked DB 적용), 작가 소개에 글자로 표시
- [x] 작가 소개 계층 정리: 영역 제목과 구분선, 경력 > 프로젝트 > 학력 > 수상 순서, 항목 글자 3단계(이름, 보조 정보, 날짜) 통일, 날짜 2026.12.02 형식
- [x] 블로그 영상 타임스탬프: 본문과 댓글의 시간 누르면 영상 이동, 댓글 타임스탬프 추가 버튼 (볼 수 있는 독자만)
- [x] 블로그 글쓰기, 글 수정: 영상 업로드 칸에 재생 플레이어와 타임스탬프 추가 버튼, 본문 편집기 커서 위치에만 시간 넣기 (미리보기 제외)
- [x] 커뮤니티 연재 관리에 '글 작성시 연재 선택 필수' 스위치 (boards.is_series_required, linked DB 적용, 연재 1개 이상일 때만 표시), 켜지면 글쓰기, 글 수정 저장 시 연재 미선택 차단 (화면과 서버)
- [x] 관리 화면 커뮤니티 글쓰기, 글 수정: 연재와 말머리 칸 기본값 '선택 안함' 표시
- [x] 커뮤니티 연재 목록에 구독 연재면 '구독 전용' 칩
- [x] 커뮤니티 에디터 글꼴 선택: src/app/fonts 한글 파일명 영어로, layout.tsx에 localFont 15종(preload 끔), 툴바 글꼴 팝업, 글꼴 지정 글자 안 굵은 글씨 처리
- [x] 블로그 마크다운 각주: 나무위키식 [* 내용], 이름 붙인 각주 [*A 내용]와 재참조 [*A], 에디터 미리보기와 글 보기에 번호와 하단 목록, 마우스 올리면 내용 (src/lib/editor/footnote.ts)
- [x] 카카오 지도 넣기: 블로그, 커뮤니티 에디터 툴바 지도 버튼 → 장소, 주소 검색 → 본문에 [지도 위도,경도 이름] 한 줄, 글 보기에서 카카오 지도로 표시 (NEXT_PUBLIC_KAKAO_MAP_KEY)
- [x] 지도 툴바 아이콘: 채운 위치 핀 (PlaceRounded)
- [x] 글 보기 주소 처리: 한 줄에 영상, 소셜 주소만 있으면 영상/게시물, 일반 사이트 주소만 있으면 링크 미리보기 카드, 다른 내용과 섞인 주소는 주소 그대로 링크 (마크다운, 일반 둘 다)
- [x] 글꼴 툴바를 네이버 에디터처럼 현재 글꼴 이름 + 화살표 드롭다운으로, 선택 항목 색과 체크 표시
- [x] 타입 검사

## 12. 변경한 파일

(커밋 로그가 없으므로 이 목록이 변경 이력 역할)
| 파일 | 변경 내용 | 상태 (완료 / 작업 중 / 임시) |
|---|---|---|
| package.json, pnpm-lock.yaml | @videojs/react 10.7.1, mp4box 2.6.0 추가 (pnpm-workspace.yaml 대기 예외 포함) | 완료 |
| supabase/migrations/20261202100000_blog_videos.sql | blog_videos 테이블 | 완료 |
| src/lib/service/site/blog/blogVideos.ts | 공통 상수, 값 정리 | 완료 |
| src/lib/service/site/blog/blogVideos.server.ts | 업로드 가능 여부, 비공개 처리, 저장, 재생 권한, 재생 주소 | 완료 |
| src/lib/service/site/blog/blogVideoCodec.client.ts | 올리기 전 코덱 검사 | 완료 |
| src/app/api/manage/contents/blog-videos/sign, delete | 업로드 서명, 저장 전 영상 삭제 | 완료 |
| src/app/api/boards/[boardName]/[contentId]/video | 재생 주소 | 완료 |
| src/app/api/attachment/add/post, delete/post | video-thumbnail 폴더 (1280x720 cover) | 완료 |
| src/app/api/manage/contents/blog-posts/status, new | 업로드 가능 여부, 영상 저장 | 완료 |
| src/app/api/boards/[boardName]/new, [contentId]/edit | 영상 저장 | 완료 |
| src/app/api/boards/[boardName]/[contentId]/route.ts | 영상 정보, 열람 잠금, 비공개 확인 | 완료 |
| src/lib/payments/postCommentAccess.ts | 영상 글 댓글 권한 | 완료 |
| src/app/api/manage/payments/subscriptions/site, info/general/site/[siteName]/edit | 구독 끄기, 팀 전환 시 비공개 | 완료 |
| src/components/service/blog/BlogVideoUploader.tsx, BlogVideoPlayer.tsx, src/app/blogVideo.module.sass | 업로더, 플레이어 | 완료 |
| 글쓰기/글 수정/글 보기 opt.tsx | 업로더, 플레이어 연결 | 완료 |
| src/lib/site/autoOgImage.server.ts | 영상 글 자동 썸네일을 영상 썸네일로 (1200x630 cover) | 완료 |
| src/app/api/manage/contents/blog-posts/new | 출간 시 자동 썸네일 생성 호출 추가 | 완료 |
| src/lib/service/site/blog/postBadges.ts, postBadges.server.ts, src/components/service/blog/PostBadgeChips.tsx | 광고, 연재 표시 계산과 칩 | 완료 |
| getPostList, boards/[boardName], blog-home, home/posts, loungeMoments, creatorFollowing, hub postDisplay, creator, user API, 연재 페이지 | 목록 데이터에 광고, 연재 표시 추가 | 완료 |
| 목록 화면 15곳 (보드, 연재, 태그, 카테고리, 블로그 홈, 라운지, 허브, 서재) | AI 칩을 PostBadgeChips로 교체 | 완료 |

## 13. 인수인계 메모 (전환 시에만 작성)

- 다음 AI에게 한 줄 요약:
- 이어서 할 첫 행동:
- 시작 전 확인할 것: 이 문서를 읽고 `git status`와 `git diff`로 실제 변경을 확인한 뒤, 문서와 코드가 일치하는지 요약해서 보여줄 것
- 임시 코드 / 디버깅용 코드 위치: (작업 끝나기 전에 제거해야 할 것)
| src/proxy.ts | 차단 국가 접속을 /forbidden 화면(403)으로, API는 403 응답, forbidden 경로 예약 | 완료 |
| supabase/migrations/20261204100000_member_general_business_email.sql | member_general.business_email | 완료 |
| src/app/api/team-blog/route.ts, new/general, edit/general | 비즈니스 이메일 조회, 저장, 형식 검사 | 완료 |
| src/app/(site)/[siteName]/info-blog/opt.tsx, page.tsx, src/app/blogInfo.module.sass | 기본정보 입력란, 작가 소개 표시, 작가 소개 영역 구분과 글자 계층 정리 | 완료 |
| src/components/service/blog/BlogVideoPlayer.tsx, src/components/service/EmbeddedContentHtml.tsx | 영상 이동, 현재 시간 / 본문 시간 표기 누르기 (pre, code, 링크 안은 제외) | 완료 |
| src/components/comments/*, [contentId]/opt.tsx, board/content/opt.tsx | 댓글 타임스탬프 props 이름을 Video로 통일, 블로그 영상 연결 | 완료 |
| src/components/editor/ToastEditor.tsx, ToastEditorClient.tsx | insertText, onFocus | 완료 |
| BlogVideoUploader.tsx, manage/contents/posts/new, [contentId]/edit opt.tsx | 영상 미리 재생, 타임스탬프 추가 | 완료 |
| supabase/migrations/20261205100000_boards_is_series_required.sql | boards.is_series_required | 완료 |
| src/app/api/boards/[boardName]/series/route.ts, series/required/route.ts(새 파일), new/route.ts, [contentId]/edit/route.ts | 설정 조회, 저장, 연재 미선택 차단 | 완료 |
| manage/contents/posts/c/[boardName]/series/opt.tsx, [boardName]/new, [contentId]/edit, board/new, board/content/edit opt.tsx | 스위치, 저장 전 연재 선택 확인 | 완료 |
| manage/contents/posts/c/[boardName]/new, [contentId]/edit (page.tsx, opt.tsx) | 연재형 게시판 글쓰기 진입 시 말머리 에러 수정(게시판 종류에 맞는 에러만 표시), 연재 선택 필수 확인 | 완료 |
| src/lib/service/commentMarkdown.ts(새 파일), src/components/comments/CommentText.tsx(새 파일), CommentItem.tsx, src/app/comments.module.sass | 댓글 굵게, 기울임, 취소선, 인라인 코드와 주소 파비콘 링크(주소 뒤 한글은 분리) | 완료 |
| supabase/migrations/20261207100000_site_emoticons.sql(새 파일) | site_emoticons 테이블 (linked DB 적용 완료) | 완료 |
| src/lib/service/emoticon.ts, emoticon.server.ts(새 파일), src/lib/clients/r2Public.ts | 이름 규칙(알파벳, 한글, 숫자, 2자 이상, 대소문자 같은 이름), GIF 72x72 50프레임 검사, 등록 권한, 사용 권한(구독자와 운영진), R2 버킷 site-emoticons | 완료 |
| src/app/api/manage/emoticons/route.ts, [emoticonId]/route.ts(새 파일) | 이모티콘 목록, 등록, 수정, 삭제 | 완료 |
| src/app/(site)/[siteName]/manage/emoticons/page.tsx, opt.tsx(새 파일), manage/opt.tsx, NavManage.tsx, src/app/manage.module.sass | 이모티콘 관리 화면과 메뉴 (모바일 메뉴 DrawerManage 포함, 아이콘 AddReactionOutlined) | 완료 |
| src/components/comments/EmoticonPicker.tsx(새 파일), CommentForm.tsx, CommentList.tsx, CommentItem.tsx, CommentText.tsx, src/lib/service/commentMarkdown.ts, src/app/comments.module.sass | 댓글 입력창 이모티콘 버튼과 창, :이름: 이미지 표시 (작성자가 지금 쓸 수 있는 경우만) | 완료 |
| src/app/api/boards/[boardName]/[contentId]/comments/route.ts, community-on-blog/[postId]/comments/route.ts | 이모티콘 목록, 작성자 사용 권한, 내 사용 권한 응답 | 완료 |
| EmoticonPicker.tsx, CommentForm.tsx, CommentList.tsx, CommentItem.tsx | 이모티콘 버튼과 창은 모두에게, 비구독자에게는 "이모티콘은 구독자만 사용 가능합니다" 안내 | 완료 |
| src/lib/service/emoticon.ts, commentMarkdown.ts | :이름: 나누기 함수를 공통으로 분리 | 완료 |
| src/app/api/site/[siteName]/chat/route.ts, messages/route.ts, emoticon-users/route.ts(새 파일), communityChat.tsx, src/app/communityChat.module.sass | 커뮤니티 채팅 이모티콘 버튼과 이미지 표시 (작성자 권한은 보여줄 때 확인, 실시간 메시지는 처음 보는 작성자만 따로 확인) | 완료 |
