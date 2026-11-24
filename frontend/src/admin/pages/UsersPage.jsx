import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Plus } from 'lucide-react'
import { useState } from 'react'

import { api, apiErrorMessage } from '@/shared/api/client'
import { formatDateTime } from '@/shared/format'
import { email, maxLen, mobile, name, password, required, useValidation } from '@/shared/validate'

import { Badge, Btn, Drawer, Field, Loading, PageHead, Toggle, useToast } from '../components/ui'
import { label, ROLES } from '../labels'

const ROLE_HELP = {
  OWNER: 'Everything, including team accounts.',
  MANAGER: 'Enquiries, follow-ups and all website content.',
  STAFF: 'Enquiries and follow-ups only.',
}

const userRules = (isNew) => ({
  full_name: [required('Enter the name.'), name, maxLen(150)],
  email: [required('Enter the login email.'), email, maxLen(254)],
  phone: [mobile],
  password: isNew ? [required('Set a password.'), password] : [password],
})

function UserForm({ initial, onClose }) {
  const qc = useQueryClient()
  const toast = useToast()
  const [f, setF] = useState(initial ? { ...initial, password: '' } : { email: '', full_name: '', phone: '', role: 'STAFF', is_active: true, password: '' })
  const v = useValidation(userRules(!initial))
  const save = useMutation({
    mutationFn: (body) => (initial ? api.patch(`/users/${initial.id}/`, body) : api.post('/users/', body)),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['admin'] })
      toast(initial ? 'Account updated' : 'Account created')
      onClose()
    },
    onError: (e) => v.fromServer(e) || toast(apiErrorMessage(e), 'bad'),
  })
  const set = (k) => (e) => {
    setF({ ...f, [k]: e.target.value })
    v.clear(k)
  }
  return (
    <Drawer
      title={initial ? `Edit ${initial.full_name}` : 'Add team member'}
      onClose={onClose}
      footer={
        <>
          <Btn onClick={onClose}>Cancel</Btn>
          <Btn kind="pri" type="submit" form="user-form" disabled={save.isPending}>
            Save
          </Btn>
        </>
      }
    >
      <form
        id="user-form"
        className="ad-form"
        noValidate
        onSubmit={(e) => {
          e.preventDefault()
          if (!v.check(f)) return
          const body = { email: f.email.trim(), full_name: f.full_name.trim(), phone: (f.phone || '').trim(), role: f.role, is_active: f.is_active }
          if (f.password) body.password = f.password
          save.mutate(body)
        }}
      >
        <Field label="Full name *" error={v.errors.full_name}>
          <input required maxLength={150} value={f.full_name} onChange={set('full_name')} />
        </Field>
        <div className="row">
          <Field label="Email (login) *" error={v.errors.email}>
            <input type="email" required maxLength={254} value={f.email} onChange={set('email')} />
          </Field>
          <Field label="Mobile number" error={v.errors.phone}>
            <input maxLength={16} inputMode="tel" value={f.phone || ''} onChange={set('phone')} placeholder="10-digit number" />
          </Field>
        </div>
        <Field label="Role" hint={ROLE_HELP[f.role]}>
          <select value={f.role} onChange={set('role')}>
            {ROLES.map(([k, l]) => (
              <option key={k} value={k}>
                {l}
              </option>
            ))}
          </select>
        </Field>
        <Field label={initial ? 'New password (leave blank to keep)' : 'Password *'} hint="At least 8 characters, with letters and numbers. Not a common password." error={v.errors.password}>
          <input type="password" required={!initial} maxLength={128} value={f.password} onChange={set('password')} autoComplete="new-password" />
        </Field>
        {initial && <Toggle checked={f.is_active} onChange={(v) => setF({ ...f, is_active: v })} label="Account active (can log in)" />}
      </form>
    </Drawer>
  )
}

export default function UsersPage() {
  const [edit, setEdit] = useState(null)
  const { data: users = [], isLoading } = useQuery({ queryKey: ['admin', 'users'], queryFn: () => api.get('/users/').then((r) => r.data) })
  return (
    <>
      <PageHead title="Team" sub="Who can log in to this admin panel.">
        <Btn kind="pri" icon={Plus} onClick={() => setEdit({})}>
          Add member
        </Btn>
      </PageHead>
      {isLoading ? (
        <Loading />
      ) : (
        <div className="ad-table-wrap">
          <table className="ad-table">
            <thead>
              <tr>
                <th>Name</th>
                <th>Role</th>
                <th>Status</th>
                <th>Last login</th>
              </tr>
            </thead>
            <tbody>
              {users.map((u) => (
                <tr key={u.id} className="click" onClick={() => setEdit(u)}>
                  <td>
                    <b>{u.full_name}</b>
                    <div className="muted small">{u.email}</div>
                  </td>
                  <td>{label(ROLES, u.role)}</td>
                  <td>{u.is_active ? <Badge tone="WON">Active</Badge> : <Badge tone="off">Disabled</Badge>}</td>
                  <td className="small muted">{u.last_login ? formatDateTime(u.last_login) : 'Never'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      {edit && <UserForm initial={edit.id ? edit : null} onClose={() => setEdit(null)} />}
    </>
  )
}
