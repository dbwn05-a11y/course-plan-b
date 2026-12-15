import { useRef, useState } from 'react'
import { createSectionId } from './createSectionId'
import SectionForm from './SectionForm'
import { updateCourseSections } from './courseRepository'

const DAYS = ['', '월', '화', '수', '목', '금']

function timeText(minutes) {
  const hours = String(Math.floor(minutes / 60)).padStart(2, '0')
  const remainder = String(minutes % 60).padStart(2, '0')
  return `${hours}:${remainder}`
}

function SectionManager({
  userId,
  course,
  disabled = false,
  onChange,
  onBusyChange,
}) {
  const [editingSection, setEditingSection] = useState(null)
  const [operation, setOperation] = useState('')
  const [message, setMessage] = useState('')
  const [notice, setNotice] = useState('')
  const pending = useRef(false)

  const sections = course.sections ?? []
  const busy = operation !== ''
  const locked = disabled || busy

  async function saveSections(nextSections, action, successMessage) {
    if (pending.current || disabled) return false

    pending.current = true
    setOperation(action)
    setMessage('')
    setNotice('')
    onBusyChange(true)

    try {
      await updateCourseSections(userId, course.courseId, nextSections)
      onChange(course.courseId, nextSections)
      setNotice(successMessage)
      return true
    } catch (error) {
      const messages = {
        'permission-denied': '분반을 저장할 권한이 없습니다.',
        unauthenticated: '다시 로그인해 주세요.',
        unavailable: '인터넷 연결을 확인하고 다시 시도해 주세요.',
        'not-found': '강의를 찾을 수 없습니다. 새로고침해 주세요.',
      }

      setMessage(
        error.code
          ? messages[error.code] ?? '저장하지 못했습니다. 다시 시도해 주세요.'
          : error.message ?? '저장하지 못했습니다. 다시 시도해 주세요.',
      )
      return false
    } finally {
      pending.current = false
      setOperation('')
      onBusyChange(false)
    }
  }

  async function handleSave(data) {
    if (!editingSection && sections.length >= 3) {
      setMessage('분반은 강의별로 최대 3개까지 등록할 수 있습니다.')
      return false
    }

    const nextSections = editingSection
      ? sections.map(section =>
          section.sectionId === editingSection.sectionId
            ? { ...section, ...data }
            : section,
        )
      : [
          ...sections,
          { ...data, sectionId: createSectionId(sections) },
        ]

    const saved = await saveSections(
      nextSections,
      'save',
      editingSection ? '분반을 수정했습니다.' : '분반을 등록했습니다.',
    )

    if (saved) setEditingSection(null)
    return saved
  }

  async function handleDelete(section) {
    if (locked || pending.current) return

    if (!window.confirm(`"${section.label}" 분반을 삭제할까요?`)) {
      return
    }

    const saved = await saveSections(
      sections.filter(item => item.sectionId !== section.sectionId),
      'delete',
      '분반을 삭제했습니다.',
    )

    if (saved && editingSection?.sectionId === section.sectionId) {
      setEditingSection(null)
    }
  }

  async function handleToggle(section) {
    const nextSections = sections.map(item =>
      item.sectionId === section.sectionId
        ? { ...item, unavailable: !item.unavailable }
        : item,
    )

    const saved = await saveSections(
      nextSections,
      'toggle',
      section.unavailable
        ? '신청 불가 표시를 해제했습니다.'
        : '신청하지 못한 분반으로 표시했습니다.',
    )

    if (saved && editingSection?.sectionId === section.sectionId) {
      setEditingSection(null)
    }
  }

  function startEdit(section) {
    setEditingSection(section)
    setMessage('')
    setNotice('')
  }

  function cancelEdit() {
    setEditingSection(null)
    setMessage('')
  }

  return (
    <section className="section-manager" aria-busy={busy}>
      <h4>분반 관리 ({sections.length}/3)</h4>

      {message && (
        <p className="error" role="alert">
          {message}
        </p>
      )}

      {notice && <p role="status">{notice}</p>}

      {busy && <p role="status">분반 정보를 저장하고 있어요…</p>}

      <SectionForm
        key={editingSection?.sectionId ?? 'new'}
        section={editingSection}
        onSave={handleSave}
        onCancel={cancelEdit}
        busy={busy}
        disabled={
          disabled || (!editingSection && sections.length >= 3)
        }
      />

      {sections.length >= 3 && (
        <p className="hint">
          분반은 강의별로 최대 3개까지 등록할 수 있습니다.
        </p>
      )}

      {sections.length === 0 ? (
        <p>등록한 분반이 없습니다.</p>
      ) : (
        <ul className="course-list">
          {sections.map(section => (
            <li key={section.sectionId} className="course-card" data-unavailable={section.unavailable}>
              <h4>{section.label} 분반</h4>

              <p>
                {section.unavailable
                  ? '신청 불가'
                  : '신청 가능'}
              </p>

              <ul>
                {section.meetings.map((meeting, index) => (
                  <li key={`${section.sectionId}-${index}`}>
                    {DAYS[meeting.day]}요일{' '}
                    {timeText(meeting.startMin)}–
                    {timeText(meeting.endMin)}
                  </li>
                ))}
              </ul>

              <div className="course-actions">
                <button
                  type="button"
                  onClick={() => startEdit(section)}
                  disabled={locked}
                >
                  분반 수정
                </button>

                <button
                  type="button"
                  className="danger"
                  onClick={() => handleDelete(section)}
                  disabled={locked}
                >
                  분반 삭제
                </button>

                <button
                  type="button"
                  onClick={() => handleToggle(section)}
                  disabled={locked}
                >
                  {section.unavailable
                    ? '신청 불가 해제'
                    : '신청 불가로 표시'}
                </button>
              </div>
            </li>
          ))}
        </ul>
      )}
    </section>
  )
}

export default SectionManager
