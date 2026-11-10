import { useState } from 'react'
import { Navigate, useLocation, useNavigate } from 'react-router-dom'

import { Media } from '@/public/components/ui'
import { apiErrorMessage } from '@/shared/api/client'
import { useAuth } from '@/shared/auth/AuthContext'

import { Btn, Field } from '../components/ui'

export default function LoginPage() {
  const { user, loading, login } = useAuth()
  const nav = useNavigate()
  const location = useLocation()
  const [form, setForm] = useState({ email: '', password: '' })
  const [state, setState] = useState({ busy: false, error: '' })

  if (loading) return <div className="ad-boot"><span className="ad-spin" /></div>
  if (user) return <Navigate to={location.state?.from || '/admin'} replace />

  const submit = async (e) => {
    e.preventDefault()
    setState({ busy: true, error: '' })
    try {
      await login(form.email, form.password)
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
      <form onSubmit={submit}>
        <div>
          <img src="/brand/logo.png" alt="National Interior — UPVC Interior Work" style={{ width: 220, height: 'auto', marginBottom: 22 }} />
          <h1>Welcome back</h1>
          <p className="muted" style={{ marginTop: 6 }}>
            Sign in to manage enquiries and the website.
          </p>
        </div>
        <Field label="Email">
          <input type="email" required autoFocus autoComplete="username" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} />
        </Field>
        <Field label="Password">
          <input type="password" required autoComplete="current-password" value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} />
        </Field>
        {state.error && <p style={{ color: 'var(--bad)', fontWeight: 600, fontSize: '.86rem' }}>{state.error}</p>}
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
