import { useEffect, useRef, useState } from 'react'
import CourseForm from './CourseForm'
import SectionManager from './SectionManager'
import SavedTimetablePanel from './SavedTimetablePanel'
import {
  createCourse,
  deleteCourse,
  getCourses,
  updateCourse,
} from './courseRepository'

const MAX_COURSES = 6

function errorMessage(error) {
  const messages = {
    'permission-denied': '강의 데이터에 접근할 권한이 없습니다.',
    unauthenticated: '다시 로그인해 주세요.',
    unavailable: '인터넷 연결을 확인하고 다시 시도해 주세요.',
    'not-found': '강의를 찾을 수 없습니다. 페이지를 새로고침해 주세요.',
  }

  if (error.code) {
    return messages[error.code] ?? '처리하지 못했습니다. 다시 시도해 주세요.'
  }

  return error.message ?? '처리하지 못했습니다. 다시 시도해 주세요.'
}

function CourseManager({ userId, page }) {
  const [courses, setCourses] = useState([])
  const [loading, setLoading] = useState(true)
  const [loadError, setLoadError] = useState('')
  const [retry, setRetry] = useState(0)
  const [editingCourse, setEditingCourse] = useState(null)
  const [operation, setOperation] = useState('')
  const [message, setMessage] = useState('')
  const [notice, setNotice] = useState('')
  const pending = useRef(false)

  const busy = operation !== ''

  useEffect(() => {
    let active = true


    getCourses(userId)
      .then(data => {
        if (active) setCourses(data)
      })
      .catch(error => {
        if (active) setLoadError(errorMessage(error))
      })
      .finally(() => {
        if (active) setLoading(false)
      })

    return () => {
      active = false
    }
  }, [userId, retry])

  async function handleSave(data) {
    if (pending.current || loading || loadError) return false

    if (!editingCourse && courses.length >= MAX_COURSES) {
      setMessage('강의는 최대 6개까지 등록할 수 있습니다.')
      return false
    }

    pending.current = true
    setOperation('save')
    setMessage('')
    setNotice('')

    try {
      if (editingCourse) {
        await updateCourse(userId, editingCourse.courseId, data)

        setCourses(previous =>
          previous.map(course =>
            course.courseId === editingCourse.courseId
              ? { ...course, ...data }
              : course,
          ),
        )

        setNotice('강의를 수정했습니다.')
      } else {
        const courseId = await createCourse(userId, data)

        setCourses(previous => [
          ...previous,
          { ...data, courseId, sections: [] },
        ])

        setNotice('강의를 등록했습니다.')
      }

      setEditingCourse(null)
      return true
    } catch (error) {
      setMessage(errorMessage(error))
      return false
    } finally {
      pending.current = false
      setOperation('')
    }
  }

  async function handleDelete(course) {
    if (pending.current) return

    const confirmed = window.confirm(
      `"${course.name}" 강의와 해당 분반을 삭제할까요?`,
    )

    if (!confirmed) return

    pending.current = true
    setOperation('delete')
    setMessage('')
    setNotice('')

    try {
      await deleteCourse(userId, course.courseId)

      setCourses(previous =>
        previous.filter(item => item.courseId !== course.courseId),
      )

      if (editingCourse?.courseId === course.courseId) {
        setEditingCourse(null)
      }

      setNotice('강의를 삭제했습니다.')
    } catch (error) {
      setMessage(errorMessage(error))
    } finally {
      pending.current = false
      setOperation('')
    }
  }

  useEffect(() => {
    if (editingCourse) document.getElementById('course-name')?.focus()
  }, [editingCourse])

  function startEdit(course) {
    setEditingCourse(course)
    setMessage('')
    setNotice('')
  }

  function cancelEdit() {
    setEditingCourse(null)
    setMessage('')
  }

  function handleSectionsChange(courseId, sections) {
    setCourses(previous =>
      previous.map(course =>
        course.courseId === courseId
          ? { ...course, sections }
          : course,
      ),
    )
  }

  function handleSectionBusyChange(isBusy) {
    pending.current = isBusy
    setOperation(isBusy ? 'section' : '')
  }

  if (loading) {
    return <p role="status">강의 목록을 불러오고 있어요…</p>
  }

  if (loadError) {
    return (
      <section className="course-panel">
        <p className="error" role="alert">
          {loadError}
        </p>
        <button
          type="button"
          onClick={() => {
            setLoading(true)
            setLoadError('')
            setRetry(value => value + 1)
          }}
        >
          다시 불러오기
        </button>
      </section>
    )
  }

  return (
    <section className="course-panel" aria-busy={busy}>
      <SavedTimetablePanel
        key={userId}
        page={page}
        userId={userId}
        courses={courses}
        disabled={busy}
      />
      <section hidden={page !== 'courses'}>
        <div className="page-title">
          <div>
            <h2>강의 관리 <small>{courses.length}/{MAX_COURSES}</small></h2>
            <p>강의를 등록한 뒤 분반 관리에서 수업 시간과 신청 상태를 설정하세요.</p>
          </div>
          <a className="link" href="#planner">시간표 만들기 →</a>
        </div>
        {message && (
          <p className="error" role="alert">
            {message}
          </p>
        )}

        {notice && <p role="status">{notice}</p>}

        {operation === 'delete' && <p role="status">삭제 중…</p>}

        <CourseForm
          key={editingCourse?.courseId ?? 'new'}
          course={editingCourse}
          onSave={handleSave}
          onCancel={cancelEdit}
          busy={operation === 'save'}
          disabled={
            (busy && operation !== 'save') ||
            (!editingCourse && courses.length >= MAX_COURSES)
          }
        />

        {courses.length >= MAX_COURSES && (
          <p className="hint">
            강의는 최대 6개까지 등록할 수 있습니다.
          </p>
        )}

        {courses.length === 0 ? (
          <p>등록한 강의가 없습니다. 첫 강의를 등록해 주세요.</p>
        ) : (
          <ul className="course-list">
            {courses.map(course => (
              <li key={course.courseId} className="course-card">
                <div className="course-title">
                  <h3>{course.name}</h3>
                  <span>{course.credits}학점</span>
                  <div className="course-actions">
                    <button
                      type="button"
                      onClick={() => startEdit(course)}
                      disabled={busy}
                    >
                      강의 수정
                    </button>
                    <button
                      type="button"
                      className="danger"
                      onClick={() => handleDelete(course)}
                      disabled={busy}
                    >
                      강의 삭제
                    </button>
                  </div>
                </div>
                <details className="sections">
                  <summary>
                    분반 관리 · {(course.sections ?? []).length}/3
                    <span>{course.sections?.length ? '시간 및 신청 상태' : '분반 등록하기'}</span>
                  </summary>
                  <SectionManager
                    userId={userId}
                    course={course}
                    disabled={busy}
                    onChange={handleSectionsChange}
                    onBusyChange={handleSectionBusyChange}
                  />
                </details>
              </li>
            ))}
          </ul>
        )}
      </section>
    </section>
  )
}

export default CourseManager
