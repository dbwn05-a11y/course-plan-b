import { useState } from 'react'

function CourseForm({
  course = null,
  onSave,
  onCancel,
  busy = false,
  disabled = false,
}) {
  const [name, setName] = useState(course?.name ?? '')
  const [credits, setCredits] = useState(String(course?.credits ?? 3))

  async function handleSubmit(event) {
    event.preventDefault()

    if (busy || disabled) return

    const saved = await onSave({
      name: name.trim(),
      credits: Number(credits),
    })

    if (saved) {
      setName('')
      setCredits('3')
    }
  }

  return (
    <form className="course-form" onSubmit={handleSubmit}>
      <h3>{course ? '강의 수정' : '강의 등록'}</h3>

      <fieldset className="course-fields" disabled={busy || disabled}>
        <label htmlFor="course-name">강의명</label>
        <input
          id="course-name"
          type="text"
          value={name}
          onChange={event => setName(event.target.value)}
          placeholder="예: 초급프로젝트"
          required
        />

        <label htmlFor="course-credits">학점</label>
        <input
          id="course-credits"
          type="number"
          min="0"
          step="any"
          value={credits}
          onChange={event => setCredits(event.target.value)}
          required
        />

        <div className="course-actions">
          <button type="submit">
            {busy ? '저장 중…' : course ? '수정 저장' : '강의 등록'}
          </button>

          {course && (
            <button type="button" onClick={onCancel}>
              수정 취소
            </button>
          )}
        </div>
      </fieldset>
    </form>
  )
}

export default CourseForm