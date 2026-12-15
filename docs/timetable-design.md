# 대안 시간표 생성 및 추천 알고리즘 설계

## 1. 설계 목적

수강신청에 실패한 분반을 제외하고, 수업 시간이 겹치지 않는
대안 시간표를 자동으로 생성하여 사용자가 비교할 수 있도록 한다.

시간표 생성, 시간 충돌 검사, 추천 기준에 따른 정렬의 역할을
분리하여 기능을 수정하거나 확장하기 쉽도록 설계하였다.

## 2. 적용 디자인 패턴

| 디자인 패턴 | 분류 | 적용 대상 | 주요 역할 |
|---|---|---|---|
| Strategy | 행동 패턴 | 시간표 추천 | 추천 기준에 따른 정렬 방식 변경 |
| Composite | 구조 패턴 | 시간 충돌 검사 | 개별 수업과 수업 시간 그룹을 동일한 방식으로 검사 |
| Builder | 생성 패턴 | 시간표 생성 | 유효한 분반을 단계적으로 조합하여 시간표 생성 |

세 패턴은 [timetableGenerator.js](../web/src/timetableGenerator.js)에 구현했다. [TimetablePanel.jsx](../web/src/TimetablePanel.jsx)에서 선택한 강의와 추천 기준을 `generateTimetables`에 전달한다. 선택한 결과를 저장하는 과정은 [저장과 삭제 취소 설계](saved-timetable-design.md)에 정리했다.

## 3. 전체 처리 흐름

```mermaid
flowchart TD
    A[사용자가 강의 선택] --> B[추천 기준 선택]
    B --> C[강의 및 분반 입력 검증]
    C --> D[신청 불가 분반 제외]
    D --> E[강의별 분반 조합 탐색]
    E --> F{수업 시간 충돌 여부}
    F -->|충돌 발생| G[해당 조합 제외]
    F -->|충돌 없음| H[분반 추가]
    H --> I{모든 강의 선택 완료}
    I -->|아니오| E
    I -->|예| J[공강 일수 및 대기 시간 계산]
    J --> K[유효한 시간표 수집]
    K --> L[추천 기준에 따라 정렬]
    L --> M[상위 10개 시간표 표시]
    M --> N[시간표 비교]
```

모든 유효한 조합을 탐색한 뒤 정렬하며,
생성 가능한 시간표가 없는 경우에는 원인을 안내한다.

## 4. Strategy 패턴

### 4.1 적용 목적

사용자마다 원하는 시간표의 기준이 다르다.

어떤 사용자는 학교에 등교하는 일수를 줄이고 싶어 하고,
다른 사용자는 수업 사이의 대기 시간을 줄이고 싶어 한다.

추천 기준이 변경되더라도 시간표 생성 알고리즘을 수정하지
않도록 정렬 방식을 독립된 클래스로 분리하였다.

### 4.2 참여 객체 및 역할

| 구성 요소 | 역할 |
|---|---|
| generateTimetables | 사용자가 선택한 정렬 전략을 사용하는 함수 |
| FreeDaysStrategy | 공강 일수가 많은 시간표를 우선 추천 |
| MinimumGapStrategy | 수업 사이 대기 시간이 짧은 시간표를 우선 추천 |
| strategies | 추천 기준과 전략 객체를 연결 |
| TimetablePanel | 사용자의 추천 기준 선택을 전달 |

두 전략 클래스는 공통으로 `compare(a, b)` 메서드를 제공한다.

### 4.3 구조도

```mermaid
classDiagram
    class TimetablePanel {
        handleGenerate()
    }

    class generateTimetables {
        selectStrategy()
    }

    class FreeDaysStrategy {
        compare(a, b)
    }

    class MinimumGapStrategy {
        compare(a, b)
    }

    TimetablePanel --> generateTimetables : 추천 기준 전달
    generateTimetables --> FreeDaysStrategy : 공강 우선
    generateTimetables --> MinimumGapStrategy : 대기 시간 우선
```

구조도에서 selectStrategy는 전략 선택 과정을 나타내며,
실제 구현에서는 strategies 객체를 통해 전략을 선택한다.

### 4.4 구현 위치 및 핵심 코드

- `web/src/timetableGenerator.js`
  - FreeDaysStrategy
  - MinimumGapStrategy
  - strategies
  - generateTimetables
- `web/src/TimetablePanel.jsx`
  - handleGenerate

```javascript
class FreeDaysStrategy {
  compare(a, b) {
    return (
      b.freeDays - a.freeDays ||
      a.gapMinutes - b.gapMinutes ||
      a.id.localeCompare(b.id)
    )
  }
}

class MinimumGapStrategy {
  compare(a, b) {
    return (
      a.gapMinutes - b.gapMinutes ||
      b.freeDays - a.freeDays ||
      a.id.localeCompare(b.id)
    )
  }
}

const strategies = {
  freeDays: new FreeDaysStrategy(),
  minimumGap: new MinimumGapStrategy(),
}
```

사용자가 선택한 추천 기준에 맞는 전략 객체를 사용한다.

```javascript
const strategy = strategies[priority]

results.sort((a, b) => strategy.compare(a, b))
```

### 4.5 적용 전후 설계 비교

| 구분 | 조건문 중심 설계 | Strategy 적용 설계 |
|---|---|---|
| 정렬 방식 | 하나의 함수 내부에서 조건문으로 처리 | 전략별 클래스로 분리 |
| 기준 추가 | 기존 정렬 로직 수정 | 새로운 전략 클래스 및 등록 항목 추가 |
| 테스트 | 여러 정렬 조건을 함께 확인 | 추천 기준별 동작 확인 가능 |
| 유지보수 | 조건이 증가할수록 복잡해짐 | 추천 기준별로 독립적인 수정 가능 |

### 4.6 장점 및 한계

- 추천 기준을 변경해도 시간표 생성 과정은 유지할 수 있다.
- 새로운 추천 기준을 추가하기 쉽다.
- 정렬 전략을 개별적으로 검증할 수 있다.
- 단순한 조건문에 비해 클래스와 관리해야 하는 객체가 증가한다.
- 새로운 전략을 추가하면 전략 등록과 화면 선택 항목도 수정해야 한다.

### 4.7 검증 결과

자동 테스트와 별도의 두 강의 조합 테스트를 통해
추천 기준에 따른 결과 변화를 확인하였다.

| 추천 기준 | 첫 번째 추천 결과 | 결과 |
|---|---|---|
| 공강 많은 순 | 공강 4일, 대기 시간 120분 | 통과 |
| 대기 시간 짧은 순 | 공강 3일, 대기 시간 0분 | 통과 |

동일한 강의와 분반을 입력했을 때 추천 기준에 따라
첫 번째 시간표가 달라지는 것을 확인하였다.

## 5. Composite 패턴

### 5.1 적용 목적

하나의 분반에는 여러 수업 시간이 포함될 수 있으며,
하나의 시간표에는 여러 분반이 포함된다.

개별 수업 시간과 여러 수업 시간의 집합을 동일한 방식으로
검사할 수 있도록 Composite 패턴을 적용하였다.

### 5.2 참여 객체 및 역할

| 구성 요소 | 역할 |
|---|---|
| TimeSlot | 하나의 수업 시간을 표현하는 Leaf 객체 |
| TimeGroup | 여러 TimeSlot 또는 TimeGroup을 포함하는 Composite 객체 |
| overlaps | 개별 객체와 그룹이 공통으로 제공하는 충돌 검사 메서드 |
| TimetableBuilder | 시간 그룹을 이용하여 새로운 분반의 충돌 여부 검사 |

### 5.3 구조도

```mermaid
classDiagram
    class TimeSlot {
        meeting
        overlaps(other)
    }

    class TimeGroup {
        children
        overlaps(meeting)
    }

    class TimetableBuilder {
        schedule
        addSection(course, section)
        build()
    }

    TimeGroup o-- TimeSlot : 개별 수업 포함
    TimeGroup o-- TimeGroup : 하위 그룹 포함
    TimetableBuilder --> TimeGroup : 충돌 검사 요청
```

실제 시간표는 다음과 같은 계층 구조로 구성된다.

```mermaid
flowchart TD
    A[전체 시간표 TimeGroup] --> B[강의 A 분반 TimeGroup]
    A --> C[강의 B 분반 TimeGroup]
    B --> D[월요일 수업 TimeSlot]
    B --> E[수요일 수업 TimeSlot]
    C --> F[화요일 수업 TimeSlot]
```

### 5.4 구현 위치 및 핵심 코드

- `web/src/timetableGenerator.js`
  - TimeSlot
  - TimeGroup
  - TimetableBuilder.addSection

```javascript
class TimeSlot {
  constructor(meeting) {
    this.meeting = meeting
  }

  overlaps(other) {
    const { day, startMin, endMin } = this.meeting

    return (
      day === other.day &&
      startMin < other.endMin &&
      other.startMin < endMin
    )
  }
}
```

```javascript
class TimeGroup {
  constructor(children = []) {
    this.children = children
  }

  overlaps(meeting) {
    return this.children.some(child => child.overlaps(meeting))
  }
}
```

TimeSlot은 개별 수업의 충돌 여부를 검사한다.

TimeGroup은 자신이 포함하는 자식 객체에 충돌 검사를
위임하고, 하나라도 시간이 겹치면 충돌로 판단한다.

두 클래스가 동일한 overlaps 메서드를 제공하므로
호출하는 쪽에서는 객체의 종류를 구분할 필요가 없다.

### 5.5 적용 전후 설계 비교

| 구분 | 중첩 반복문 중심 설계 | Composite 적용 설계 |
|---|---|---|
| 검사 방식 | 강의, 분반, 수업 시간을 직접 순회 | 하위 객체에 검사 위임 |
| 복수 수업 처리 | 중첩 반복문 필요 | 그룹 단위로 처리 |
| 객체 사용 방식 | 개별 시간과 그룹을 구분 | 공통 메서드 사용 |
| 확장성 | 계층 변경 시 검사 코드 수정 | 그룹 내부 구조를 활용하여 확장 |

### 5.6 장점 및 한계

- 개별 수업과 복수 수업을 동일한 방식으로 검사할 수 있다.
- 충돌 검사 책임을 수업 시간 객체에 분리할 수 있다.
- 하나의 수업 시간이라도 겹치면 불필요한 검사를 중단할 수 있다.
- 단순 배열 순회보다 객체 생성과 메서드 호출이 증가한다.
- 수업 시간 데이터가 많아지면 검사 비용도 증가한다.

### 5.7 검증 결과

| 테스트 상황 | 예상 결과 | 실제 결과 |
|---|---|---|
| 같은 요일에 수업 시간이 겹침 | 조합 제외 | 통과 |
| 종료 시각과 다음 시작 시각이 같음 | 조합 허용 | 통과 |
| 복수 수업 시간 중 하나만 겹침 | 조합 제외 | 통과 |
| 요일이 다른 수업 | 조합 허용 | 통과 |

## 6. Builder 패턴

### 6.1 적용 목적

시간표를 생성할 때는 강의별 분반을 선택하고,
시간 충돌 여부를 확인하며, 최종적으로 학점과 공강 일수,
수업 사이 대기 시간을 계산해야 한다.

시간표를 완성하는 과정과 최종 결과를 만드는 역할을
분리하기 위해 Builder 패턴을 적용하였다.

### 6.2 참여 객체 및 역할

| 구성 요소 | 역할 |
|---|---|
| TimetableBuilder | 시간표를 단계적으로 구성하는 객체 |
| addSection | 충돌 여부를 검사하고 유효한 분반 추가 |
| build | 완성된 시간표 결과 객체 생성 |
| search | 분반 조합을 탐색하고 Builder 사용 순서를 제어 |
| calculateStatistics | 총 학점, 공강 일수, 대기 시간 계산 |

### 6.3 구조도

```mermaid
classDiagram
    class search {
        index
        builder
    }

    class TimetableBuilder {
        selectedCourses
        groups
        schedule
        addSection(course, section)
        build()
    }

    class TimeGroup {
        overlaps(meeting)
    }

    class Timetable {
        id
        selectedCourses
        freeDays
        gapMinutes
        totalCredits
    }

    search --> TimetableBuilder : 단계별 분반 추가
    TimetableBuilder --> TimeGroup : 시간 충돌 확인
    TimetableBuilder --> Timetable : 결과 객체 생성
```

search는 실제 구현에서 재귀 함수이며,
Timetable은 build 메서드가 반환하는 결과 객체를 의미한다.

### 6.4 구현 위치 및 핵심 코드

- `web/src/timetableGenerator.js`
  - TimetableBuilder
  - addSection
  - build
  - search
  - calculateStatistics

새로운 분반을 추가하기 전에 기존 시간표와 충돌하는지 검사한다.

```javascript
const conflict = section.meetings.some(meeting =>
  this.schedule.overlaps(meeting),
)

if (conflict) return null
```

기존 Builder의 상태를 직접 변경하지 않고
새로운 분반이 추가된 Builder를 반환한다.

```javascript
return new TimetableBuilder(
  [...this.selectedCourses, selectedCourse],
  [...this.groups, sectionGroup],
)
```

모든 강의의 분반 선택이 완료되면 최종 시간표를 생성한다.

```javascript
if (index === candidates.length) {
  results.push(builder.build())
  return
}
```

### 6.5 적용 전후 설계 비교

| 구분 | 단일 함수 중심 설계 | Builder 적용 설계 |
|---|---|---|
| 시간표 생성 | 하나의 함수에서 모든 과정 처리 | 분반 추가 및 최종 생성 단계 분리 |
| 상태 관리 | 공통 배열을 수정하고 복원 | 새 Builder를 생성하여 조합별 상태 유지 |
| 유효성 확인 | 조합 생성 과정에 검사 코드 혼재 | addSection에서 충돌 검사 |
| 결과 생성 | 탐색 코드에서 통계 계산 | build에서 최종 결과 생성 |

### 6.6 장점 및 한계

- 시간표 생성 과정을 단계적으로 관리할 수 있다.
- 유효하지 않은 조합을 탐색 도중 제외할 수 있다.
- 기존 조합을 변경하지 않아 다른 조합의 탐색에 영향을 주지 않는다.
- 새로운 Builder와 배열을 생성하므로 메모리 사용량이 증가한다.
- 강의와 분반의 수가 늘어나면 가능한 조합 수가 빠르게 증가한다.

### 6.7 검증 결과

| 테스트 상황 | 예상 결과 | 실제 결과 |
|---|---|---|
| 유효한 분반 조합 | 시간표 생성 | 통과 |
| 신청 불가 분반 | 해당 분반 제외 | 통과 |
| 모든 분반이 신청 불가 | 생성 불가 안내 | 통과 |
| 강의 6개, 강의별 분반 3개 | 최대 729개 조합 탐색 | 통과 |
| 유효한 시간표가 10개 초과 | 상위 10개 반환 | 통과 |

## 7. 알고리즘 동작 및 복잡도

### 7.1 탐색 방식

깊이 우선 탐색을 이용하여 강의별 분반을 하나씩 선택한다.

새로운 분반을 추가하는 과정에서 기존 수업 시간과 충돌하면
해당 조합의 추가 탐색을 중단한다.

이를 통해 완성될 수 없는 조합을 미리 제외한다.

### 7.2 최대 조합 수

현재 서비스는 다음과 같은 입력 제한을 사용한다.

- 최대 강의 수 6개
- 강의별 최대 분반 수 3개
- 추천 결과 최대 10개

모든 강의에 3개씩 분반이 있고 시간 충돌이나
신청 불가 분반이 없다면 최대 조합 수는 다음과 같다.

3⁶ = 729개

강의 수를 N, 강의별 최대 분반 수를 K라고 하면
가능한 조합 수는 최대 Kⁿ개이다.

각 조합의 시간 충돌 검사와 통계 계산 비용이 추가되며,
유효한 시간표가 M개인 경우 정렬에는 일반적으로
O(M log M)의 비교 연산이 필요하다.

현재는 제한된 입력 범위에서 모든 유효한 조합을 구한 후
정렬하여 상위 10개를 반환한다.

향후 강의 수와 분반 수 제한을 확대할 경우
탐색 범위와 메모리 사용량을 줄이는 개선이 필요하다.

## 8. 테스트 및 검증

### 8.1 자동 테스트

- 테스트 파일 `web/src/timetableGenerator.test.js`
- 테스트 도구 Node.js 내장 테스트 러너
- 검증 도구 node:assert/strict

프로젝트 최상위 폴더에서 다음 명령어로 실행한다.

```bash
cd web
npm test
```

| 검증 항목 | 결과 |
|---|---|
| 강의 미등록 | 통과 |
| 정상적인 강의 조합 | 통과 |
| 수업 시간 충돌 | 통과 |
| 연속된 수업 시간 허용 | 통과 |
| 신청 불가 분반 제외 | 통과 |
| 모든 분반 신청 불가 | 통과 |
| 복수 수업 시간 충돌 | 통과 |
| 공강 일수 및 대기 시간 계산 | 통과 |
| 공강 우선 추천 | 통과 |
| 대기 시간 최소화 추천 | 통과 |
| 분반 미등록 | 통과 |
| 잘못된 수업 시간 | 통과 |
| 강의 수 제한 | 통과 |
| 분반 수 제한 | 통과 |
| 최대 조합 탐색 및 상위 10개 반환 | 통과 |

[생성 알고리즘 테스트](../web/src/timetableGenerator.test.js) 15개가 모두 통과했다. `npm test`는 [저장 서비스 테스트](../web/src/savedTimetableService.test.js) 9개도 실행한다. 2026년 12월 15일 [main의 CI 실행 #10](https://github.com/dbwn05-a11y/course-plan-b/actions/runs/49485294560)에서 전체 테스트와 빌드가 통과했다.

### 8.2 로컬 화면 테스트

| 테스트 조건 | 예상 결과 | 실제 결과 |
|---|---|---|
| 강의 선택을 모두 해제 | 생성 버튼 비활성화 | 통과 |
| 분반이 없는 강의 선택 | 분반 등록 안내 | 통과 |
| 분반 3개가 있는 강의 선택 | 시간표 3개 생성 | 통과 |
| 추천 시간표 2개 선택 | 비교 영역 표시 | 통과 |
| 비교 대상 2개 선택 후 추가 선택 | 추가 선택 제한 | 통과 |
| 강의 선택 변경 | 기존 추천 결과 초기화 | 통과 |

**UI 개선 후 추가 확인** (2026-12-15, Edge, 실제 로그인 계정)

| 준비 및 동작 | 기대 결과 | 실제 결과 |
| --- | --- | --- |
| 강의 6개 중 5개는 분반이 없는 상태에서 모두 선택한 뒤 생성 | 분반이 필요한 강의 안내 | 분반이 없는 강의를 알려 주고 생성 중단 |
| 신청 가능한 강의 전체 선택 후 다시 생성 | 분반 3개가 있는 강의만 선택해 후보 3개 생성 | 1개 강의 선택, 추천 순위 1~3 표시 |
| 1번과 3번 후보를 차례로 비교 선택 | 두 분반의 수업과 통계 표시 | 화요일 02분반과 월요일 01분반 표시. 모두 3학점, 공강 4일, 대기 0분 |

별도로 인증과 데이터 조회를 모의 처리한 화면에서 가로 375px와 1360px로 레이아웃을 확인했다. 이 예시에서는 6개 강의 중 5개를 선택해 가능한 32개 조합 중 상위 10개를 표시했다. 실제 기기와 배포 환경은 이 확인 범위에 포함되지 않는다.

### 8.3 검증 범위

[README의 두 강의 예시](../README.md#두-강의로-확인하는-예시)를 Node.js에서 `generateTimetables`에 직접 입력했다. 두 정렬 기준 모두 자료구조와 데이터베이스의 01분반끼리 겹치는 조합을 제외해 3개가 남았다. 자료구조 02분반을 신청 불가로 바꾸자 자료구조 01과 데이터베이스 02 조합만 남았다. 이 확인은 자동 테스트 15개와 별도로 수행했다.

자동 테스트에서는 시간표 생성 알고리즘과 추천 기준의
동작을 검증하였다.

로컬 화면에서는 강의 선택, 시간표 생성, 비교 기능,
입력 조건에 따른 안내 메시지를 확인하였다.

**JCloud 배포본 확인** (2026-12-15, Edge, SSH 터널)

`테스트2`의 수업 시간은 월요일 09:00–10:00이다. `테스트 강의`의 01분반은 월요일 첫 수업이 이 시간과 겹치므로 02분반(화)과 03분반(수)만 남아야 한다. 실제로 월·화와 월·수 두 후보가 나왔고, 비교 화면에서 두 후보 모두 6학점, 공강 3일, 대기 0분으로 표시됐다.

## 9. 패턴 간 협력 관계

| 패턴 | 담당 책임 | 다른 패턴과의 협력 |
|---|---|---|
| Composite | 수업 시간 충돌 검사 | Builder가 분반을 추가할 때 사용 |
| Builder | 유효한 시간표 생성 | Composite의 검사 결과를 이용 |
| Strategy | 시간표 추천 순서 결정 | Builder가 완성한 시간표를 정렬 |

세 패턴을 함께 적용하여 시간 충돌 검사, 시간표 구성,
추천 순서 결정의 책임을 분리하였다.

적용 전후 비교는 패턴을 사용하지 않는 대안 설계와
현재 구현 구조를 비교한 것이다.

## 10. AI 활용 내역

ChatGPT의 도움을 받아 디자인 패턴 적용 방법,
시간표 생성 알고리즘, 자동 테스트 코드 및 설계 문서의
초안을 작성하였다.

프로젝트의 강의 및 분반 데이터 구조에 맞추어 적용하고,
자동 테스트와 로컬 화면 테스트를 통해 동작을 확인하였다.
