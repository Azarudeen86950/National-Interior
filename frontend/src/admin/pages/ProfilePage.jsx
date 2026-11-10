import { useState } from 'react'

import { api, apiErrorMessage } from '@/shared/api/client'
import { useAuth } from '@/shared/auth/AuthContext'

import { Btn, Field, PageHead, useToast } from '../components/ui'
import { label, ROLES } from '../labels'

export default function ProfilePage() {
  const { user, setUser } = useAuth()
  const toast = useToast()
  const [p, setP] = useState({ full_name: user.full_name, phone: user.phone || '' })
  const [pw, setPw] = useState({ current_password: '', new_password: '', confirm: '' })
  const [busy, setBusy] = useState(false)

  const saveProfile = async (e) => {
    e.preventDefault()
    setBusy(true)
    try {
      const res = await api.patch('/auth/me/', p)
      setUser(res.data)
      toast('Profile saved')
    } catch (err) {
      toast(apiErrorMessage(err), 'bad')
    } finally {
      setBusy(false)
    }
  }

  const savePassword = async (e) => {
    e.preventDefault()
    if (pw.new_password !== pw.confirm) return toast('New passwords do not match', 'bad')
    setBusy(true)
    try {
      await api.post('/auth/change-password/', { current_password: pw.current_password, new_password: pw.new_password })
      setPw({ current_password: '', new_password: '', confirm: '' })
      toast('Password changed')
    } catch (err) {
      toast(apiErrorMessage(err), 'bad')
    } finally {
      setBusy(false)
    }
  }

  return (
    <>
      <PageHead title="My profile" sub={`${user.email} · ${label(ROLES, user.role)}`} />
      <div className="ad-grid ad-g2">
        <form className="ad-card ad-form" onSubmit={saveProfile}>
          <h2>Details</h2>
          <Field label="Full name">
            <input required value={p.full_name} onChange={(e) => setP({ ...p, full_name: e.target.value })} />
          </Field>
          <Field label="Phone">
            <input value={p.phone} onChange={(e) => setP({ ...p, phone: e.target.value })} />
          </Field>
          <div>
            <Btn kind="pri" type="submit" disabled={busy}>
              Save
            </Btn>
          </div>
        </form>
        <form className="ad-card ad-form" onSubmit={savePassword}>
          <h2>Change password</h2>
          <Field label="Current password">
            <input type="password" required value={pw.current_password} onChange={(e) => setPw({ ...pw, current_password: e.target.value })} autoComplete="current-password" />
          </Field>
          <Field label="New password" hint="At least 8 characters.">
            <input type="password" required minLength={8} value={pw.new_password} onChange={(e) => setPw({ ...pw, new_password: e.target.value })} autoComplete="new-password" />
          </Field>
          <Field label="Repeat new password">
            <input type="password" required value={pw.confirm} onChange={(e) => setPw({ ...pw, confirm: e.target.value })} autoComplete="new-password" />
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
