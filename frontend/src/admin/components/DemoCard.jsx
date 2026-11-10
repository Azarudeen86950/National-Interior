import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Database, Trash2 } from 'lucide-react'

import { api, apiErrorMessage } from '@/shared/api/client'
import { useAuth } from '@/shared/auth/AuthContext'

import { Btn, useToast } from './ui'

/** Owner-only panel to load or delete the dummy showcase data. */
export default function DemoCard() {
  const { hasRole } = useAuth()
  const qc = useQueryClient()
  const toast = useToast()
  const isOwner = hasRole('OWNER')
  const { data } = useQuery({ queryKey: ['admin', 'demo'], queryFn: () => api.get('/demo/').then((r) => r.data), enabled: isOwner })

  const refreshAll = () => {
    qc.invalidateQueries({ queryKey: ['admin'] })
    qc.invalidateQueries({ queryKey: ['site'] })
  }
  const load = useMutation({
    mutationFn: () => api.post('/demo/', null, { timeout: 300000 }).then((r) => r.data),
    onSuccess: () => {
      refreshAll()
      toast('Demo data loaded')
    },
    onError: (e) => toast(apiErrorMessage(e), 'bad'),
  })
  const remove = useMutation({
    mutationFn: () => api.delete('/demo/').then((r) => r.data),
    onSuccess: (r) => {
      refreshAll()
      toast(`Demo data deleted — ${r.deleted} rows removed, ${r.restored} values restored`)
    },
    onError: (e) => toast(apiErrorMessage(e), 'bad'),
  })

  if (!isOwner || !data) return null
  const busy = load.isPending || remove.isPending
  return (
    <div className="ad-card" style={{ borderStyle: data.loaded ? 'solid' : 'dashed', borderColor: data.loaded ? '#e7c9a6' : undefined }}>
      <h2 style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
        <Database size={18} /> Demo data
      </h2>
      {data.loaded ? (
        <>
          <p className="muted small" style={{ marginBottom: 10 }}>
            Showcase data is <b>on</b>: {data.created_total} demo rows and {data.changed_fields} filled-in fields. Everything is removed — and the original content restored — with one click.
          </p>
          <div className="checklist" style={{ marginBottom: 12 }}>
            {Object.entries(data.created).map(([k, n]) => (
              <div key={k} style={{ justifyContent: 'space-between' }}>
                <span>{k}</span>
                <b>{n}</b>
              </div>
            ))}
          </div>
          <p className="muted small" style={{ marginBottom: 12 }}>
            Demo team logins use the password <code>{data.demo_password}</code>.
          </p>
          <Btn kind="danger" icon={Trash2} disabled={busy} onClick={() => window.confirm('Delete all demo data and restore the original content?') && remove.mutate()}>
            {remove.isPending ? 'Deleting…' : 'Delete demo data'}
          </Btn>
        </>
      ) : (
        <>
          <p className="muted small" style={{ marginBottom: 12 }}>
            Fill the whole site with sample photos, projects, reviews, articles, a demo team and ~40 enquiries with timelines and follow-ups — to showcase every feature. Real content is never deleted.
          </p>
          <Btn kind="teak" icon={Database} disabled={busy} onClick={() => load.mutate()}>
            {load.isPending ? 'Generating photos… (about a minute)' : 'Load demo data'}
          </Btn>
        </>
      )}
    </div>
  )
}
