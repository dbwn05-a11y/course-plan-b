# 수강신청 플랜 B

원하는 분반을 놓쳤을 때, 남은 분반으로 만들 수 있는 시간표를 찾고 비교하는 웹 서비스다. 강의와 신청 가능 여부는 사용자가 직접 입력하며 학교 수강신청 시스템에 신청을 전송하지 않는다.

React와 Vite로 화면을 구성하고 Firebase Authentication으로 로그인한다. Cloud Firestore에 계정별 강의와 시간표를 저장한다.

[화면과 데이터 구조](docs/screen-data-design.md) · [시간표 생성 설계](docs/timetable-design.md) · [저장과 삭제 취소 설계](docs/saved-timetable-design.md)

## 사용 순서

1. 이메일과 비밀번호로 회원가입하거나 로그인한다. 회원가입 화면에서는 비밀번호를 12자 이상 입력한다.
2. **강의 관리**에서 강의명과 학점을 입력한다. 각 강의의 **분반 관리**를 펼쳐 분반 번호, 요일, 수업 시간을 등록하고 신청하지 못한 분반을 표시한다. 월~금 수업을 지원하며 강의는 최대 6개, 강의별 분반은 최대 3개다.
3. **시간표 만들기**에서 원하는 강의와 추천 기준을 고르고 **시간표 생성하기**를 누른다. 선택한 강의마다 신청 가능한 분반을 하나씩 골라 수업이 겹치지 않는 조합을 찾는다.
4. **공강 많은 순** 또는 **대기 시간 짧은 순**으로 정렬한 상위 10개까지 확인한다. 순위 번호를 바꾸며 두 후보의 **비교 선택**을 체크하면 학점, 공강일 수, 대기 시간과 분반을 함께 볼 수 있다.
5. 원하는 순위를 열고 이름을 입력한 뒤 **이 시간표 저장**을 누른다. **저장한 시간표**에서 저장 당시의 강의와 분반을 확인하고 이름을 수정하거나 시간표를 삭제할 수 있다.

**최근 삭제 취소**는 마지막으로 삭제한 시간표 한 건을 복원한다. 새로고침하거나 로그아웃하면 취소 기록이 사라진다. 강의 삭제와 이름 변경에는 적용되지 않는다.

### 두 강의로 확인하는 예시

아래 두 강의만 선택하고 처음에는 모든 분반을 신청 가능으로 둔다.

| 강의 | 01분반 | 02분반 |
| --- | --- | --- |
| 자료구조 (3학점) | 월 09:00–10:00 | 화 09:00–10:00 |
| 데이터베이스 (3학점) | 월 09:30–10:30 | 수 09:00–10:00 |

두 강의의 01분반은 월요일에 30분 겹친다. 따라서 네 가지 조합 중 세 가지가 남는다. 자료구조 02분반을 신청 불가로 바꾸고 다시 생성하면 **자료구조 01 + 데이터베이스 02**만 남는다. 이 결과를 저장한 뒤 새로고침하면 저장 목록에서 같은 두 분반을 확인할 수 있다.

## 설치 및 Firebase 설정

Node.js 24.22.0과 npm 11.19.1 환경에서 확인했다.

```bash
git clone https://github.com/dbwn05-a11y/course-plan-b.git
cd course-plan-b/web
npm ci
```

Firebase Console에서 프로젝트와 웹 앱을 등록하고,
Authentication의 로그인 방법에서 이메일/비밀번호를 사용 설정한다. 같은 프로젝트에 Cloud Firestore 데이터베이스를 생성하고 규칙 탭에 [firestore.rules](firestore.rules)의 내용을 적용해 게시한다.

web 폴더의 `.env.example`을 같은 폴더에 복사하여 `.env.local`로 저장한다.
각 항목에 Firebase 웹 앱 설정 값을 입력한다.

```dotenv
VITE_FIREBASE_API_KEY=
VITE_FIREBASE_AUTH_DOMAIN=
VITE_FIREBASE_PROJECT_ID=
VITE_FIREBASE_STORAGE_BUCKET=
VITE_FIREBASE_MESSAGING_SENDER_ID=
VITE_FIREBASE_APP_ID=
```

`.env.local`은 Git 추적에서 제외되며, 저장소에는 설정 예시인 `.env.example`을 포함한다.
환경변수를 변경하면 개발 서버를 다시 실행한다.

### 저장 경로와 권한

| 문서 경로 | 저장 내용 |
| --- | --- |
| `users/{userId}/courses/{courseId}` | 강의명, 학점, 분반별 신청 가능 여부와 수업 시간 |
| `users/{userId}/plans/{planId}` | 시간표 이름, 선택한 강의·분반·수업 시간의 사본, 최초 저장 시각 |

두 경로 모두 로그인한 사용자의 UID가 경로의 `userId`와 일치해야 읽고 쓸 수 있다. 앱에서 입력값을 검사하고 Firestore 규칙에서 소유권을 확인한다. [필드별 설명과 접근 범위](docs/screen-data-design.md)를 참고한다.

## 로컬 실행과 검사

설치 후 `web` 폴더에서 개발 서버를 시작하고 터미널에 표시된 Local 주소를 연다.

```bash
npm run dev
```

개발 서버를 켜 둔 채 검사하려면 새 터미널에서 저장소 루트로 이동한 뒤 실행한다.

```bash
cd web
npm run lint
npm test
npm run build
```

빌드 결과는 `web/dist`에 생성된다. Firebase 설정 값을 변경한 경우 개발 서버를 다시 시작하고 배포용 파일도 다시 빌드한다.

### JCloud 배포

JCloud의 Ubuntu 서버에서 Nginx로 `web/dist`의 파일을 제공한다. 2026년 12월 15일 [PR #17](https://github.com/dbwn05-a11y/course-plan-b/pull/17)을 병합한 [968f565](https://github.com/dbwn05-a11y/course-plan-b/commit/968f5658ac73da9e3f9d6d7569ddc8e7a508f023) 버전을 배포했다.

- [외부 접속 주소](http://s.jedutools.io:20085/)에서 첫 화면이 열리고 로그인과 회원가입 화면이 전환되는 것을 확인했다.
- 공개 주소는 HTTP이므로 비밀번호를 입력하지 않는다. 로그인 이후 기능은 SSH 터널로 같은 서버에 접속해 확인했다. 공개 HTTPS 설정과 해당 주소에서의 로그인 검증은 남아 있다.
- 채점용 계정 정보는 LMS 제출란에만 작성한다.

분반은 강의 문서 안에 배열로 저장한다. 새 분반에는 해당 강의에서 사용하지 않는 첫 번호를 붙인다. 예를 들어 `section-1`과 `section-3`이 있으면 `section-2`를 사용한다. 분반명을 수정해도 ID는 유지한다. 수업 시간 입력 행의 번호는 화면에서만 사용한다.

## 디자인 패턴 8종

[생성·추천 설계](docs/timetable-design.md)는 앞의 세 패턴을, [저장·복원 설계](docs/saved-timetable-design.md)는 나머지 다섯 패턴을 다룬다. 각 문서에 구조도, 설계 선택 이유, 대안과의 비교 및 검증 결과를 정리했다.

| 패턴 | 구현 위치 | 역할 |
| --- | --- | --- |
| Strategy | [FreeDaysStrategy, MinimumGapStrategy](web/src/timetableGenerator.js#L119) | 추천 기준에 맞춰 정렬 방법을 바꾼다. |
| Composite | [TimeSlot, TimeGroup](web/src/timetableGenerator.js#L5) | 한 수업과 여러 수업의 묶음에 같은 충돌 검사 방식을 적용한다. |
| Builder | [TimetableBuilder](web/src/timetableGenerator.js#L64) | 시간이 겹치지 않는 분반을 하나씩 추가해 시간표를 완성한다. |
| Facade | [SavedTimetableService](web/src/savedTimetableService.js#L37) | 화면에서 저장, 이름 변경, 삭제, 복원을 요청하는 창구를 통일한다. |
| Adapter | [FirestoreTimetableAdapter](web/src/savedTimetableRepository.js#L66) | Firestore 문서 ID와 시각을 앱에서 사용하는 형식으로 변환한다. |
| Observer | [subscribe](web/src/savedTimetableService.js#L55)와 [usePlans](web/src/SavedTimetablePanel.jsx#L6) | 저장 상태가 바뀌면 구독 중인 입력 폼과 목록을 갱신한다. |
| Command | [DeletePlanCommand](web/src/savedTimetableService.js#L13) | 삭제와 그 삭제를 취소하는 동작을 한 객체에 담는다. |
| Memento | [PlanMemento](web/src/savedTimetableService.js#L1) | 삭제 직전의 시간표를 보관해 원래 ID, 이름, 시각과 수업 내용을 복원한다. |

## 테스트와 GitHub Actions

2026년 12월 15일 기준 자동 테스트 26개가 모두 통과했다.

| 검사 | 확인한 내용 | 결과 |
| --- | --- | --- |
| [시간표 생성](web/src/timetableGenerator.test.js) | 충돌, 연속 수업, 신청 불가, 추천 기준, 최대 729개 조합과 상위 10개 제한 | 15/15 통과 |
| [분반 ID](web/src/createSectionId.test.js) | 강의별 번호 부여와 기존 ID가 섞인 경우의 중복 방지 | 2/2 통과 |
| [저장 서비스](web/src/savedTimetableService.test.js) | 조회, 중복 요청 방지, 저장·복원 실패 처리, 마지막 삭제 취소, 구독 해제 | 9/9 통과 |

저장 서비스 테스트는 메모리의 `Map`으로 저장소를 대체한다. 실제 Firestore와 연결한 결과는 아래에 따로 기록했다.

[CI 설정](.github/workflows/ci.yml)에 따라 push와 `main` 대상 PR에서 Ubuntu와 Node.js 24를 사용해 `npm ci`, `npm run lint`, `npm test`, `npm run build`를 순서대로 실행한다. 배포한 버전의 [GitHub Actions 실행 #18](https://github.com/dbwn05-a11y/course-plan-b/actions/runs/49499740252)이 성공했다.

### 로컬 화면과 실제 Firestore

- [시간표 만들기](docs/timetable-design.md)에서 분반이 없는 강의의 안내를 확인했다. 신청 가능한 강의만 선택해 후보 3개를 만들고 1번과 3번을 비교했다.
- [저장과 복원](docs/saved-timetable-design.md)에서 이름 수정 후 새로고침, 삭제 취소, 재로그인 후 조회를 확인했다. 저장한 분반과 수업 시간이 유지됐다.
- Firebase 규칙 플레이그라운드에서 강의와 시간표 경로의 접근 권한을 검사했다. 별도 계정으로 로그인해 다른 사용자의 데이터 변경을 시도하는 검증은 남아 있다.

### JCloud 배포본 검증

2026년 12월 15일 Edge에서 SSH 터널을 통해 배포본을 열고 실제 Firebase 계정 두 개로 확인했다.

| 확인 항목 | 실행한 내용 | 결과 |
| --- | --- | --- |
| 분반 등록 | 계정 A에서 `테스트2`의 01분반을 월요일 09:00–10:00로 등록 | 새로고침 후에도 분반 1개 유지 |
| 충돌 제외와 비교 | `테스트 강의`와 `테스트2`를 선택해 시간표를 생성하고 두 후보를 비교 | 월요일에 겹치는 조합이 빠지고 월·화, 월·수 두 후보만 표시됨. 각각 6학점, 공강 3일, 대기 0분 |
| 저장과 조회 | 월·화 후보를 `JCloud 테스트 월화`로 저장하고 새로고침 | 기존 시간표와 새 시간표가 함께 표시되고 새 시간표의 두 분반과 시간이 유지됨 |
| 계정 전환 | 계정 A에서 로그아웃한 뒤 계정 B로 로그인 | A의 강의 6개와 시간표 2개가 B 화면에 나타나지 않음. B의 강의와 시간표는 모두 0개 |

계정 전환 검사는 화면에 표시되는 목록을 확인했다. 다른 UID의 문서에 대한 접근 거부는 아래 [Firestore 보안 규칙 테스트](#firestore-보안-규칙-테스트)에서 모의 요청으로 확인했다.

## 인증 기능 확인 결과

2026-12-07 로컬 환경에서 수동으로 확인했다.

- 회원가입 성공 후 자동 로그인
- 새로고침 후 로그인 상태 유지
- 로그아웃 후 로그인 화면 표시
- 기존 계정으로 재로그인
- 잘못된 비밀번호로 로그인할 때 오류 메시지 표시
- 회원가입 시 12자 미만 비밀번호 입력 차단
- 이미 가입된 이메일로 회원가입할 때 오류 메시지 표시
- 배포용 빌드 성공
- lint 검사 통과

회원가입 화면은 비밀번호를 12자 이상 입력하도록 검사한다.
Firebase 서버의 비밀번호 정책은 별도 설정 사항이다.

## 강의 및 분반 관리

### 기능 테스트 결과

| 테스트 항목 | 결과 |
|---|---|
| 강의 등록·조회·수정·삭제 | 통과 |
| 분반 등록·조회·수정·삭제 | 통과 |
| 복수 수업 시간 등록 | 통과 |
| 신청 불가 표시 및 해제 | 통과 |
| 새로고침 후 데이터 유지 | 통과 |
| 로그아웃 및 재로그인 후 데이터 유지 | 통과 |
| 강의 및 분반 등록 개수 제한 | 통과 |
| 중복 분반명 등록 차단 | 통과 |
| 같은 분반의 수업 시간 중복 차단 | 통과 |
| 시작 시간과 종료 시간 유효성 검사 | 통과 |
| 연속된 수업 시간 등록 허용 | 통과 |

### Firestore 보안 규칙 테스트

2026년 12월 15일 Firebase 규칙 플레이그라운드에서
users/userA/courses/course1 경로를 대상으로 검증했다.

| 접근 주체 | 요청 | 예상 결과 | 실제 결과 |
|---|---|---|---|
| 비로그인 사용자 | get | 거부 | 거부 |
| 다른 사용자(userB) | get | 거부 | 거부 |
| 본인(userA) | get | 허용 | 허용 |
| 다른 사용자(userB) | delete | 거부 | 거부 |

저장 시간표 경로 `users/userA/plans/plan1`에서는 `get`과 `delete`를 각각 모의 실행했다. 두 요청 모두 본인은 허용됐고 다른 사용자와 비로그인 사용자는 거부됐다. [권한 검증 기록](docs/saved-timetable-design.md)에 조건과 결과를 정리했다.

## 진행 기록

- 2026-11-25: 주제 선정, 초기 기능 범위 정리, GitHub 저장소 생성.
- 2026-12-03: 화면 흐름과 데이터 구조 설계 문서 작성 및 병합.
- 2026-12-07: React 기본 화면 작성, 로컬 화면 확인, 배포용 빌드 성공.
- 2026-12-07: Firebase 이메일·비밀번호 회원가입, 로그인, 로그아웃 구현 및 동작 확인.
- [PR #8](https://github.com/dbwn05-a11y/course-plan-b/pull/8)에서 강의·분반 관리와 Firestore 저장을 연결했다. 당시 lint와 빌드가 성공했고 JavaScript 번들 크기 경고(804.13 kB)가 있었다.
- [PR #10](https://github.com/dbwn05-a11y/course-plan-b/pull/10)에서 시간표 생성·추천·비교 및 GitHub Actions를 추가했다.
- [PR #12](https://github.com/dbwn05-a11y/course-plan-b/pull/12)에서 사용자별 저장과 삭제 취소를 구현했다.
- [PR #14](https://github.com/dbwn05-a11y/course-plan-b/pull/14)에서 주요 화면을 메뉴로 구분하고 반응형 레이아웃을 적용했다.
- [PR #16](https://github.com/dbwn05-a11y/course-plan-b/pull/16)에서 README와 디자인 패턴 8종의 설계·검증 기록을 정리했다.
- [PR #17](https://github.com/dbwn05-a11y/course-plan-b/pull/17)에서 분반 ID 생성 방식을 바꾸고 테스트 2개를 추가했다.

## 의존성 관리

Firebase 설치 후 npm audit에서 발견된 간접 의존성 문제를 처리하기 위해
`@firebase/firestore`가 사용하는 `@grpc/grpc-js`를
package.json의 overrides로 1.14.7에 고정했다.

적용 후 npm audit에서 취약점 0건을 확인했다.
웹 인증 및 Firestore 기반 강의·분반 관리 기능의 동작을 확인했다.
Firebase 업데이트 시 이 override의 필요성을 다시 확인한다.

## 참고 자료 및 AI 활용

- 수업 7주차 React·Firebase 자료와 [Firebase 인증 문서](https://firebase.google.com/docs/auth/web/password-auth), [Firestore 문서](https://firebase.google.com/docs/firestore/)를 인증과 데이터 연동에 참고했다.
- React·Vite 기본 템플릿을 사용하고 [Vite 환경변수 문서](https://vite.dev/guide/env-and-mode.html)를 참고해 Firebase 설정을 분리했다.
- ChatGPT와 Codex의 도움으로 Firebase 초기화와 인증, 강의·분반 관리, 시간 검증, 추천 알고리즘, 저장·복원, 반응형 화면 코드를 작성하고 의존성 문제를 점검했다. 자동 테스트, GitHub Actions 설정과 설계 문서 작성에도 AI를 활용했다.
- JCloud의 HTTP 환경에서 분반 등록이 실패할 가능성을 검토할 때 Codex를 활용했다. UUID 직접 생성 코드를 강의별 빈 번호를 찾는 방식으로 바꾸고 테스트를 작성하는 데도 도움을 받았다. 배포 후에는 Codex로 브라우저에서 분반 등록, 시간표 비교·저장, 계정 전환 후 목록을 확인하고 결과를 정리했다.
- 제안된 코드를 프로젝트에 적용한 뒤 lint, 자동 테스트, 빌드와 로컬 브라우저 동작으로 확인했다. Firestore 권한은 규칙 플레이그라운드에서 별도로 검사했다. 구현 단위별 변경 내용과 검증 근거는 위 PR과 설계 문서에 기록했다.
