import { useId, useState } from 'react'

function toTimeText(minutes) {
  const hours = String(Math.floor(minutes / 60)).padStart(2, '0')
  const remainder = String(minutes % 60).padStart(2, '0')
  return `${hours}:${remainder}`
}

function toMinutes(value) {
  if (!/^\d{2}:\d{2}$/.test(value)) return NaN

  const [hours, minutes] = value.split(':').map(Number)

  if (hours > 23 || minutes > 59) return NaN

  return hours * 60 + minutes
}

function newMeeting(rowId = 1) {
  return {
    rowId,
    day: 1,
    start: '09:00',
    end: '10:00',
  }
}

function SectionForm({
  section = null,
  onSave,
  onCancel,
  busy = false,
  disabled = false,
}) {
  const formId = useId()
  const [label, setLabel] = useState(section?.label ?? '')
  const [unavailable, setUnavailable] = useState(
    section?.unavailable ?? false,
  )
  const [message, setMessage] = useState('')
  const [meetings, setMeetings] = useState(() =>
    section
      ? section.meetings.map((meeting, index) => ({
          rowId: index + 1,
          day: meeting.day,
          start: toTimeText(meeting.startMin),
          end: toTimeText(meeting.endMin),
        }))
      : [newMeeting()],
  )

  function addMeeting() {
    // 중간 행을 지워도 남은 행의 번호는 유지한다.
    const lastRow = meetings[meetings.length - 1]
    setMeetings([...meetings, newMeeting(lastRow.rowId + 1)])
  }

  function changeMeeting(rowId, field, value) {
    setMeetings(previous =>
      previous.map(meeting =>
        meeting.rowId === rowId
          ? { ...meeting, [field]: value }
          : meeting,
      ),
    )
  }

  function removeMeeting(rowId) {
    setMeetings(previous =>
      previous.length > 1
        ? previous.filter(meeting => meeting.rowId !== rowId)
        : previous,
    )
  }

  async function handleSubmit(event) {
    event.preventDefault()
    if (busy || disabled) return

    setMessage('')

    if (!label.trim()) {
      setMessage('분반명을 입력해 주세요.')
      return
    }

    const data = {
      label: label.trim(),
      unavailable,
      meetings: meetings.map(meeting => ({
        day: Number(meeting.day),
        startMin: toMinutes(meeting.start),
        endMin: toMinutes(meeting.end),
      })),
    }

    if (
      data.meetings.some(
        meeting =>
          !Number.isFinite(meeting.startMin) ||
          !Number.isFinite(meeting.endMin) ||
          meeting.startMin >= meeting.endMin,
      )
    ) {
      setMessage('수업 시작 시간은 종료 시간보다 빨라야 합니다.')
      return
    }

    const saved = await onSave(data)

    if (saved && !section) {
      setLabel('')
      setUnavailable(false)
      setMeetings([newMeeting()])
    }
  }

  return (
    <form className="course-form section-form" onSubmit={handleSubmit}>
      <h4>{section ? '분반 수정' : '분반 등록'}</h4>

      {message && (
        <p className="error" role="alert">
          {message}
        </p>
      )}

      <fieldset className="course-fields" disabled={busy || disabled}>
        <label htmlFor={`${formId}-label`}>분반명</label>
        <input
          id={`${formId}-label`}
          type="text"
          value={label}
          onChange={event => setLabel(event.target.value)}
          placeholder="예: 01"
          required
        />

        {meetings.map((meeting, index) => (
          <fieldset key={meeting.rowId} className="meeting-fields">
            <legend>수업 시간 {index + 1}</legend>

            <label htmlFor={`${formId}-${meeting.rowId}-day`}>
              요일
            </label>
            <select
              id={`${formId}-${meeting.rowId}-day`}
              value={meeting.day}
              onChange={event =>
                changeMeeting(meeting.rowId, 'day', Number(event.target.value))
              }
            >
              <option value={1}>월요일</option>
              <option value={2}>화요일</option>
              <option value={3}>수요일</option>
              <option value={4}>목요일</option>
              <option value={5}>금요일</option>
            </select>

            <label htmlFor={`${formId}-${meeting.rowId}-start`}>
              시작 시간
            </label>
            <input
              id={`${formId}-${meeting.rowId}-start`}
              type="time"
              step="60"
              value={meeting.start}
              onChange={event =>
                changeMeeting(meeting.rowId, 'start', event.target.value)
              }
              required
            />

            <label htmlFor={`${formId}-${meeting.rowId}-end`}>
              종료 시간
            </label>
            <input
              id={`${formId}-${meeting.rowId}-end`}
              type="time"
              step="60"
              value={meeting.end}
              onChange={event =>
                changeMeeting(meeting.rowId, 'end', event.target.value)
              }
              required
            />

            <button
              type="button"
              onClick={() => removeMeeting(meeting.rowId)}
              disabled={meetings.length === 1}
            >
              수업 시간 {index + 1} 삭제
            </button>
          </fieldset>
        ))}

        <button type="button" onClick={addMeeting}>
          수업 시간 추가
        </button>

        <label className="checkbox-label">
          <input
            type="checkbox"
            checked={unavailable}
            onChange={event => setUnavailable(event.target.checked)}
          />
          신청하지 못한 분반
        </label>

        <div className="course-actions">
          <button type="submit">
            {busy ? '저장 중…' : section ? '분반 수정 저장' : '분반 등록'}
          </button>

          {section && (
            <button type="button" onClick={onCancel}>
              수정 취소
            </button>
          )}
        </div>
      </fieldset>
    </form>
  )
}

export default SectionForm
