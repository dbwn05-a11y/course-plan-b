import { useEffect, useState, useSyncExternalStore } from 'react'
import { onAuthStateChanged, signOut } from 'firebase/auth'
import { auth } from './firebase'
import AuthForm from './AuthForm'
import CourseManager from './CourseManager'
import PlannerArt from './PlannerArt'

const pages = [
  ['courses', '강의 관리', 'M4 4h12a3 3 0 0 1 3 3v13H7a3 3 0 0 1-3-3V4Zm0 13a3 3 0 0 1 3-3h12M9 8h5'],
  ['planner', '시간표 만들기', 'M3 5h18v16H3zM3 10h18M8 3v4m8-4v4M9 10v11m6-11v11M3 15h18'],
  ['saved-plans', '저장한 시간표', 'M5 3h14v18l-7-5-7 5z'],
]

function subscribePage(notify) {
  window.addEventListener('hashchange', notify)
  return () => window.removeEventListener('hashchange', notify)
}

function getPage() {
  const id = window.location.hash.slice(1)
  return pages.some(([key]) => key === id) ? id : 'planner'
}

function App() {
  const page = useSyncExternalStore(subscribePage, getPage)
  useEffect(() => {
    window.scrollTo(0, 0)
  }, [page])
  const [user, setUser] = useState(null)
  const [loading, setLoading] = useState(true)
  const [loggingOut, setLoggingOut] = useState(false)
  const [message, setMessage] = useState('')

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(
      auth,
      currentUser => {
        setUser(currentUser)
        setLoading(false)
      },
      () => {
        setMessage('로그인 상태를 확인하지 못했습니다. 새로고침해 주세요.')
        setLoading(false)
      },
    )

    return unsubscribe
  }, [])

  async function handleLogout() {
    if (loggingOut) return

    setLoggingOut(true)
    setMessage('')

    try {
      await signOut(auth)
    } catch {
      setMessage('로그아웃하지 못했습니다. 다시 시도해 주세요.')
    } finally {
      setLoggingOut(false)
    }
  }

  return (
    <>
      <header className="mast">
        <div className="wrap topbar">
          <h1>
            <a href="#planner" className="brand">
              <svg width="36" height="36" viewBox="0 0 36 36" aria-hidden="true">
                <rect width="34" height="34" y="1" rx="10" fill="#145641" />
                <path d="M8 12h18M11 7v5m12-5v5M10 21l5 5 9-10" fill="none" stroke="#f5ffeb" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" />
                <circle cx="31" cy="5" r="4" fill="#f6bf54" />
              </svg>
              수강신청 플랜 B
            </a>
          </h1>
          {user && (
            <>
              <nav aria-label="주요 메뉴">
                {pages.map(([id, title, path]) => (
                  <a key={id} href={'#' + id} aria-current={page === id ? 'page' : undefined}>
                    <svg width="19" height="19" viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinejoin="round" strokeLinecap="round">
                      <path d={path} />
                    </svg>
                    {title}
                  </a>
                ))}
              </nav>
              <div className="account">
                <span title={user.email}>{user.email}</span>
                <button type="button" className="light" onClick={handleLogout} disabled={loggingOut}>
                  {loggingOut ? '로그아웃 중…' : '로그아웃'}
                </button>
              </div>
            </>
          )}
        </div>
      </header>
      <main className="wrap">
        {message && <p className="error" role="alert">{message}</p>}
        {loading ? (
          <p role="status">로그인 상태를 확인하고 있어요…</p>
        ) : user ? (
          <CourseManager key={user.uid} userId={user.uid} page={page} />
        ) : (
          <div className="welcome">
            <div className="intro paper">
              <h2>놓친 분반이 있어도<br />다음 시간표는 있어요.</h2>
              <p>신청 가능한 분반을 모아 시간이 겹치지 않는<br />시간표를 찾고 비교해 보세요.</p>
              <PlannerArt />
            </div>
            <AuthForm />
          </div>
        )}
      </main>
    </>
  )
}

export default App
