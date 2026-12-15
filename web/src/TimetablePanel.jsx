import { useState } from 'react'
import { generateTimetables } from './timetableGenerator'

const DAYS = ['', '월', '화', '수', '목', '금']

function timeText(minutes) {
  const hours = String(Math.floor(minutes / 60)).padStart(2, '0')
  const remainder = String(minutes % 60).padStart(2, '0')

  return `${hours}:${remainder}`
}

export function TimetableCourses({ courses }) {
  return (
    <ul className="timetable-courses">
      {courses.map(course => (
        <li key={course.courseId}>
          <strong>
            {course.name} / {course.section.label}분반
          </strong>

          {course.section.meetings.map(meeting => (
            <p
              key={`${meeting.day}-${meeting.startMin}-${meeting.endMin}`}
            >
              {DAYS[meeting.day]}요일{' '}
              {timeText(meeting.startMin)} ~ {timeText(meeting.endMin)}
            </p>
          ))}
        </li>
      ))}
    </ul>
  )
}

function TimetableCard({ timetable, rank }) {
  return (
    <article className="course-card timetable-card">
      <h3>추천 시간표 {rank}</h3>

      <p>총 학점 {timetable.totalCredits}학점</p>
      <p>주간 공강 {timetable.freeDays}일</p>
      <p>수업 사이 대기 시간 {timetable.gapMinutes}분</p>

      <TimetableCourses courses={timetable.selectedCourses} />
    </article>
  )
}

function TimetablePanel({ courses, disabled = false, renderSave }) {
  const [priority, setPriority] = useState('freeDays')
  const [result, setResult] = useState(null)
  const [compareIds, setCompareIds] = useState([])
  const [selectedIds, setSelectedIds] = useState(() =>
    courses.map(course => course.courseId),
  )

  function resetResults() {
    setResult(null)
    setCompareIds([])
  }

  function toggleCourse(courseId) {
    setSelectedIds(previous =>
      previous.includes(courseId)
        ? previous.filter(id => id !== courseId)
        : [...previous, courseId],
    )

    resetResults()
  }

  function handleGenerate() {
    const selectedCourses = courses.filter(course =>
      selectedIds.includes(course.courseId),
    )

    const generated = generateTimetables(selectedCourses, priority)

    setResult(generated)
    setCompareIds([])
  }

  function toggleCompare(id) {
    setCompareIds(previous => {
      if (previous.includes(id)) {
        return previous.filter(item => item !== id)
      }

      if (previous.length >= 2) return previous

      return [...previous, id]
    })
  }

  const compared = result
    ? result.timetables.filter(item => compareIds.includes(item.id))
    : []

  return (
    <section className="timetable-panel">
      <h2>대안 시간표 생성</h2>

      <p className="hint">
        원하는 강의를 선택하면 신청 불가 분반과 시간이 겹치는 조합을
        제외하고 시간표를 추천합니다.
      </p>

      <fieldset className="course-fields" disabled={disabled}>
        <legend>시간표에 포함할 강의</legend>

        {courses.length === 0 && (
          <p>강의를 먼저 등록해 주세요.</p>
        )}

        {courses.map(course => (
          <label key={course.courseId} className="selection-label">
            <input
              type="checkbox"
              checked={selectedIds.includes(course.courseId)}
              onChange={() => toggleCourse(course.courseId)}
            />

            {course.name} ({course.credits}학점)
          </label>
        ))}

        <label htmlFor="priority">추천 기준</label>

        <select
          id="priority"
          value={priority}
          onChange={event => {
            setPriority(event.target.value)
            resetResults()
          }}
        >
          <option value="freeDays">공강 많은 순</option>
          <option value="minimumGap">대기 시간 짧은 순</option>
        </select>

        <button
          type="button"
          onClick={handleGenerate}
          disabled={selectedIds.length === 0}
        >
          시간표 생성하기
        </button>
      </fieldset>

      {result && result.reason && (
        <p className="error" role="alert">
          {result.reason}
        </p>
      )}

      {result && result.total > 0 && (
        <div className="timetable-results">
          <h3>추천 결과</h3>

          <p role="status">
            가능한 시간표 {result.total}개 중 상위{' '}
            {result.timetables.length}개를 표시합니다.
          </p>

          <p className="hint">
            비교할 시간표를 두 개 선택해 주세요.
          </p>

          <div className="course-list">
            {result.timetables.map((timetable, index) => (
              <div key={timetable.id}>
                <label className="selection-label">
                  <input
                    type="checkbox"
                    checked={compareIds.includes(timetable.id)}
                    onChange={() => toggleCompare(timetable.id)}
                    disabled={
                      compareIds.length >= 2 &&
                      !compareIds.includes(timetable.id)
                    }
                  />

                  추천 시간표 {index + 1} 비교 선택
                </label>

                <TimetableCard
                  timetable={timetable}
                  rank={index + 1}
                />
                {renderSave?.(timetable, index + 1)}
              </div>
            ))}
          </div>

          {compared.length === 2 && (
            <section className="comparison-panel">
              <h3>시간표 비교</h3>

              <div className="comparison-grid">
                {compared.map(timetable => (
                  <TimetableCard
                    key={timetable.id}
                    timetable={timetable}
                    rank={result.timetables.indexOf(timetable) + 1}
                  />
                ))}
              </div>
            </section>
          )}
        </div>
      )}
    </section>
  )
}

export default TimetablePanel