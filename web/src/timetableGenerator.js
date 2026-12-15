const MAX_COURSES = 6
const MAX_SECTIONS = 3
const MAX_RESULTS = 10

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

class TimeGroup {
  constructor(children = []) {
    this.children = children
  }

  overlaps(meeting) {
    return this.children.some(child => child.overlaps(meeting))
  }
}

function calculateStatistics(selectedCourses) {
  const dailyMeetings = Array.from({ length: 5 }, () => [])

  let totalCredits = 0
  let gapMinutes = 0

  for (const course of selectedCourses) {
    totalCredits += course.credits

    for (const meeting of course.section.meetings) {
      dailyMeetings[meeting.day - 1].push(meeting)
    }
  }

  const freeDays = dailyMeetings.filter(
    meetings => meetings.length === 0,
  ).length

  for (const meetings of dailyMeetings) {
    meetings.sort((a, b) => a.startMin - b.startMin)

    for (let i = 1; i < meetings.length; i += 1) {
      gapMinutes += meetings[i].startMin - meetings[i - 1].endMin
    }
  }

  return {
    freeDays,
    gapMinutes,
    totalCredits,
  }
}

class TimetableBuilder {
  constructor(selectedCourses = [], groups = []) {
    this.selectedCourses = selectedCourses
    this.groups = groups
    this.schedule = new TimeGroup(groups)
  }

  addSection(course, section) {
    const conflict = section.meetings.some(meeting =>
      this.schedule.overlaps(meeting),
    )

    if (conflict) return null

    const sectionGroup = new TimeGroup(
      section.meetings.map(meeting => new TimeSlot(meeting)),
    )

    const selectedCourse = {
      courseId: course.courseId,
      name: course.name,
      credits: course.credits,
      section: {
        sectionId: section.sectionId,
        label: section.label,
        meetings: section.meetings.map(meeting => ({
          day: meeting.day,
          startMin: meeting.startMin,
          endMin: meeting.endMin,
        })),
      },
    }

    return new TimetableBuilder(
      [...this.selectedCourses, selectedCourse],
      [...this.groups, sectionGroup],
    )
  }

  build() {
    const statistics = calculateStatistics(this.selectedCourses)

    return {
      id: JSON.stringify(
        this.selectedCourses.map(course => [
          course.courseId,
          course.section.sectionId,
        ]),
      ),
      selectedCourses: this.selectedCourses,
      ...statistics,
    }
  }
}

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

function isValidMeeting(meeting) {
  return (
    meeting != null &&
    Number.isInteger(meeting.day) &&
    meeting.day >= 1 &&
    meeting.day <= 5 &&
    Number.isInteger(meeting.startMin) &&
    Number.isInteger(meeting.endMin) &&
    meeting.startMin >= 0 &&
    meeting.endMin <= 1440 &&
    meeting.startMin < meeting.endMin
  )
}

function isValidSection(section) {
  if (
    !section ||
    typeof section.sectionId !== 'string' ||
    !section.sectionId.trim() ||
    typeof section.label !== 'string' ||
    !section.label.trim() ||
    typeof section.unavailable !== 'boolean' ||
    !Array.isArray(section.meetings) ||
    section.meetings.length === 0 ||
    !section.meetings.every(isValidMeeting)
  ) {
    return false
  }

  const slots = []

  for (const meeting of section.meetings) {
    if (slots.some(slot => slot.overlaps(meeting))) {
      return false
    }

    slots.push(new TimeSlot(meeting))
  }

  return true
}

function emptyResult(reason) {
  return {
    timetables: [],
    total: 0,
    reason,
  }
}

export function generateTimetables(courses, priority = 'freeDays') {
  if (!Array.isArray(courses) || courses.length === 0) {
    return emptyResult('강의를 먼저 등록해 주세요.')
  }

  if (courses.length > MAX_COURSES) {
    return emptyResult('강의는 최대 6개까지 선택할 수 있습니다.')
  }

  if (!Object.hasOwn(strategies, priority)) {
    return emptyResult('추천 기준을 다시 선택해 주세요.')
  }

  const candidates = []
  const courseIds = new Set()

  for (const course of courses) {
    if (
      !course ||
      typeof course.courseId !== 'string' ||
      !course.courseId.trim() ||
      typeof course.name !== 'string' ||
      !course.name.trim() ||
      !Number.isFinite(course.credits) ||
      course.credits < 0
    ) {
      return emptyResult('강의 정보를 확인해 주세요.')
    }

    if (courseIds.has(course.courseId)) {
      return emptyResult('동일한 강의가 중복되었습니다.')
    }

    courseIds.add(course.courseId)

    if (
      !Array.isArray(course.sections) ||
      course.sections.length === 0
    ) {
      return emptyResult(
        `${course.name} 강의에 분반을 등록해 주세요.`,
      )
    }

    if (course.sections.length > MAX_SECTIONS) {
      return emptyResult(
        `${course.name} 강의의 분반은 최대 3개까지 가능합니다.`,
      )
    }

    if (!course.sections.every(isValidSection)) {
      return emptyResult(
        `${course.name} 강의의 분반 및 수업 시간을 확인해 주세요.`,
      )
    }

    const sectionIds = new Set(
      course.sections.map(section => section.sectionId),
    )

    const labels = new Set(
      course.sections.map(section => section.label.trim()),
    )

    if (
      sectionIds.size !== course.sections.length ||
      labels.size !== course.sections.length
    ) {
      return emptyResult(
        `${course.name} 강의에 중복된 분반이 있습니다.`,
      )
    }

    const availableSections = course.sections.filter(
      section => !section.unavailable,
    )

    if (availableSections.length === 0) {
      return emptyResult(
        `${course.name} 강의에 신청 가능한 분반이 없습니다.`,
      )
    }

    candidates.push({
      course,
      sections: availableSections,
    })
  }

  const results = []

  function search(index, builder) {
    if (index === candidates.length) {
      results.push(builder.build())
      return
    }

    const { course, sections } = candidates[index]

    for (const section of sections) {
      const nextBuilder = builder.addSection(course, section)

      if (nextBuilder) {
        search(index + 1, nextBuilder)
      }
    }
  }

  search(0, new TimetableBuilder())

  if (results.length === 0) {
    return emptyResult(
      '수업 시간이 겹쳐 생성 가능한 시간표가 없습니다. 분반을 변경해 주세요.',
    )
  }

  const strategy = strategies[priority]

  results.sort((a, b) => strategy.compare(a, b))

  return {
    timetables: results.slice(0, MAX_RESULTS),
    total: results.length,
    reason: '',
  }
}