import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { ArrowLeft, Ban, Copy, Download, Eye, Pencil, ReceiptIndianRupee, Send, Trash2 } from 'lucide-react'
import { useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'

import { api, apiErrorMessage } from '@/shared/api/client'
import { formatDate, formatDateTime, formatPhone } from '@/shared/format'

import { Badge, Btn, Empty, Field, Loading, Modal, useToast } from '../components/ui'
import { inr, rupeesInWords } from '../quotes/calc'
import { ReceiptForm } from './ReceiptsPage'
import { invoicePdf, PAY_TONE, receiptPdf } from './shared'

export default function InvoiceView() {
  const { iid } = useParams()
  const nav = useNavigate()
  const qc = useQueryClient()
  const toast = useToast()
  const [paying, setPaying] = useState(false)
  const [cancelling, setCancelling] = useState(false)
  const [reason, setReason] = useState('')
  const [reasonErr, setReasonErr] = useState('')
  const { data: inv, isLoading, isError } = useQuery({ queryKey: ['admin', 'invoice', iid], queryFn: () => api.get(`/invoices/${iid}/`).then((r) => r.data) })
  const refresh = (data) => {
    if (data) qc.setQueryData(['admin', 'invoice', iid], data)
    qc.invalidateQueries({ queryKey: ['admin'] })
  }
  const useAct = (fn, msg) =>
    useMutation({
      mutationFn: fn,
      onSuccess: (r) => (refresh(r?.data), msg && toast(typeof msg === 'function' ? msg(r?.data) : msg)),
      onError: (e) => toast(apiErrorMessage(e), 'bad'),
    })
  const issue = useAct(() => api.post(`/invoices/${iid}/issue/`), (d) => `Invoice ${d.number} issued`)
  const cancel = useAct(() => api.post(`/invoices/${iid}/cancel/`, { reason }), 'Invoice cancelled')
  const dup = useMutation({
    mutationFn: () => api.post(`/invoices/${iid}/duplicate/`).then((r) => r.data),
    onSuccess: (d) => (qc.invalidateQueries({ queryKey: ['admin'] }), toast('Copied to a new draft'), nav(`/admin/accounts/invoices/${d.id}/edit`)),
    onError: (e) => toast(apiErrorMessage(e), 'bad'),
  })
  const del = useMutation({
    mutationFn: () => api.delete(`/invoices/${iid}/`),
    onSuccess: () => (qc.invalidateQueries({ queryKey: ['admin'] }), toast('Draft deleted'), nav('/admin/accounts/invoices')),
    onError: (e) => toast(apiErrorMessage(e), 'bad'),
  })
  const pdf = (d) => invoicePdf(inv, d).catch((e) => toast(apiErrorMessage(e, 'Could not create the PDF.'), 'bad'))

  if (isLoading) return <Loading />
  if (isError || !inv) return <Empty>Invoice not found.</Empty>
  const draft = inv.status === 'DRAFT'
  const issued = inv.status === 'ISSUED'
  const rooms = [...new Set(inv.items.map((i) => i.room))]

  return (
    <div className="iv">
      <Link to="/admin/accounts/invoices" className="qe2-back muted small">
        <ArrowLeft size={14} /> All invoices
      </Link>
      <header className="iv-head">
        <div>
          <div className="qe2-kicker">
            <Badge tone={PAY_TONE[inv.payment_status]}>{inv.payment_label}</Badge>
            {inv.quotation_number && <span className="small muted">From quotation {inv.quotation_number}</span>}
          </div>
          <h1>{inv.number ? `Invoice ${inv.number}` : 'Draft invoice'}</h1>
          <p className="muted">
            {inv.customer_name} · {inv.title}
          </p>
        </div>
        <div className="abtns">
          {draft && (
            <>
              <Btn kind="pri" icon={Send} disabled={issue.isPending} onClick={() => window.confirm('Issue this invoice? It gets the next invoice number and can no longer be edited.') && issue.mutate()}>
                {issue.isPending ? 'Issuing…' : 'Issue invoice'}
              </Btn>
              <Btn icon={Pencil} onClick={() => nav(`/admin/accounts/invoices/${inv.id}/edit`)}>
                Edit
              </Btn>
            </>
          )}
          {issued && Number(inv.balance) > 0 && (
            <Btn kind="pri" icon={ReceiptIndianRupee} onClick={() => setPaying(true)}>
              Record payment
            </Btn>
          )}
          <Btn icon={Eye} onClick={() => pdf(false)}>
            PDF
          </Btn>
          <Btn icon={Download} onClick={() => pdf(true)} aria-label="Download PDF" title="Download PDF" />
          {!draft && (
            <Btn icon={Copy} disabled={dup.isPending} onClick={() => dup.mutate()}>
              Copy to new draft
            </Btn>
          )}
          {issued && !inv.receipts.length && (
            <Btn kind="danger" icon={Ban} onClick={() => setCancelling(true)}>
              Cancel invoice
            </Btn>
          )}
          {draft && <Btn kind="danger" icon={Trash2} onClick={() => window.confirm('Delete this draft?') && del.mutate()} aria-label="Delete draft" title="Delete draft" />}
        </div>
      </header>

      {inv.status === 'CANCELLED' && (
        <div className="qe-warn">
          Cancelled {formatDateTime(inv.cancelled_at)} — {inv.cancel_reason}. The number stays in your records; use <b>Copy to new draft</b> to re-issue a corrected invoice.
        </div>
      )}
      {draft && <div className="qe-warn">This is a draft — it has no invoice number yet and isn’t counted in your accounts until you issue it.</div>}

      <div className="iv-grid">
        <div>
          <div className="ad-card">
            <div className="iv-parties">
              <div>
                <span className="iv-lbl">Bill to</span>
                <b>{inv.customer_name}</b>
                {inv.customer_phone && <div>{formatPhone(inv.customer_phone)}</div>}
                {inv.customer_email && <div>{inv.customer_email}</div>}
                {inv.customer_gstin && <div className="muted small">GSTIN {inv.customer_gstin}</div>}
                {inv.lead && (
                  <Link className="small" to={`/admin/leads/${inv.lead}`}>
                    Open client →
                  </Link>
                )}
              </div>
              <div>
                <span className="iv-lbl">Project</span>
                <b>{inv.title}</b>
                {inv.site_address && <div className="small">{inv.site_address}</div>}
              </div>
              <div>
                <span className="iv-lbl">Dates</span>
                <div>Invoice: {formatDate(inv.date)}</div>
                <div>Due: {inv.due_date ? formatDate(inv.due_date) : '—'}</div>
              </div>
            </div>
          </div>
          <div className="ad-card">
            <h2>Items</h2>
            <div className="ad-scroll-x">
              <table className="ad-table iv-items">
                <thead>
                  <tr>
                    <th>Item</th>
                    <th className="num">Qty</th>
                    <th className="num">Rate</th>
                    <th className="num">GST</th>
                    <th className="num">Amount</th>
                  </tr>
                </thead>
                <tbody>
                  {rooms.map((room) => [
                    room && rooms.length > 1 ? (
                      <tr key={`r-${room}`} className="iv-room">
                        <td colSpan={5}>{room}</td>
                      </tr>
                    ) : null,
                    ...inv.items
                      .filter((i) => i.room === room)
                      .map((i) => (
                        <tr key={i.id}>
                          <td>
                            <b>{i.description}</b>
                            {i.specification && <div className="muted small">{i.specification}</div>}
                          </td>
                          <td className="num small">
                            {Number(i.quantity)} {i.unit}
                          </td>
                          <td className="num small">{inr(i.rate)}</td>
                          <td className="num small">{Number(i.tax_rate)}%</td>
                          <td className="num">
                            <b>{inr(i.amount)}</b>
                          </td>
                        </tr>
                      )),
                  ])}
                </tbody>
              </table>
            </div>
          </div>
        </div>
        <aside>
          <div className="ad-card qe2-sum">
            <span className="qe2-sumlbl">Invoice total</span>
            <b className="qe2-grand">{inr(inv.total)}</b>
            <p className="muted small">{rupeesInWords(inv.total)}</p>
            <dl>
              <dt>Subtotal</dt>
              <dd>{inr(inv.subtotal)}</dd>
              {Number(inv.discount_total) > 0 && (
                <>
                  <dt>Discount</dt>
                  <dd>– {inr(inv.discount_total)}</dd>
                </>
              )}
              <dt>Taxable value</dt>
              <dd>{inr(inv.taxable_total)}</dd>
              {Number(inv.cgst_total) > 0 && (
                <>
                  <dt>CGST</dt>
                  <dd>{inr(inv.cgst_total)}</dd>
                  <dt>SGST</dt>
                  <dd>{inr(inv.sgst_total)}</dd>
                </>
              )}
              {Number(inv.igst_total) > 0 && (
                <>
                  <dt>IGST</dt>
                  <dd>{inr(inv.igst_total)}</dd>
                </>
              )}
              {issued && (
                <>
                  <dt>Paid</dt>
                  <dd>{inr(inv.amount_paid)}</dd>
                  <dt>
                    <b>Balance due</b>
                  </dt>
                  <dd>
                    <b>{inr(inv.balance)}</b>
                  </dd>
                </>
              )}
            </dl>
          </div>
          {!draft && (
            <div className="ad-card">
              <h2>Payments</h2>
              {inv.receipts.length ? (
                inv.receipts.map((r) => (
                  <div key={r.id} className="iv-pay">
                    <div>
                      <b>{inr(r.amount)}</b>
                      <div className="muted small">
                        {formatDate(r.date)} · {r.mode_label}
                        {r.reference ? ` · ${r.reference}` : ''}
                      </div>
                    </div>
                    <button type="button" className="link small" onClick={() => receiptPdf(r).catch((e) => toast(apiErrorMessage(e), 'bad'))}>
                      {r.number}
                    </button>
                  </div>
                ))
              ) : (
                <p className="muted small">No payments yet.</p>
              )}
            </div>
          )}
        </aside>
      </div>

      {paying && (
        <ReceiptForm
          initial={{ invoice: inv.id, lead: inv.lead, lead_name: inv.customer_name, lead_phone: inv.customer_phone, customer_name: inv.customer_name, amount: inv.balance }}
          onClose={() => setPaying(false)}
          onSaved={() => qc.invalidateQueries({ queryKey: ['admin', 'invoice', iid] })}
        />
      )}
      {cancelling && (
        <Modal
          title={`Cancel invoice ${inv.number}?`}
          onClose={() => setCancelling(false)}
          footer={
            <>
              <Btn onClick={() => setCancelling(false)}>Keep it</Btn>
              <Btn
                kind="danger"
                disabled={cancel.isPending}
                onClick={() => {
                  if (!reason.trim()) return setReasonErr('Say why it’s being cancelled — it’s kept with the record.')
                  cancel.mutate(undefined, { onSuccess: () => setCancelling(false) })
                }}
              >
                Cancel invoice
              </Btn>
            </>
          }
        >
          <p className="muted small" style={{ marginBottom: 12 }}>
            The number stays used (GST numbering can’t have gaps). Afterwards you can copy it to a new draft to issue a corrected invoice.
          </p>
          <Field label="Reason *" error={reasonErr}>
            <input maxLength={200} value={reason} onChange={(e) => (setReason(e.target.value), setReasonErr(''))} placeholder="e.g. Wrong GST rate on wardrobes" />
          </Field>
        </Modal>
      )}
    </div>
  )
}
