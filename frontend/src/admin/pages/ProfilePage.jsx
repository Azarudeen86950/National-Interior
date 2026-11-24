import { useState } from 'react'

import { api, apiErrorMessage } from '@/shared/api/client'
import { useAuth } from '@/shared/auth/AuthContext'
import { differs, matches, maxLen, mobile, name, password, required, useValidation } from '@/shared/validate'

import { Btn, Field, PageHead, useToast } from '../components/ui'
import { label, ROLES } from '../labels'

const PROFILE_RULES = {
  full_name: [required('Enter your name.'), name, maxLen(150)],
  phone: [mobile],
}
const PASSWORD_RULES = {
  current_password: [required('Enter your current password.')],
  new_password: [required('Enter a new password.'), password, differs('current_password', 'Choose a password different from the current one.')],
  confirm: [required('Repeat the new password.'), matches('new_password', 'The two passwords do not match.')],
}

export default function ProfilePage() {
  const { user, setUser } = useAuth()
  const toast = useToast()
  const [p, setP] = useState({ full_name: user.full_name, phone: user.phone || '' })
  const [pw, setPw] = useState({ current_password: '', new_password: '', confirm: '' })
  const [busy, setBusy] = useState(false)
  const pv = useValidation(PROFILE_RULES)
  const wv = useValidation(PASSWORD_RULES)
  const setProfile = (k) => (e) => {
    setP({ ...p, [k]: e.target.value })
    pv.clear(k)
  }
  const setPass = (k) => (e) => {
    setPw({ ...pw, [k]: e.target.value })
    wv.clear(k)
  }

  const saveProfile = async (e) => {
    e.preventDefault()
    if (!pv.check(p)) return
    setBusy(true)
    try {
      const res = await api.patch('/auth/me/', { full_name: p.full_name.trim(), phone: p.phone.trim() })
      setUser(res.data)
      toast('Profile saved')
    } catch (err) {
      if (!pv.fromServer(err)) toast(apiErrorMessage(err), 'bad')
    } finally {
      setBusy(false)
    }
  }

  const savePassword = async (e) => {
    e.preventDefault()
    if (!wv.check(pw)) return
    setBusy(true)
    try {
      await api.post('/auth/change-password/', { current_password: pw.current_password, new_password: pw.new_password })
      setPw({ current_password: '', new_password: '', confirm: '' })
      toast('Password changed')
    } catch (err) {
      if (!wv.fromServer(err)) toast(apiErrorMessage(err), 'bad')
    } finally {
      setBusy(false)
    }
  }

  return (
    <>
      <PageHead title="My profile" sub={`${user.email} · ${label(ROLES, user.role)}`} />
      <div className="ad-grid ad-g2">
        <form className="ad-card ad-form" onSubmit={saveProfile} noValidate>
          <h2>Details</h2>
          <Field label="Full name *" error={pv.errors.full_name}>
            <input required maxLength={150} value={p.full_name} onChange={setProfile('full_name')} autoComplete="name" />
          </Field>
          <Field label="Mobile number" error={pv.errors.phone}>
            <input maxLength={16} inputMode="tel" value={p.phone} onChange={setProfile('phone')} placeholder="10-digit number" autoComplete="tel" />
          </Field>
          <div>
            <Btn kind="pri" type="submit" disabled={busy}>
              Save
            </Btn>
          </div>
        </form>
        <form className="ad-card ad-form" onSubmit={savePassword} noValidate>
          <h2>Change password</h2>
          <Field label="Current password" error={wv.errors.current_password}>
            <input type="password" required maxLength={128} value={pw.current_password} onChange={setPass('current_password')} autoComplete="current-password" />
          </Field>
          <Field label="New password" hint="At least 8 characters, with letters and numbers." error={wv.errors.new_password}>
            <input type="password" required maxLength={128} value={pw.new_password} onChange={setPass('new_password')} autoComplete="new-password" />
          </Field>
          <Field label="Repeat new password" error={wv.errors.confirm}>
            <input type="password" required maxLength={128} value={pw.confirm} onChange={setPass('confirm')} autoComplete="new-password" />
          </Field>
          <div>
            <Btn kind="pri" type="submit" disabled={busy}>
              Change password
            </Btn>
          </div>
        </form>
      </div>
    </>
  )
}
