import { useRef, useState } from 'react'
import {
  createUserWithEmailAndPassword,
  signInWithEmailAndPassword,
} from 'firebase/auth'
import { auth } from './firebase'

const errorMessages = {
  'auth/invalid-email': '이메일 형식을 확인해 주세요.',
  'auth/email-already-in-use': '이미 가입된 이메일입니다. 로그인해 주세요.',
  'auth/invalid-credential': '이메일 또는 비밀번호를 확인해 주세요.',
  'auth/wrong-password': '이메일 또는 비밀번호를 확인해 주세요.',
  'auth/user-not-found': '이메일 또는 비밀번호를 확인해 주세요.',
  'auth/weak-password': '더 안전한 비밀번호를 입력해 주세요.',
  'auth/password-does-not-meet-requirements': '비밀번호가 보안 조건에 맞지 않습니다.',
  'auth/too-many-requests': '요청이 많습니다. 잠시 후 다시 시도해 주세요.',
  'auth/network-request-failed': '인터넷 연결을 확인해 주세요.',
}

function AuthForm() {
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [isSignup, setIsSignup] = useState(false)
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState('')
  const pending = useRef(false)

  async function handleSubmit(event) {
    event.preventDefault()

    if (pending.current) return

    pending.current = true
    setBusy(true)
    setMessage('')

    try {
      if (isSignup) {
        await createUserWithEmailAndPassword(auth, email.trim(), password)
      } else {
        await signInWithEmailAndPassword(auth, email.trim(), password)
      }

      setPassword('')
    } catch (error) {
      setMessage(
        errorMessages[error.code] ??
          '요청을 처리하지 못했습니다. 잠시 후 다시 시도해 주세요.',
      )
    } finally {
      pending.current = false
      setBusy(false)
    }
  }

  function changeMode() {
    setIsSignup(previous => !previous)
    setPassword('')
    setMessage('')
  }

  return (
    <section className="auth-panel">
      <h2>{isSignup ? '회원가입' : '로그인'}</h2>

      <form className="auth-form" onSubmit={handleSubmit} aria-busy={busy}>
        <label htmlFor="email">이메일</label>
        <input
          id="email"
          type="email"
          placeholder="name@example.com"
          autoComplete="username"
          value={email}
          onChange={event => setEmail(event.target.value)}
          required
          disabled={busy}
        />

        <label htmlFor="password">비밀번호</label>
        <input
          id="password"
          type="password"
          placeholder={isSignup ? '12자 이상 입력' : '비밀번호 입력'}
          autoComplete={isSignup ? 'new-password' : 'current-password'}
          value={password}
          onChange={event => setPassword(event.target.value)}
          minLength={isSignup ? 12 : undefined}
          aria-describedby="password-hint"
          required
          disabled={busy}
        />

        <p id="password-hint" className="hint">
          {isSignup
            ? '비밀번호는 12자 이상으로 입력해 주세요.'
            : '가입한 이메일과 비밀번호를 입력해 주세요.'}
        </p>

        {message && (
          <p className="error" role="alert">
            {message}
          </p>
        )}

        <button type="submit" disabled={busy}>
          {busy ? '처리 중…' : isSignup ? '회원가입' : '로그인'}
        </button>
      </form>

      <button
        type="button"
        className="auth-switch"
        onClick={changeMode}
        disabled={busy}
      >
        {isSignup ? '이미 계정이 있나요? 로그인' : '처음 오셨나요? 회원가입'}
      </button>
    </section>
  )
}

export default AuthForm
