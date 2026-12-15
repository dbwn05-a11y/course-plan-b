import { useEffect, useState } from 'react'
import { onAuthStateChanged, signOut } from 'firebase/auth'
import { auth } from './firebase'
import AuthForm from './AuthForm'
import CourseManager from './CourseManager'

function App() {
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
    <main>
      <h1>수강신청 플랜 B</h1>
      <p>
        신청하지 못한 분반을 제외하고,
        수업 시간이 겹치지 않는 대안 시간표를 찾아 비교하세요.
      </p>

      {message && (
        <p className="error" role="alert">
          {message}
        </p>
      )}

      {loading ? (
        <p role="status">로그인 상태를 확인하고 있어요…</p>
      ) : user ? (
        <section className="auth-panel">
          <h2>로그인 완료</h2>
          <p>{user.email} 계정으로 로그인했습니다.</p>
          <button
            type="button"
            onClick={handleLogout}
            disabled={loggingOut}
          >
            {loggingOut ? '로그아웃 중…' : '로그아웃'}
          </button>
          
          <CourseManager key={user.uid} userId={user.uid} />
        </section>
      ) : (
        <AuthForm />
      )}
    </main>
  )
}

export default App