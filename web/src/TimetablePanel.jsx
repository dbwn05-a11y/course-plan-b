import { useRef, useState } from 'react'
import { generateTimetables } from './timetableGenerator'
import PlannerArt from './PlannerArt'

const DAYS = ['', '월', '화', '수', '목', '금']

function timeText(minutes) {
  const hours = String(Math.floor(minutes / 60)).padStart(2, '0')
  const remainder = String(minutes % 60).padStart(2, '0')

  return `${hours}:${remainder}`
}

export function TimetableCourses({ courses }) {
  return (
    <ul className="timetable-courses">
      {courses.map((course, index) => (
        <li key={course.courseId} className={'tone-' + index}>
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

function WeekGrid({ courses }) {
  const meetings = courses.flatMap((course, index) =>
    course.section.meetings.map(slot => ({
      ...slot, index, name: course.name, label: course.section.label,
    })),
  )
  const start = Math.floor(Math.min(540, ...meetings.map(slot => slot.startMin)) / 60)
  const end = Math.ceil(Math.max(1020, ...meetings.map(slot => slot.endMin)) / 60)
  const hours = Array.from({ length: end - start }, (_, index) => start + index)

  return (
    <div className="week" aria-hidden="true">
      <div className="hours">
        <span />
        {hours.map(hour => <span key={hour}>{hour}</span>)}
      </div>
      {DAYS.slice(1).map((day, index) => (
        <div key={day}>
          <div className="weekday">{day}</div>
          <div className="slots" style={{ height: hours.length * 43 }}>
            {meetings.filter(slot => slot.day === index + 1).map(slot => (
              <div
                key={slot.startMin}
                className={'slot tone-' + slot.index}
                title={slot.name + ' ' + slot.label + '분반 ' + timeText(slot.startMin) + '–' + timeText(slot.endMin)}
                style={{
                  top: (slot.startMin / 60 - start) * 43,
                  height: (slot.endMin - slot.startMin) * 43 / 60,
                }}
              >
                <strong>{slot.name}</strong>
                <span>{slot.label}분반</span>
              </div>
            ))}
          </div>
        </div>
      ))}
    </div>
  )
}

function Stats({ timetable }) {
  return (
    <div className="stats">
      <span>총 학점 <b>{timetable.totalCredits}학점</b></span>
      <span>주간 공강 <b>{timetable.freeDays}일</b></span>
      <span>대기 시간 <b>{timetable.gapMinutes}분</b></span>
    </div>
  )
}

function Results({ result, renderSave }) {
  const [rank, setRank] = useState(0)
  const [compare, setCompare] = useState([])
  const items = result.timetables
  const active = items[rank]
  const selected = compare.includes(rank)

  function toggleCompare() {
    setCompare(previous => {
      if (previous.includes(rank)) return previous.filter(i => i !== rank)
      return previous.length < 2 ? [...previous, rank] : previous
    })
  }

  return (
    <>
      <div className="result-top">
        <h3>추천 시간표 {rank + 1}</h3>
        <p className="hint" role="status">가능한 {result.total}개 중 상위 {items.length}개</p>
      </div>
      <div className="ranks" role="group" aria-label="추천 순위 선택">
        {items.map((item, i) => (
          <button type="button" key={item.id} aria-pressed={i === rank}
            aria-label={'추천 시간표 ' + (i + 1)} onClick={() => setRank(i)}>
            {i + 1}
          </button>
        ))}
      </div>
      {items.length > 1 && (
        <div className="compare-choice">
          <label className="checkbox-label">
            <input type="checkbox" checked={selected} onChange={toggleCompare}
              disabled={!selected && compare.length >= 2} />
            {rank + 1}번 비교 선택 ({compare.length}/2)
          </label>
          {compare.map(i => (
            <button key={i} className="light" type="button"
              aria-label={(i + 1) + '번 비교 해제'}
              onClick={() => setCompare(previous => previous.filter(n => n !== i))}>
              {i + 1}번 ×
            </button>
          ))}
          {compare.length < 2 && <p className="hint">추천 순위를 바꿔 두 시간표를 선택하세요.</p>}
        </div>
      )}
      {compare.length === 2 && (
        <section className="comparison-panel">
          <h3>시간표 비교</h3>
          <div className="comparison-grid">
            {compare.map(i => (
              <article key={i}>
                <h4>추천 시간표 {i + 1}</h4>
                <Stats timetable={items[i]} />
                <TimetableCourses courses={items[i].selectedCourses} />
              </article>
            ))}
          </div>
        </section>
      )}
      {compare.length === 2 && <h4>추천 시간표 {rank + 1} 상세</h4>}
      <Stats timetable={active} />
      <WeekGrid courses={active.selectedCourses} />
      <TimetableCourses courses={active.selectedCourses} />
      {items.map((item, i) => (
        <div hidden={i !== rank} key={item.id}>
          {renderSave?.(item, i + 1)}
        </div>
      ))}
    </>
  )
}

function TimetablePanel({ courses, disabled = false, renderSave }) {
  const [priority, setPriority] = useState('freeDays')
  const [result, setResult] = useState(null)
  const [selectedIds, setSelectedIds] = useState(() => courses.map(course => course.courseId))
  const output = useRef(null)
  const selected = courses.filter(course => selectedIds.includes(course.courseId))
  const available = courses.filter(course => course.sections?.some(s => !s.unavailable))
  const missing = selected.filter(course => !available.includes(course))

  function select(ids) {
    setSelectedIds(ids)
    setResult(null)
  }

  function handleGenerate() {
    setResult(generateTimetables(selected, priority))
    requestAnimationFrame(() => {
      if (output.current && window.matchMedia('(max-width: 820px)').matches) {
        output.current.focus({ preventScroll: true })
        output.current.scrollIntoView({ block: 'start' })
      }
    })
  }

  return (
    <section className="timetable-panel">
      <div className="page-title">
        <div>
          <h2>시간표 만들기</h2>
          <p>신청할 수 있는 분반만 골라 수업 시간이 겹치지 않는 조합을 찾아드려요.</p>
        </div>
        <a href="#courses" className="link">＋ 강의·분반 관리</a>
      </div>
      <div className="workspace">
        <aside className="panel options">
          <fieldset className="course-fields" disabled={disabled}>
            <legend>강의 선택 <small>{selected.length}/{courses.length}</small></legend>
            {courses.length === 0 && <a href="#courses" className="link">첫 강의 등록하기 →</a>}
            {courses.map(course => {
              const checked = selectedIds.includes(course.courseId)
              return (
                <label key={course.courseId} className="selection-label">
                  <input type="checkbox" checked={checked} onChange={() => select(checked
                    ? selectedIds.filter(id => id !== course.courseId)
                    : [...selectedIds, course.courseId])} />
                  <span>{course.name}</span>
                  {available.includes(course)
                    ? <small>{course.credits}학점</small>
                    : <small className="missing">{course.sections?.length ? '신청 불가' : '분반 없음'}</small>}
                </label>
              )
            })}
            {missing.length > 0 && (
              <div className="assist">
                <p>선택한 강의 중 {missing.length}개에 신청 가능한 분반이 없어요.</p>
                {available.length > 0 && (
                  <button type="button" className="text-button"
                    onClick={() => select(available.map(course => course.courseId))}>
                    신청 가능한 강의 전체 선택
                  </button>
                )}
                <a href="#courses">분반 관리</a>
              </div>
            )}
            <label htmlFor="priority">추천 기준</label>
            <select id="priority" value={priority} onChange={event => {
              setPriority(event.target.value)
              setResult(null)
            }}>
              <option value="freeDays">공강 많은 순</option>
              <option value="minimumGap">대기 시간 짧은 순</option>
            </select>
            <button type="button" className="generate" onClick={handleGenerate}
              disabled={selected.length === 0}>
              시간표 생성하기 <span aria-hidden="true">→</span>
            </button>
          </fieldset>
        </aside>
        <section ref={output} tabIndex={-1} aria-label="시간표 추천 결과"
          className={'panel output' + (result?.total ? '' : ' paper empty')}>
          {result?.total ? (
            <Results result={result} renderSave={renderSave} />
          ) : (
            <>
              <PlannerArt />
              {result?.reason ? (
                <>
                  <h3>시간표를 만들 수 없어요</h3>
                  <p role="alert" className="error">{result.reason}</p>
                  <a className="link" href="#courses">강의와 분반 확인하기 →</a>
                </>
              ) : (
                <>
                  <h3>{courses.length ? '어떤 시간표가 나올까요?' : '첫 강의부터 등록해 볼까요?'}</h3>
                  <p>{courses.length ? '강의와 추천 기준을 선택하고 시간표를 생성하세요.' : '강의와 분반을 등록하면 여기서 시간표를 비교할 수 있어요.'}</p>
                </>
              )}
            </>
          )}
        </section>
      </div>
    </section>
  )
}

export default TimetablePanel
