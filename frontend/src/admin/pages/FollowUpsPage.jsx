import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Check } from 'lucide-react'
import { useState } from 'react'
import { Link } from 'react-router-dom'

import { api, apiErrorMessage } from '@/shared/api/client'
import { formatDateTime, formatPhone } from '@/shared/format'

import { Badge, Btn, Empty, Loading, PageHead, Toggle, useToast } from '../components/ui'

const TABS = [
  ['overdue', 'Overdue'],
  ['today', 'Today'],
  ['upcoming', 'Upcoming'],
  ['done', 'Done'],
]

export default function FollowUpsPage() {
  const [when, setWhen] = useState('today')
  const [mine, setMine] = useState(false)
  const qc = useQueryClient()
  const toast = useToast()
  const { data, isLoading } = useQuery({
    queryKey: ['admin', 'follow-ups', when, mine],
    queryFn: () => api.get('/crm/follow-ups/', { params: { when, mine: mine || undefined, page_size: 100 } }).then((r) => r.data),
  })
  const done = useMutation({
    mutationFn: (id) => api.post(`/crm/follow-ups/${id}/complete/`, { outcome: '' }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['admin'] })
      toast('Marked done')
    },
    onError: (e) => toast(apiErrorMessage(e), 'bad'),
  })

  return (
    <>
      <PageHead title="Follow-ups" sub="Calls, visits and quotations you promised customers." />
      <div className="ad-toolbar" style={{ justifyContent: 'space-between' }}>
        <div className="chips-f">
          {TABS.map(([k, l]) => (
            <button key={k} className={when === k ? 'on' : ''} onClick={() => setWhen(k)}>
              {l}
            </button>
          ))}
        </div>
        <Toggle checked={mine} onChange={setMine} label="Only mine" />
      </div>
      {isLoading ? (
        <Loading />
      ) : !data?.results.length ? (
        <Empty>{when === 'overdue' ? 'Nothing overdue — well done.' : 'No follow-ups here.'}</Empty>
      ) : (
        <div className="ad-table-wrap">
          <table className="ad-table">
            <thead>
              <tr>
                <th>When</th>
                <th>Type</th>
                <th>Customer</th>
                <th>Note</th>
                <th>Assigned</th>
                <th />
              </tr>
            </thead>
            <tbody>
              {data.results.map((f) => (
                <tr key={f.id}>
                  <td className="small">
                    <b>{formatDateTime(f.is_done ? f.completed_at : f.due_at)}</b>
                  </td>
                  <td>
                    <Badge plain>{f.kind_label}</Badge>
                  </td>
                  <td>
                    <Link to={`/admin/enquiries/${f.lead}`} style={{ fontWeight: 700 }}>
                      {f.lead_name}
                    </Link>
                    <div className="muted small">{formatPhone(f.lead_phone)}</div>
                  </td>
                  <td className="small">{f.is_done ? f.outcome || '—' : f.notes || '—'}</td>
                  <td className="small">{f.assigned_to_name || '—'}</td>
                  <td>{!f.is_done && <Btn size="sm" icon={Check} onClick={() => done.mutate(f.id)} disabled={done.isPending}>Done</Btn>}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </>
  )
}
