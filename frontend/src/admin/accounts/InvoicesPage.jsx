import { useQuery } from '@tanstack/react-query'
import { Plus } from 'lucide-react'
import { useState } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'

import { api } from '@/shared/api/client'
import { formatDate } from '@/shared/format'

import { DateRange, Pager, PAGE_SIZE, presetRange, useDebounced, useRange } from '../components/kit'
import { Badge, Btn, Empty, Loading, PageHead, SearchBox } from '../components/ui'
import { inr } from '../quotes/calc'
import { PAY_TONE, PAYMENT_FILTERS } from './shared'

export default function InvoicesPage() {
  const nav = useNavigate()
  const [params, setParams] = useSearchParams()
  const [q, setQ] = useState('')
  const search = useDebounced(q)
  const payment = params.get('payment') || ''
  const page = Number(params.get('page') || 1)
  const [range, setRange] = useRange('all')
  const set = (patch) => setParams(Object.fromEntries(Object.entries({ payment, page: 1, ...patch }).filter(([k, v]) => v && !(k === 'page' && v === 1))), { replace: true })

  const filters = { search: search || undefined, payment: payment || undefined, from: range.preset === 'all' ? undefined : range.from, to: range.preset === 'all' ? undefined : range.to }
  const { data, isLoading, isFetching } = useQuery({
    queryKey: ['admin', 'invoices', { ...filters, page }],
    queryFn: () => api.get('/invoices/', { params: { ...filters, page, page_size: PAGE_SIZE } }).then((r) => r.data),
    placeholderData: (p) => p,
  })
  const { data: rep } = useQuery({ queryKey: ['admin', 'billing-summary'], queryFn: () => api.get('/billing/reports/', { params: { from: presetRange('fy')[0] } }).then((r) => r.data) })

  return (
    <>
      <PageHead title="Invoices" sub="GST invoices. A draft gets its number when you issue it, so issued numbers never skip.">
        <Btn kind="pri" icon={Plus} onClick={() => nav('/admin/accounts/invoices/new')}>
          New invoice
        </Btn>
      </PageHead>
      {rep && (
        <div className="ad-grid ad-g4" style={{ marginBottom: 16 }}>
          <div className="kpi">
            <span className="lbl">To collect</span>
            <b>{inr(rep.outstanding.total, 0)}</b>
          </div>
          <div className="kpi alert-soft">
            <span className="lbl">Overdue</span>
            <b>{inr(rep.outstanding.aging.filter((a) => a.key !== 'current').reduce((s, a) => s + Number(a.amount), 0), 0)}</b>
          </div>
          <div className="kpi">
            <span className="lbl">Invoiced this FY</span>
            <b>{inr(rep.sales.total, 0)}</b>
          </div>
          <div className="kpi">
            <span className="lbl">Received this FY</span>
            <b>{inr(rep.cash.received, 0)}</b>
          </div>
        </div>
      )}
      <div className="ad-toolbar">
        <SearchBox value={q} onChange={(v) => (setQ(v), set({ page: 1 }))} placeholder="Number, customer, phone, project…" />
        <DateRange
          value={range}
          onChange={(r) => (setRange(r), set({ page: 1 }))}
          presets={[['all', 'All dates'], ['month', 'This month'], ['last_month', 'Last month'], ['quarter', 'This quarter'], ['fy', 'This financial year'], ['last_fy', 'Last financial year'], ['custom', 'Custom']]}
        />
      </div>
      <div className="chips-f" style={{ marginBottom: 14 }}>
        {PAYMENT_FILTERS.map(([k, l]) => (
          <button key={k} className={payment === k ? 'on' : ''} onClick={() => set({ payment: k })}>
            {l}
          </button>
        ))}
      </div>
      {isLoading ? (
        <Loading />
      ) : !data?.results.length ? (
        <Empty>{search || payment || range.preset !== 'all' ? 'No invoices match these filters.' : 'No invoices yet. Create one here, or from an accepted quotation.'}</Empty>
      ) : (
        <>
          <div className={`ad-table-wrap ${isFetching ? 'busy' : ''}`}>
            <table className="ad-table rtable">
              <thead>
                <tr>
                  <th>Invoice</th>
                  <th>Customer</th>
                  <th>Date</th>
                  <th>Due</th>
                  <th className="num">Total</th>
                  <th className="num">Balance</th>
                  <th>Status</th>
                </tr>
              </thead>
              <tbody>
                {data.results.map((i) => (
                  <tr key={i.id} className="click" onClick={() => nav(`/admin/accounts/invoices/${i.id}`)}>
                    <td data-l="Invoice">
                      <b>{i.number || 'Draft'}</b>
                      <div className="muted small clip">{i.title}</div>
                    </td>
                    <td data-l="Customer">{i.customer_name}</td>
                    <td data-l="Date" className="small">{formatDate(i.date)}</td>
                    <td data-l="Due" className="small">{i.due_date ? formatDate(i.due_date) : '—'}</td>
                    <td data-l="Total" className="num">{inr(i.total)}</td>
                    <td data-l="Balance" className="num">
                      <b>{i.status === 'ISSUED' ? inr(i.balance) : '—'}</b>
                    </td>
                    <td data-l="Status">
                      <Badge tone={PAY_TONE[i.payment_status]}>{i.payment_label}</Badge>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <Pager count={data.count} page={page} onPage={(p) => set({ page: p })} noun={['invoice', 'invoices']} />
        </>
      )}
    </>
  )
}
