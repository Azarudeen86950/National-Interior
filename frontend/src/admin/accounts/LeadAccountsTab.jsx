import { useQuery } from '@tanstack/react-query'
import { FilePlus2, ReceiptIndianRupee } from 'lucide-react'
import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'

import { api } from '@/shared/api/client'
import { formatDate } from '@/shared/format'

import { Badge, Btn, Loading } from '../components/ui'
import { inr } from '../quotes/calc'
import { ReceiptForm } from './ReceiptsPage'
import { PAY_TONE } from './shared'

/** The Accounts tab on a lead: their invoices, payments and balance. */
export default function LeadAccountsTab({ lead }) {
  const nav = useNavigate()
  const [paying, setPaying] = useState(false)
  const { data: invoices } = useQuery({
    queryKey: ['admin', 'invoices', { lead: lead.id }],
    queryFn: () => api.get('/invoices/', { params: { lead: lead.id, page_size: 100 } }).then((r) => r.data.results),
  })
  const { data: receipts } = useQuery({
    queryKey: ['admin', 'receipts', { lead: lead.id }],
    queryFn: () => api.get('/receipts/', { params: { lead: lead.id, page_size: 100 } }).then((r) => r.data.results),
  })
  if (!invoices || !receipts) return <Loading />
  const issued = invoices.filter((i) => i.status === 'ISSUED')
  const billed = issued.reduce((s, i) => s + Number(i.total), 0)
  const paid = receipts.reduce((s, r) => s + Number(r.amount), 0)
  const due = issued.reduce((s, i) => s + Number(i.balance), 0)

  return (
    <div>
      <div className="ad-card qtab-head">
        <div>
          <h2>Accounts for {lead.name}</h2>
          <p className="muted small">
            Invoices and payments for this client. <Link to="/admin/accounts/ledger">Open the ledger</Link> for a dated statement.
          </p>
        </div>
        <div className="abtns">
          <Btn icon={ReceiptIndianRupee} onClick={() => setPaying(true)}>
            Record payment
          </Btn>
          <Btn kind="pri" icon={FilePlus2} onClick={() => nav(`/admin/accounts/invoices/new?lead=${lead.id}`)}>
            New invoice
          </Btn>
        </div>
      </div>
      <div className="ad-grid ad-g3" style={{ marginBottom: 16 }}>
        <div className="kpi">
          <span className="lbl">Billed</span>
          <b>{inr(billed, 0)}</b>
        </div>
        <div className="kpi">
          <span className="lbl">Paid</span>
          <b>{inr(paid, 0)}</b>
        </div>
        <div className={`kpi ${due > 0 ? 'alert-soft' : ''}`}>
          <span className="lbl">Balance due</span>
          <b>{inr(due, 0)}</b>
        </div>
      </div>
      <div className="ad-split eq">
        <div className="ad-card">
          <h2>Invoices</h2>
          {invoices.length ? (
            invoices.map((i) => (
              <Link key={i.id} to={`/admin/accounts/invoices/${i.id}`} className="la-row">
                <span>
                  <b>{i.number || 'Draft'}</b>
                  <span className="muted small"> · {formatDate(i.date)}</span>
                  <div className="muted small clip">{i.title}</div>
                </span>
                <span className="la-r">
                  <b>{inr(i.total)}</b>
                  <Badge tone={PAY_TONE[i.payment_status]}>{i.payment_label}</Badge>
                </span>
              </Link>
            ))
          ) : (
            <p className="muted small">No invoices yet.</p>
          )}
        </div>
        <div className="ad-card">
          <h2>Payments</h2>
          {receipts.length ? (
            receipts.map((r) => (
              <div key={r.id} className="la-row">
                <span>
                  <b>{r.number}</b>
                  <span className="muted small"> · {formatDate(r.date)}</span>
                  <div className="muted small">
                    {r.mode_label} · {r.invoice_number || 'advance'}
                  </div>
                </span>
                <span className="la-r">
                  <b>{inr(r.amount)}</b>
                </span>
              </div>
            ))
          ) : (
            <p className="muted small">No payments yet.</p>
          )}
        </div>
      </div>
      {paying && <ReceiptForm initial={{ lead: lead.id, lead_name: lead.name, lead_phone: lead.phone }} onClose={() => setPaying(false)} />}
    </div>
  )
}
