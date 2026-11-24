import { useQuery, useQueryClient } from '@tanstack/react-query'
import { UserPlus } from 'lucide-react'
import { useState } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'

import { api, apiErrorMessage } from '@/shared/api/client'
import { useAuth } from '@/shared/auth/AuthContext'
import { formatPhone } from '@/shared/format'

import { Pager, PAGE_SIZE, useDebounced } from '../components/kit'
import { Badge, Btn, Empty, Loading, PageHead, SearchBox, useToast } from '../components/ui'
import { inr } from '../quotes/calc'
import { LeadForm } from './LeadsPage'

/** Clients: leads you have won or invoiced, with what each was billed, paid and still owes. */
export default function ClientsPage() {
  const nav = useNavigate()
  const qc = useQueryClient()
  const toast = useToast()
  const { hasRole } = useAuth()
  const money = hasRole('OWNER', 'MANAGER')
  const [params, setParams] = useSearchParams()
  const [q, setQ] = useState('')
  const [adding, setAdding] = useState(false)
  const search = useDebounced(q)
  const due = params.get('due') || ''
  const page = Number(params.get('page') || 1)
  const set = (patch) => setParams(Object.fromEntries(Object.entries({ due, page: 1, ...patch }).filter(([k, v]) => v && !(k === 'page' && v === 1))), { replace: true })
  const { data, isLoading, isFetching } = useQuery({
    queryKey: ['admin', 'clients', { search, due, page }],
    queryFn: () => api.get('/clients/', { params: { search: search || undefined, due: due || undefined, page, page_size: PAGE_SIZE } }).then((r) => r.data),
    placeholderData: (p) => p,
  })

  return (
    <>
      <PageHead title="Clients" sub="Customers you’ve won or invoiced. Open one to see their quotations, invoices and payments.">
        <Btn kind="pri" icon={UserPlus} onClick={() => setAdding(true)}>
          Add client
        </Btn>
      </PageHead>
      <div className="ad-toolbar">
        <SearchBox value={q} onChange={(v) => (setQ(v), set({ page: 1 }))} placeholder="Name, phone, email, location…" />
        {money && (
          <div className="chips-f">
            <button className={!due ? 'on' : ''} onClick={() => set({ due: '' })}>
              All clients
            </button>
            <button className={due ? 'on' : ''} onClick={() => set({ due: '1' })}>
              Owe money
            </button>
          </div>
        )}
      </div>
      {isLoading ? (
        <Loading />
      ) : !data?.results.length ? (
        <Empty>{search || due ? 'No clients match.' : 'No clients yet. A lead becomes a client when you mark it Won or issue it an invoice.'}</Empty>
      ) : (
        <>
          <div className={`ad-table-wrap ${isFetching ? 'busy' : ''}`}>
            <table className="ad-table rtable">
              <thead>
                <tr>
                  <th>Client</th>
                  <th>Work</th>
                  {money && (
                    <>
                      <th className="num">Invoices</th>
                      <th className="num">Billed</th>
                      <th className="num">Paid</th>
                      <th className="num">Due</th>
                    </>
                  )}
                  <th>Status</th>
                </tr>
              </thead>
              <tbody>
                {data.results.map((c) => (
                  <tr key={c.id} className="click" onClick={() => nav(`/admin/leads/${c.id}${money ? '?tab=accounts' : ''}`)}>
                    <td data-l="Client">
                      <b>{c.name}</b>
                      <div className="muted small">
                        {formatPhone(c.phone)}
                        {c.location && ` · ${c.location}`}
                      </div>
                    </td>
                    <td data-l="Work" className="small">{c.service_label || <span className="muted">—</span>}</td>
                    {money && (
                      <>
                        <td data-l="Invoices" className="num small">{c.invoice_count}</td>
                        <td data-l="Billed" className="num small">{inr(c.billed)}</td>
                        <td data-l="Paid" className="num small">{inr(c.paid)}</td>
                        <td data-l="Due" className="num">
                          <b className={Number(c.due) > 0 ? 'due' : ''}>{inr(c.due)}</b>
                        </td>
                      </>
                    )}
                    <td data-l="Status">
                      <Badge tone={c.status}>{c.status_label}</Badge>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <Pager count={data.count} page={page} onPage={(p) => set({ page: p })} noun={['client', 'clients']} />
        </>
      )}
      {adding && (
        <LeadForm
          onClose={() => setAdding(false)}
          onSaved={async (lead) => {
            try {
              await api.post(`/crm/leads/${lead.id}/status/`, { status: 'WON', note: 'Added directly as a client' })
              qc.invalidateQueries({ queryKey: ['admin'] })
            } catch (e) {
              toast(apiErrorMessage(e), 'bad')
            }
            nav(`/admin/leads/${lead.id}`)
          }}
        />
      )}
    </>
  )
}
