import { test } from 'node:test'
import assert from 'node:assert/strict'
import { generateTimetables } from './timetableGenerator.js'

function meeting(day, startMin, endMin) {
  return { day, startMin, endMin }
}

function section(id, meetings, unavailable = false) {
  return {
    sectionId: id,
    label: id,
    unavailable,
    meetings,
  }
}

function course(id, sections) {
  return {
    courseId: id,
    name: `강의${id}`,
    credits: 3,
    sections,
  }
}

test('강의가 없으면 시간표를 생성하지 않는다', () => {
  const result = generateTimetables([])

  assert.equal(result.total, 0)
  assert.equal(result.reason, '강의를 먼저 등록해 주세요.')
})

test('시간이 겹치지 않는 강의를 조합한다', () => {
  const courses = [
    course('A', [
      section('01', [meeting(1, 540, 600)]),
    ]),
    course('B', [
      section('01', [meeting(2, 540, 600)]),
    ]),
  ]

  const result = generateTimetables(courses)

  assert.equal(result.total, 1)
  assert.equal(result.timetables[0].totalCredits, 6)
  assert.equal(result.timetables[0].selectedCourses.length, 2)
})

test('수업 시간이 겹치는 조합을 제외한다', () => {
  const courses = [
    course('A', [
      section('01', [meeting(1, 540, 600)]),
    ]),
    course('B', [
      section('01', [meeting(1, 570, 630)]),
    ]),
  ]

  const result = generateTimetables(courses)

  assert.equal(result.total, 0)
  assert.match(result.reason, /수업 시간이 겹쳐/)
})

test('종료 시간과 다음 시작 시간이 같으면 허용한다', () => {
  const courses = [
    course('A', [
      section('01', [meeting(1, 540, 600)]),
    ]),
    course('B', [
      section('01', [meeting(1, 600, 660)]),
    ]),
  ]

  const result = generateTimetables(courses)

  assert.equal(result.total, 1)
  assert.equal(result.timetables[0].gapMinutes, 0)
})

test('신청하지 못한 분반을 제외한다', () => {
  const courses = [
    course('A', [
      section('01', [meeting(1, 540, 600)], true),
      section('02', [meeting(2, 540, 600)]),
    ]),
  ]

  const result = generateTimetables(courses)

  assert.equal(result.total, 1)
  assert.equal(
    result.timetables[0].selectedCourses[0].section.label,
    '02',
  )
})

test('모든 분반이 신청 불가이면 생성하지 않는다', () => {
  const courses = [
    course('A', [
      section('01', [meeting(1, 540, 600)], true),
    ]),
  ]

  const result = generateTimetables(courses)

  assert.equal(result.total, 0)
  assert.match(result.reason, /신청 가능한 분반이 없습니다/)
})

test('복수 수업 시간 중 하나라도 겹치면 제외한다', () => {
  const courses = [
    course('A', [
      section('01', [
        meeting(1, 540, 600),
        meeting(3, 540, 600),
      ]),
    ]),
    course('B', [
      section('01', [meeting(3, 570, 630)]),
    ]),
  ]

  const result = generateTimetables(courses)

  assert.equal(result.total, 0)
})

test('공강 일수와 대기 시간을 정확히 계산한다', () => {
  const courses = [
    course('A', [
      section('01', [meeting(1, 540, 600)]),
    ]),
    course('B', [
      section('01', [meeting(1, 660, 720)]),
    ]),
    course('C', [
      section('01', [meeting(3, 540, 600)]),
    ]),
  ]

  const result = generateTimetables(courses)

  assert.equal(result.timetables[0].freeDays, 3)
  assert.equal(result.timetables[0].gapMinutes, 60)
  assert.equal(result.timetables[0].totalCredits, 9)
})

test('공강 우선 전략은 공강이 많은 시간표를 추천한다', () => {
  const courses = [
    course('A', [
      section('01', [meeting(1, 540, 600)]),
    ]),
    course('B', [
      section('01', [meeting(1, 720, 780)]),
      section('02', [meeting(2, 540, 600)]),
    ]),
  ]

  const result = generateTimetables(courses, 'freeDays')

  assert.equal(result.total, 2)
  assert.equal(result.timetables[0].freeDays, 4)
  assert.equal(result.timetables[0].gapMinutes, 120)
})

test('대기 시간 최소화 전략은 대기 시간이 짧은 시간표를 추천한다', () => {
  const courses = [
    course('A', [
      section('01', [meeting(1, 540, 600)]),
    ]),
    course('B', [
      section('01', [meeting(1, 720, 780)]),
      section('02', [meeting(2, 540, 600)]),
    ]),
  ]

  const result = generateTimetables(courses, 'minimumGap')

  assert.equal(result.total, 2)
  assert.equal(result.timetables[0].gapMinutes, 0)
  assert.equal(result.timetables[0].freeDays, 3)
})

test('분반이 없는 강의가 있으면 안내한다', () => {
  const result = generateTimetables([
    course('A', []),
  ])

  assert.equal(result.total, 0)
  assert.match(result.reason, /분반을 등록/)
})

test('잘못된 수업 시간을 차단한다', () => {
  const courses = [
    course('A', [
      section('01', [meeting(1, 660, 540)]),
    ]),
  ]

  const result = generateTimetables(courses)

  assert.equal(result.total, 0)
  assert.match(result.reason, /수업 시간을 확인/)
})

test('강의가 6개를 초과하면 생성하지 않는다', () => {
  const courses = Array.from({ length: 7 }, (_, index) =>
    course(String(index), [
      section('01', [meeting(1, 540, 600)]),
    ]),
  )

  const result = generateTimetables(courses)

  assert.equal(result.total, 0)
  assert.match(result.reason, /최대 6개/)
})

test('강의별 분반이 3개를 초과하면 생성하지 않는다', () => {
  const courses = [
    course('A', [
      section('01', [meeting(1, 540, 600)]),
      section('02', [meeting(2, 540, 600)]),
      section('03', [meeting(3, 540, 600)]),
      section('04', [meeting(4, 540, 600)]),
    ]),
  ]

  const result = generateTimetables(courses)

  assert.equal(result.total, 0)
  assert.match(result.reason, /최대 3개/)
})

test('729가지 조합을 탐색하고 상위 10개만 반환한다', () => {
  const courses = Array.from({ length: 6 }, (_, index) => {
    const start = 540 + index * 60
    const day = index % 2 + 1

    return course(String(index), [
      section('01', [meeting(day, start, start + 30)]),
      section('02', [meeting(day, start + 15, start + 45)]),
      section('03', [meeting(3, start, start + 60)]),
    ])
  })

  const result = generateTimetables(courses, 'freeDays')

  assert.equal(result.total, 729)
  assert.equal(result.timetables.length, 10)
  assert.equal(result.timetables[0].freeDays, 4)
  assert.equal(result.timetables[0].gapMinutes, 0)

  assert.ok(
    result.timetables[0].selectedCourses.every(
      item => item.section.label === '03',
    ),
  )

  assert.equal(
    new Set(result.timetables.map(item => item.id)).size,
    10,
  )
})