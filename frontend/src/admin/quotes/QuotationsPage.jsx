import { useQuery } from '@tanstack/react-query'
import { FileText } from 'lucide-react'
import { useState } from 'react'
import { useSearchParams } from 'react-router-dom'

import { api } from '@/shared/api/client'

import { Pager, PAGE_SIZE, useDebounced } from '../components/kit'
import { Btn, Empty, Loading, PageHead, SearchBox } from '../components/ui'
import { openLetterpad } from './api'
import { inr } from './calc'
import { QuoteCard } from './QuotationsTab'

const STATUSES = [
  ['', 'All'],
  ['DRAFT', 'Draft'],
  ['SENT', 'Sent'],
  ['ACCEPTED', 'Accepted'],
  ['REJECTED', 'Rejected'],
]

/** Every quotation across all leads. New quotations are started from a lead's Quotations tab. */
export default function QuotationsPage() {
  const [params, setParams] = useSearchParams()
  const status = params.get('status') || ''
  const page = Number(params.get('page') || 1)
  const [q, setQ] = useState('')
  const search = useDebounced(q)
  const set = (patch) => setParams(Object.fromEntries(Object.entries({ status, page: 1, ...patch }).filter(([k, v]) => v && !(k === 'page' && v === 1))), { replace: true })
  const { data, isLoading } = useQuery({
    queryKey: ['admin', 'quotations', { status, search, page }],
    queryFn: () => api.get('/quotations/', { params: { status: status || undefined, search: search || undefined, page, page_size: PAGE_SIZE } }).then((r) => r.data),
    placeholderData: (p) => p,
  })
  const { data: stats } = useQuery({
    queryKey: ['admin', 'analytics', 24],
    queryFn: () => api.get('/analytics/business/', { params: { months: 24 } }).then((r) => r.data),
  })
  const list = data?.results || []
  const by = (k) => stats?.quotations_by_status.find((r) => r.key === k) || { count: 0, value: 0 }

  return (
    <>
      <PageHead title="Quotations" sub="Every quotation you've prepared. To start a new one, open the lead and use its Quotations tab.">
        <Btn icon={FileText} onClick={() => openLetterpad()}>
          Blank letterpad (PDF)
        </Btn>
      </PageHead>
      {stats && (
        <div className="ad-grid ad-g3" style={{ marginBottom: 16 }}>
          <div className="kpi">
            <span className="lbl">Quoted (last 2 years, excl. drafts)</span>
            <b>{inr(stats.kpis.quoted_value, 0)}</b>
          </div>
          <div className="kpi">
            <span className="lbl">Awaiting reply</span>
            <b>{by('SENT').count}</b>
          </div>
          <div className="kpi">
            <span className="lbl">Accepted value</span>
            <b>{inr(by('ACCEPTED').value, 0)}</b>
          </div>
        </div>
      )}
      <div className="ad-toolbar">
        <SearchBox value={q} onChange={(v) => (setQ(v), set({ page: 1 }))} placeholder="Number, customer, phone, project…" />
        <div className="chips-f">
          {STATUSES.map(([k, l]) => (
            <button key={k} className={status === k ? 'on' : ''} onClick={() => set({ status: k })}>
              {l}
            </button>
          ))}
        </div>
      </div>
      {isLoading ? (
        <Loading />
      ) : list.length ? (
        <>
          <div className="qlist">
            {list.map((x) => (
              <QuoteCard key={x.id} q={x} showLead />
            ))}
          </div>
          <Pager count={data.count} page={page} onPage={(p) => set({ page: p })} noun={['quotation', 'quotations']} />
        </>
      ) : (
        <Empty>{search || status ? 'No quotations match these filters.' : 'No quotations yet.'}</Empty>
      )}
    </>
  )
}
