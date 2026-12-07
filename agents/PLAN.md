# PLAN.md

> 마지막 갱신: 2026-12-08 / 작성: Claude
> 기준 브랜치: main / 이 작업은 아직 미커밋 상태

## 4. 현재 상태

- 지금 작업 중인 단계: 아바타 첫 글자 크기 자동 조절 (24px 14px ~ 40px 이상 20px) 완료, 클로이 화면 확인 대기
- 테스트 상태: tsc 통과
- 미커밋 변경 요약: `git status --short` 결과 기준으로 파일별 한 줄 설명

## 5. 완료한 것

- [x] 첫 글자를 span.avatar-initial로 감싸는 공통 아바타 추가 (`src/components/customUI/Avatar.tsx`)
- [x] MUI Avatar를 쓰던 41개 파일을 공통 아바타 import로 교체
- [x] 아바타 너비 기준 글꼴 크기 스타일 추가 (`src/app/globals.sass`)

## 12. 변경한 파일

(커밋 로그가 없으므로 이 목록이 변경 이력 역할)
| 파일 | 변경 내용 | 상태 (완료 / 작업 중 / 임시) |
|---|---|---|
| src/components/customUI/Avatar.tsx | 새 공통 아바타 | 완료 |
| src/app/globals.sass | .avatar-initial 글꼴 크기 | 완료 |
| 아바타 사용 41개 파일 | import 교체 | 완료 |

## 13. 인수인계 메모 (전환 시에만 작성)

- 다음 AI에게 한 줄 요약:
- 이어서 할 첫 행동:
- 시작 전 확인할 것: 이 문서를 읽고 `git status`와 `git diff`로 실제 변경을 확인한 뒤, 문서와 코드가 일치하는지 요약해서 보여줄 것
- 임시 코드 / 디버깅용 코드 위치: (작업 끝나기 전에 제거해야 할 것)
