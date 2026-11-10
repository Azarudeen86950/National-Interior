import { useQuery } from '@tanstack/react-query'
import { FileText, Settings } from 'lucide-react'
import { useEffect, useState } from 'react'

import { api } from '@/shared/api/client'
import { useAuth } from '@/shared/auth/AuthContext'

import { Btn, Empty, Loading, PageHead, SearchBox } from '../components/ui'
import { openLetterpad } from './api'
import { inr } from './calc'
import QuotationSettings from './QuotationSettings'
import { QuoteCard } from './QuotationsTab'

const STATUSES = [
  ['', 'All'],
  ['DRAFT', 'Draft'],
  ['SENT', 'Sent'],
  ['ACCEPTED', 'Accepted'],
  ['REJECTED', 'Rejected'],
]

/** Every quotation across all enquiries. New quotations are started from an enquiry's Quotations tab. */
export default function QuotationsPage() {
  const { hasRole } = useAuth()
  const [status, setStatus] = useState('')
  const [q, setQ] = useState('')
  const [search, setSearch] = useState('')
  const [settings, setSettings] = useState(false)
  useEffect(() => {
    const t = setTimeout(() => setSearch(q), 300)
    return () => clearTimeout(t)
  }, [q])
  const { data, isLoading } = useQuery({
    queryKey: ['admin', 'quotations', { status, search }],
    queryFn: () => api.get('/quotations/', { params: { status: status || undefined, search: search || undefined, page_size: 200 } }).then((r) => r.data),
    placeholderData: (p) => p,
  })
  const list = data?.results || []
  const sum = (s) => list.filter((x) => !s || x.status === s).reduce((t, x) => t + Number(x.total), 0)

  return (
    <>
      <PageHead title="Quotations" sub="Every quotation you've prepared. To start a new one, open the enquiry and use its Quotations tab.">
        <Btn icon={FileText} onClick={() => openLetterpad()}>
          Blank letterpad (PDF)
        </Btn>
        {hasRole('OWNER', 'MANAGER') && (
          <Btn icon={Settings} onClick={() => setSettings(true)}>
            Quotation settings
          </Btn>
        )}
      </PageHead>
      <div className="ad-grid ad-g3" style={{ marginBottom: 16 }}>
        <div className="kpi">
          <span className="lbl">Quoted ({status ? STATUSES.find(([k]) => k === status)[1].toLowerCase() : 'all'})</span>
          <b>{inr(sum(''), 0)}</b>
        </div>
        <div className="kpi">
          <span className="lbl">Awaiting reply</span>
          <b>{list.filter((x) => x.status === 'SENT').length}</b>
        </div>
        <div className="kpi">
          <span className="lbl">Accepted value</span>
          <b>{inr(sum('ACCEPTED'), 0)}</b>
        </div>
      </div>
      <div className="ad-toolbar">
        <SearchBox value={q} onChange={setQ} placeholder="Number, customer, phone, project…" />
        <div className="chips-f">
          {STATUSES.map(([k, l]) => (
            <button key={k} className={status === k ? 'on' : ''} onClick={() => setStatus(k)}>
              {l}
            </button>
          ))}
        </div>
      </div>
      {isLoading ? (
        <Loading />
      ) : list.length ? (
        <div className="qlist">
          {list.map((x) => (
            <QuoteCard key={x.id} q={x} showLead />
          ))}
        </div>
      ) : (
        <Empty>No quotations here yet.</Empty>
      )}
      {settings && <QuotationSettings onClose={() => setSettings(false)} />}
    </>
  )
}
