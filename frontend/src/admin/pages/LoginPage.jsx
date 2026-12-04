import { Eye, EyeOff } from 'lucide-react'
import { useState } from 'react'
import { Navigate, useLocation, useNavigate } from 'react-router-dom'

import { Media } from '@/public/components/ui'
import { apiErrorMessage } from '@/shared/api/client'
import { useAuth } from '@/shared/auth/AuthContext'
import { email, maxLen, required, useValidation } from '@/shared/validate'

import { Btn, Field } from '../components/ui'

const RULES = {
  email: [required('Enter your email.'), email, maxLen(254)],
  password: [required('Enter your password.'), maxLen(128)],
}

export default function LoginPage() {
  const { user, loading, login } = useAuth()
  const nav = useNavigate()
  const location = useLocation()
  const [form, setForm] = useState({ email: '', password: '' })
  const [state, setState] = useState({ busy: false, error: '' })
  const [showPw, setShowPw] = useState(false)
  const v = useValidation(RULES)
  const set = (k) => (e) => {
    setForm({ ...form, [k]: e.target.value })
    v.clear(k)
  }

  if (loading) return <div className="ad-boot"><span className="ad-spin" /></div>
  if (user) return <Navigate to={location.state?.from || '/admin'} replace />

  const submit = async (e) => {
    e.preventDefault()
    setState({ busy: false, error: '' })
    if (!v.check(form)) return
    setState({ busy: true, error: '' })
    try {
      await login(form.email.trim(), form.password)
      nav(location.state?.from || '/admin', { replace: true })
    } catch (err) {
      setState({ busy: false, error: apiErrorMessage(err, 'Could not log in.') })
    }
  }

  return (
    <div className="ad-login">
      <div className="art">
        <Media art="kitchen" options={{ layout: 'L', tone: 'night' }} />
        <div className="cap">
          <img src="/brand/logo-light.png" alt="" style={{ width: 260, height: 'auto', marginBottom: 12 }} />
          <p style={{ opacity: 0.8, marginTop: 8 }}>Enquiries, follow-ups and website content — in one place.</p>
        </div>
      </div>
      <form onSubmit={submit} noValidate>
        <div>
          <img src="/brand/logo.png" alt="National Interior — UPVC Interior Work" style={{ width: 220, height: 'auto', marginBottom: 22 }} />
          <h1>Welcome back</h1>
          <p className="muted" style={{ marginTop: 6 }}>
            Sign in to manage enquiries and the website.
          </p>
        </div>
        <Field label="Email" error={v.errors.email}>
          <input type="email" required autoFocus autoComplete="username" maxLength={254} value={form.email} onChange={set('email')} />
        </Field>
        <Field label="Password" error={v.errors.password}>
          <div className="pw-field">
            <input
              type={showPw ? 'text' : 'password'}
              required
              autoComplete="current-password"
              autoCapitalize="none"
              autoCorrect="off"
              spellCheck={false}
              maxLength={128}
              value={form.password}
              onChange={set('password')}
              aria-invalid={v.errors.password ? 'true' : undefined}
            />
            <button
              type="button"
              className="pw-eye"
              onClick={() => setShowPw((s) => !s)}
              aria-label={showPw ? 'Hide password' : 'Show password'}
              aria-pressed={showPw}
              title={showPw ? 'Hide password' : 'Show password'}
            >
              {showPw ? <EyeOff size={18} /> : <Eye size={18} />}
            </button>
          </div>
        </Field>
        {state.error && (
          <p role="alert" style={{ color: 'var(--bad)', fontWeight: 600, fontSize: '.86rem' }}>
            {state.error}
          </p>
        )}
        <Btn kind="pri" type="submit" disabled={state.busy} style={{ padding: '12px 16px' }}>
          {state.busy ? 'Signing in…' : 'Sign in'}
        </Btn>
        <a href="/" className="muted small" style={{ textAlign: 'center' }}>
          ← Back to website
        </a>
      </form>
    </div>
  )
}
