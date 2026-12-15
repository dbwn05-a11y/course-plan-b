# 시간표 저장과 삭제 취소 설계

[이슈 #11](https://github.com/dbwn05-a11y/course-plan-b/issues/11) · [화면과 데이터 설계](screen-data-design.md) · [추천 알고리즘 설계](timetable-design.md)

## 1. 무엇을 복원할 것인가

화요일 02분반을 선택해 시간표를 저장한 뒤 후보 강의를 바꾸면, 저장 목록에는 어떤 정보가 보여야 할까? 이 기능에서는 사용자가 저장할 당시의 강의명, 학점, 분반, 수업 시간을 그대로 보여 준다. 시간표를 삭제했다가 취소해도 처음 저장한 시각과 수정한 이름까지 유지한다.

| 구분 | 보관 내용 | 유지 범위 |
| --- | --- | --- |
| Firestore 문서 | 이름, 선택한 강의와 분반의 사본, 최초 저장 시각 | 삭제할 때까지 사용자별로 보관 |
| 삭제 취소 기록 | 마지막으로 삭제에 성공한 시간표의 문서 ID와 내용 | 현재 서비스 인스턴스에서 한 건만 보관 |
| 추천 결과 | 현재 선택한 강의로 생성한 후보 | 강의 데이터가 바뀌면 생성 화면을 초기화 |

삭제 취소의 대상은 **저장한 시간표 한 건**이다. 이름 변경이나 후보 강의 삭제는 취소 대상에서 제외한다. 새로고침과 로그아웃으로 삭제 취소 기록이 사라진다는 점을 화면에 안내한다.

## 2. 구현 범위와 구조

[기존 버전과 구현 비교](https://github.com/dbwn05-a11y/course-plan-b/compare/e92412a...27cd61c)에서 변경한 파일을 확인할 수 있다. 기존 버전은 추천 결과를 생성하고 비교하는 단계까지 지원했다. 저장소와 서비스, 테스트는 `e61261e`에서 추가했고 화면은 `27cd61c`에서 연결했다.

[CourseManager.jsx](../web/src/CourseManager.jsx)는 사용자 ID를 키로 삼아 [SavedTimetablePanel.jsx](../web/src/SavedTimetablePanel.jsx)을 렌더링한다. 그 안의 [TimetablePanel.jsx](../web/src/TimetablePanel.jsx)은 추천 결과마다 `renderSave`를 호출한다. 추천 상세와 저장 목록은 `TimetableCourses`로 분반과 시간을 같은 형식으로 표시한다.

| 패턴 | 분류 | 구현 객체 | 해결할 문제 |
| --- | --- | --- | --- |
| Facade | 구조 | `SavedTimetableService` | 화면마다 요청 순서와 오류 처리 방식이 달라지는 문제 |
| Adapter | 구조 | `FirestoreTimetableAdapter` | 앱의 시간표 객체와 Firestore 문서 형식의 차이 |
| Observer | 행동 | `subscribe`, `#update`, `usePlans` | 여러 저장 폼과 목록이 하나의 처리 상태를 공유해야 하는 문제 |
| Command | 행동 | `DeletePlanCommand` | 삭제 요청 하나를 나중에 취소하는 문제 |
| Memento | 행동 | `PlanMemento` | 삭제한 시간표의 중첩 데이터가 이후 변경에 영향을 받는 문제 |

아래 각 절의 대안은 패턴을 쓰지 않았을 경우를 가정한 설계다. 실제 변경 이력과 구분하기 위해 현재 구현의 코드만 인용했다.

## 3. Facade — 화면에서 요청 하나로 처리하기

저장 버튼을 누를 때마다 목록 준비 여부와 중복 요청을 검사하고, 저장 결과를 목록에 반영해야 한다. [SavedTimetableService](../web/src/savedTimetableService.js)는 이 순서를 관리하며 화면에 `load`, `save`, `rename`, `remove`, `undoDelete`를 제공한다.

```mermaid
flowchart LR
    F["SaveTimetableForm"] -->|save| S["SavedTimetableService"]
    P["SavedPlan"] -->|rename 또는 remove| S
    L["SavedList"] -->|load 또는 undoDelete| S
    S --> R["저장소"]
    S --> C["DeletePlanCommand"]
    C --> R
```

`save`는 저장소의 응답을 기다린 뒤 `#merge`로 같은 ID를 한 번만 포함하고 최초 저장 시각순으로 정렬한다. `#run`은 처리 중인 요청이 있으면 새 요청을 거절하고, 실패하면 기존 목록을 유지하며 오류를 알린다.

```js
  save(name, timetable) {
    return this.#run(async () => {
      const plan = await this.repository.save(name, timetable)
      return this.#merge(plan)
    }, '시간표를 저장했습니다.')
  }
```

- **대안과 비교** 각 폼에서 저장소를 직접 호출하면 폼마다 중복 요청 방지와 목록 갱신 코드를 작성해야 한다. 공통 절차를 한 곳에 두어 요청별 처리가 일관된다.
- **비용과 한계** 한 서비스에서 `busy`를 공유하므로 저장 중에는 다른 시간표의 수정도 대기한다. 별도 탭의 동시 요청까지 막지는 않는다.
- **검증** 자동 테스트에서 초기 조회 전 저장 차단, 조회 실패 후 재시도, 동시 저장 요청 중 한 건만 반영, 저장 실패 시 성공 문구와 새 항목이 없는 상태를 확인했다.

## 4. Adapter — 앱과 Firestore 사이의 변환

서비스가 사용하는 `planId`는 Firestore 문서 ID이고, 앱에서 밀리초로 다루는 `createdAt`은 문서에 `Timestamp`로 기록한다. [FirestoreTimetableAdapter](../web/src/savedTimetableRepository.js)는 이 차이를 변환하고 사용자별 경로를 구성한다.

```mermaid
flowchart LR
    S["서비스와 삭제 명령"] -->|"getAll, save, rename, remove, restore"| A["FirestoreTimetableAdapter"]
    A -->|toFirestore| D["Firestore 문서"]
    D -->|fromFirestore| A
    A -->|"planId와 밀리초 시각"| S
```

```js
function toFirestore(plan) {
  return {
    name: validateName(plan.name),
    selectedCourses: copySelectedCourses(plan.selectedCourses),
    createdAt: Timestamp.fromMillis(plan.createdAt),
  }
}
```

`fromFirestore`는 문서 ID와 `data.createdAt.toMillis()`를 읽는다. `copySelectedCourses`는 강의별로 선택한 분반의 모든 수업 시간을 복사한다. `rename`은 이름만 갱신한다. `restore`는 원래 ID의 문서가 있으면 트랜잭션에서 복원을 중단해 덮어쓰기를 방지한다.

- **대안과 비교** 서비스가 직접 문서 경로와 SDK 자료형을 다루면 단위 테스트도 SDK에 의존한다. 저장소의 다섯 메서드만 맞추면 테스트에서는 메모리 저장소를 주입할 수 있다.
- **비용과 한계** 문서 필드가 달라지면 양방향 변환 코드를 함께 수정해야 한다. 최초 저장 시각은 클라이언트의 `Date.now()`에서 오므로 기기 시계에 영향을 받는다.
- **검증** 로컬 앱에서 실제 Firestore에 저장하고 이름을 바꾼 뒤 새로고침했다. 수정한 이름과 기존 저장 시각이 유지됐다. 메모리 저장소를 쓴 자동 테스트의 범위는 서비스 동작까지다.

## 5. Observer — 여러 폼과 목록에 상태 알리기

각 추천 카드에는 별도 저장 폼이 있다. 한 폼에서 저장을 시작하면 나머지 폼도 처리 중임을 알아야 하고, 저장을 마치면 목록의 건수도 바뀌어야 한다.

```mermaid
flowchart TD
    S["SavedTimetableService"] -->|"상태 교체 후 알림"| N["등록된 listener 집합"]
    N --> A["SaveTimetableForm의 usePlans"]
    N --> B["SavedList의 usePlans"]
    A -->|getSnapshot| S
    B -->|getSnapshot| S
```

[서비스](../web/src/savedTimetableService.js)는 구독 함수를 집합에 등록한다. `#update`가 상태 객체를 교체하고 등록된 함수를 호출하면 [화면](../web/src/SavedTimetablePanel.jsx)의 `useSyncExternalStore`가 최신 상태를 읽는다.

```js
  subscribe = listener => {
    this.#listeners.add(listener)
    return () => this.#listeners.delete(listener)
  }
```

```jsx
function usePlans(service) {
  return useSyncExternalStore(service.subscribe, service.getSnapshot)
}
```

- **대안과 비교** 각 폼이 자체 처리 상태만 관리하면 다른 폼과 목록을 갱신할 콜백을 계속 전달해야 한다. 구독 방식에서는 폼과 목록이 서로를 참조할 필요가 없다.
- **비용과 한계** 알림마다 모든 구독자가 상태를 확인한다. 구독 범위는 현재 화면의 서비스이며 다른 기기에서 바뀐 Firestore 데이터는 다시 조회해야 한다.
- **검증** 자동 테스트에서 조회 시작과 종료 때 `busy` 값이 각각 `true`, `false`로 기록됐다. 구독을 해제한 뒤 저장했을 때 추가 알림이 없었다.

## 6. Command — 마지막 삭제 요청을 취소하기

[SavedPlan](../web/src/SavedTimetablePanel.jsx)에서 사용자가 삭제를 확인하면 서비스가 [DeletePlanCommand](../web/src/savedTimetableService.js)에 저장소와 대상 ID를 전달한다. 서비스는 실행에 성공한 명령을 보관하고, 사용자가 ‘최근 삭제 취소’를 누르면 같은 명령의 `undo`를 호출한다.

```mermaid
sequenceDiagram
    participant UI as 삭제 버튼과 취소 버튼
    participant S as SavedTimetableService
    participant C as DeletePlanCommand
    participant R as FirestoreTimetableAdapter
    UI->>S: remove(planId)
    S->>C: execute()
    C->>R: remove(planId)
    R-->>C: 삭제 직전 시간표
    C->>C: PlanMemento 생성
    C-->>S: 삭제 완료
    S->>S: 마지막 명령 보관
    UI->>S: undoDelete()
    S->>C: undo()
    C->>R: restore(plan)
    R-->>C: 복원된 시간표
    C-->>S: 시간표 반환
    S->>S: 명령 해제 후 목록 갱신
```

```js
  remove(planId) {
    return this.#run(async () => {
      const command = new DeletePlanCommand(this.repository, planId)
      await command.execute()
      this.#lastDelete = command
      return this.#state.plans.filter(plan => plan.planId !== planId)
    }, '시간표를 삭제했습니다.')
  }
```

- **대안과 비교** 삭제된 카드 내부에 취소 함수를 두면 카드가 목록에서 사라질 때 취소 정보도 사라질 수 있다. 서비스가 명령을 보관하면 목록에서 해당 카드가 사라진 뒤에도 취소할 수 있다.
- **비용과 한계** 실행과 취소 순서를 관리하는 객체가 추가된다. 두 건을 연속 삭제하면 나중에 삭제한 한 건만 복원할 수 있다.
- **검증** 자동 테스트에서 A와 B를 차례로 삭제한 뒤 B만 복원했다. 복원이 실패했을 때는 취소 가능 상태가 유지됐고 재시도에 성공했다.

## 7. Memento — 삭제 직전의 값을 보존하기

시간표 안에는 강의, 분반, 수업 시간 배열이 중첩돼 있다. 삭제 직전의 값을 보관하려면 이후에 화면에서 참조하던 객체가 바뀌어도 백업이 유지되어야 한다.

```mermaid
flowchart LR
    R["저장소의 remove"] -->|삭제한 시간표| C["DeletePlanCommand"]
    C -->|"생성 시 깊은 복사"| M["PlanMemento의 비공개 사본"]
    M -->|"restore 시 새 사본"| C
    C -->|"원래 ID와 내용"| W["저장소의 restore"]
```

[PlanMemento](../web/src/savedTimetableService.js)는 생성할 때와 복원할 때 각각 깊은 복사를 수행한다. 명령은 메멘토를 보관하며 내부 데이터를 직접 수정하지 않는다. 복원에 성공하면 명령의 백업과 서비스의 마지막 명령 참조를 해제한다.

```js
class PlanMemento {
  #snapshot

  constructor(plan) {
    this.#snapshot = structuredClone(plan)
  }

  restore() {
    return structuredClone(this.#snapshot)
  }
}
```

- **대안과 비교** 얕게 복사하면 수업 시간 배열을 공유해 원래 객체의 수정이 백업에 반영될 수 있다. 깊은 복사로 삭제 직전 값을 보존한다. Command가 실행과 취소 순서를 결정하고 Memento가 그때 필요한 데이터를 보호한다.
- **비용과 한계** 복사할 때 시간과 메모리가 필요하다. 메멘토는 메모리에만 존재하므로 삭제와 복원 사이에 페이지를 새로고침하면 복원할 수 없다.
- **검증** 자동 테스트에서 삭제 후 이전 강의 객체의 수업 요일을 변경해도 복원한 결과가 원본과 일치했다. ID, 이름, 최초 저장 시각, 강의와 중첩 수업 정보까지 비교했다.

## 8. 검증 기록

### 8.1 자동 테스트와 빌드

저장소 루트에서 의존성이 설치된 `web` 폴더로 이동해 다음 명령으로 재현할 수 있다.

```bash
cd web
npm test
npm run lint
npm run build
```

2026년 12월 15일, Node.js 24.22.0에서 [시간표 생성 테스트](../web/src/timetableGenerator.test.js) 15개와 [저장 서비스 테스트](../web/src/savedTimetableService.test.js) 9개가 모두 통과했다. [GitHub Actions 실행 #4](https://github.com/dbwn05-a11y/course-plan-b/actions/runs/49475310814)에서 `feat/saved-timetables`의 `27cd61c`에 대해 의존성 설치, lint, 테스트, 빌드가 성공했다.

저장 서비스 테스트는 `generateTimetables`가 생성한 결과와 `Map` 기반 저장소를 사용한다. 조회·저장·복원 실패는 테스트에서 저장소 메서드가 예외를 던지도록 설정해 재현했다.

### 8.2 로컬 화면과 실제 Firestore

UI 개선 전인 2026년 12월 15일에 Edge에서 로그인한 상태로 `localhost:5173`에 접속했다. 저장 목록은 비어 있었고, 분반 세 개가 등록된 ‘테스트 강의’ 한 과목을 선택했다.

| 동작 | 예상 | 실제 결과 |
| --- | --- | --- |
| 시간표 생성 | 분반별로 후보 한 개씩 표시 | 후보 3개와 각각의 저장 폼 표시 |
| 첫 후보에서 이름을 비우고 저장 | 필수 입력 안내, 저장 건수 유지 | 브라우저가 입력을 요청했고 목록은 0건 |
| ‘플랜 B 테스트’ 저장 후 상세 열기 | 추천받은 강의와 분반 그대로 표시 | 1건, 3학점, 02분반, 화요일 09:00–10:00 |
| ‘플랜 B 테스트 (화요일)’로 수정 후 새로고침 | 변경한 이름 유지 | 수정한 이름으로 1건 조회 |
| 해당 테스트 항목 삭제 | 빈 목록과 취소 버튼 표시 | 0건, ‘최근 삭제 취소’ 표시 |
| 삭제 취소 후 다시 새로고침 | 기존 이름, 시각, 분반과 수업 시간 유지 | 1건, 수정한 이름과 최초 저장 시각 14:53:29, 02분반 화요일 09:00–10:00 유지 |

**[PR #14](https://github.com/dbwn05-a11y/course-plan-b/pull/14) 화면에서 다시 확인한 결과**

추천 순위 버튼을 누르면 해당 후보의 상세와 저장 폼이 보인다. 저장 후 **저장 목록 보기**로 이동하면 기존 시간표와 새 시간표를 함께 확인할 수 있다. 아래 검증에는 화요일 02분반 시간표가 저장된 계정을 사용했다.

| 동작 | 기대 결과 | 실제 결과 |
| --- | --- | --- |
| 월요일 01분반 후보를 별도 이름으로 저장 | 기존 항목 유지, 새 항목 추가 | 화요일과 월요일 시간표가 함께 표시됨 |
| 월요일 항목의 이름 수정 후 새로고침 | 변경한 이름 유지 | 수정한 이름으로 조회됨 |
| 월요일 항목 삭제 후 최근 삭제 취소 | 수정한 이름과 복수 수업 시간 복원 | 이름과 월요일 09:00–10:00, 10:00–11:00 두 수업 복원 |
| 월요일 테스트 항목만 다시 삭제하고 새로고침 | 원래 항목만 유지 | 화요일 02분반 시간표 1건 확인 |

### 8.3 접근 권한과 추가 확인 범위

[firestore.rules](../firestore.rules)에서 `users/{userId}/plans/{planId}`는 로그인한 사용자의 UID가 경로의 `userId`와 일치할 때 읽기와 쓰기를 허용한다. 이름 길이와 강의 수는 앱에서 검사한다. 현재 규칙은 소유권을 확인하며 문서의 필드 형식까지 검사하지 않는다.

2026년 12월 15일 Firebase 규칙 플레이그라운드에서 `users/userA/plans/plan1`에 대해 6건을 모의 실행했다.

| 요청 주체 | 예상 결과 | get 실제 결과 | delete 실제 결과 |
| --- | --- | --- | --- |
| 소유자 userA | 두 요청 허용 | 허용 | 허용 |
| 다른 사용자 userB | 두 요청 거부 | 거부 | 거부 |
| 비로그인 | 두 요청 거부 | 거부 | 거부 |

| 추가 검증 | 기대 결과 | 이 기록의 범위 |
| --- | --- | --- |
| 같은 계정으로 로그아웃 후 재로그인 | 복원한 시간표가 다시 조회됨 | 재로그인 후 화요일 02분반 시간표 확인 |
| 다른 계정으로 로그인 | 첫 계정의 저장 목록이 노출되지 않음 | 계정 A의 시간표 2개가 계정 B에 보이지 않았고, B에서 새로고침한 뒤에도 0개로 표시됨 |
| 원본 강의 변경 후 저장 상세 다시 열기 | 저장 당시의 수업 정보 유지 | 사본 생성 코드 확인 |
| JCloud 배포본에서 저장 및 재조회 | 새로고침 후 시간표 이름과 두 분반 유지 | SSH 터널로 접속해 `JCloud 테스트 월화`의 월요일 01분반과 화요일 02분반을 확인함 |

## 9. AI 활용과 검토

ChatGPT와 Codex의 도움으로 저장소와 서비스 분리, 삭제 취소 처리, React 화면 연결, 자동 테스트 및 문서 초안을 작성했다. 기존 추천 결과의 `selectedCourses` 구조에 맞춰 저장할 필드를 정하고, 추천 카드와 저장 목록에 같은 표시 컴포넌트를 연결했다. 자동 테스트 결과와 로컬 브라우저의 실제 저장·수정·복원 결과를 구분해 기록했다.
