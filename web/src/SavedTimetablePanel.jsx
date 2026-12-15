import { useEffect, useState, useSyncExternalStore } from 'react'
import { FirestoreTimetableAdapter } from './savedTimetableRepository'
import { SavedTimetableService } from './savedTimetableService'
import TimetablePanel, { TimetableCourses } from './TimetablePanel'

function usePlans(service) {
  return useSyncExternalStore(service.subscribe, service.getSnapshot)
}

function SaveTimetableForm({ service, timetable, rank, disabled }) {
  const { busy, ready } = usePlans(service)
  const [name, setName] = useState('')
  const [notice, setNotice] = useState(null)

  async function submit(event) {
    event.preventDefault()
    if (disabled || !ready || service.getSnapshot().busy) return

    setNotice(null)
    const ok = await service.save(name, timetable)
    const result = service.getSnapshot()
    setNotice({ ok, text: ok ? result.message : result.error })
    if (ok) setName('')
  }

  if (!ready) {
    return <a href="#saved-plans">저장 목록 불러오기 상태 확인</a>
  }

  return (
    <form className="course-fields save-form" onSubmit={submit}>
      <input
        aria-label={`추천 시간표 ${rank} 저장 이름`}
        placeholder="시간표 이름을 입력하세요"
        value={name}
        maxLength={50}
        disabled={disabled || busy}
        onChange={event => {
          setName(event.target.value)
          setNotice(null)
        }}
        required
      />
      <button type="submit" disabled={disabled || busy}>
        이 시간표 저장
      </button>
      {notice && (
        <p role={notice.ok ? 'status' : 'alert'} className={notice.ok ? 'hint' : 'error'}>
          {notice.text} {notice.ok && <a href="#saved-plans">저장 목록 보기</a>}
        </p>
      )}
    </form>
  )
}

function SavedPlan({ plan, service, disabled }) {
  const [editing, setEditing] = useState(false)
  const [name, setName] = useState(plan.name)
  const [error, setError] = useState('')
  const credits = plan.selectedCourses.reduce((sum, course) => sum + course.credits, 0)

  async function rename(event) {
    event.preventDefault()
    if (disabled || service.getSnapshot().busy) return
    setError('')
    const ok = await service.rename(plan.planId, name)
    if (ok) setEditing(false)
    else setError(service.getSnapshot().error)
  }

  async function remove() {
    if (disabled || service.getSnapshot().busy) return
    if (!window.confirm(`"${plan.name}" 시간표를 삭제할까요? 가장 최근 삭제만 취소할 수 있습니다.`)) return
    const ok = await service.remove(plan.planId)
    if (!ok) setError(service.getSnapshot().error)
  }

  return (
    <li className="course-card">
      <h3>{plan.name}</h3>
      <p className="hint">{new Date(plan.createdAt).toLocaleString('ko-KR')} 저장</p>
      <details>
        <summary>시간표 상세 보기 · {plan.selectedCourses.length}과목 · {credits}학점</summary>
        <TimetableCourses courses={plan.selectedCourses} />
      </details>
      {editing ? (
        <form className="course-fields" onSubmit={rename}>
          <input
            aria-label={`${plan.name} 새 이름`}
            value={name}
            onChange={event => {
              setName(event.target.value)
              setError('')
            }}
            maxLength={50}
            disabled={disabled}
            required
          />
          <div className="course-actions">
            <button type="submit" disabled={disabled}>수정 저장</button>
            <button type="button" disabled={disabled} onClick={() => {
              setEditing(false)
              setError('')
            }}>취소</button>
          </div>
        </form>
      ) : (
        <div className="course-actions">
          <button type="button" disabled={disabled} onClick={() => {
            setName(plan.name)
            setError('')
            setEditing(true)
          }}>이름 수정</button>
          <button type="button" disabled={disabled} onClick={remove}>시간표 삭제</button>
        </div>
      )}
      {error && <p role="alert" className="error">{error}</p>}
    </li>
  )
}

function SavedList({ service, disabled }) {
  const { plans, busy, ready, canUndo, error, message } = usePlans(service)
  const [undoError, setUndoError] = useState('')

  async function undo() {
    if (disabled || service.getSnapshot().busy) return
    setUndoError('')
    const ok = await service.undoDelete()
    if (!ok) setUndoError(service.getSnapshot().error)
  }

  return (
    <section className="timetable-panel" aria-label="저장한 시간표" aria-busy={busy}>
      <div className="page-title">
        <div>
          <h2>저장한 시간표 {ready && <small>{plans.length}개</small>}</h2>
          <p>저장 당시의 강의와 분반을 보여 줍니다.</p>
        </div>
        <a href="#planner" className="link">시간표 만들기 →</a>
      </div>
      {busy && <p role="status">{ready ? '처리 중…' : '시간표를 불러오는 중…'}</p>}
      {message && <p role="status">{message}</p>}
      {!ready && error && (
        <div>
          <p role="alert" className="error">{error}</p>
          <button type="button" disabled={busy || disabled} onClick={() => service.load()}>
            목록 다시 불러오기
          </button>
        </div>
      )}
      {canUndo && (
        <div>
          <button type="button" disabled={busy || disabled} onClick={undo}>
            최근 삭제 취소
          </button>
          {undoError && error === undoError && <p className="error" role="alert">{undoError}</p>}
          <p className="hint">새로고침하거나 로그아웃하면 삭제 취소 기록이 사라집니다.</p>
        </div>
      )}
      {ready && plans.length === 0 && <p>아직 저장한 시간표가 없습니다.</p>}
      <ul className="course-list">
        {plans.map(plan => (
          <SavedPlan key={plan.planId} plan={plan} service={service} disabled={busy || disabled} />
        ))}
      </ul>
    </section>
  )
}

function SavedTimetablePanel({ userId, courses, disabled, page }) {
  const [service] = useState(
    () => new SavedTimetableService(new FirestoreTimetableAdapter(userId)),
  )

  useEffect(() => {
    service.load()
  }, [service])

  return (
    <>
      <div hidden={page !== 'planner'}>
        <TimetablePanel
          key={JSON.stringify(courses)}
          courses={courses}
          disabled={disabled}
          renderSave={(timetable, rank) => (
            <SaveTimetableForm service={service} timetable={timetable} rank={rank} disabled={disabled} />
          )}
        />
      </div>
      <div hidden={page !== 'saved-plans'}>
        <SavedList service={service} disabled={disabled} />
      </div>
    </>
  )
}

export default SavedTimetablePanel
