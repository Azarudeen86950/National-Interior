import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Download, Eye, Pencil, Plus, Trash2 } from 'lucide-react'
import { useEffect, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'

import { api, apiErrorMessage } from '@/shared/api/client'
import { formatDate } from '@/shared/format'
import { decimals, maxLen, name, number, required, useValidation } from '@/shared/validate'

import { DateRange, LeadPicker, Pager, PAGE_SIZE, useDebounced, useRange } from '../components/kit'
import { Btn, Drawer, Empty, Field, Loading, PageHead, SearchBox, useToast } from '../components/ui'
import { inr } from '../quotes/calc'
import { billingOptions, receiptPdf } from './shared'

const today = () => new Date().toLocaleDateString('en-CA')
const RULES = {
  date: [required('Pick the date the money was received.'), (v) => (v && v > today() ? 'The date can’t be in the future.' : '')],
  amount: [required('Enter the amount received.'), number({ min: 0.01, max: 999999999999, label: 'an amount' }), decimals(2)],
  customer_name: [name, maxLen(160)],
  reference: [maxLen(80), (v) => (!v || /^[\w\-/ .#]{1,80}$/.test(v) ? '' : 'Use letters, numbers, spaces and - / . # only.')],
  notes: [maxLen(300)],
}

/** Record (or edit) a payment. `initial` may carry {invoice, lead, ...} to prefill from an invoice or a client. */
export function ReceiptForm({ initial = {}, onClose, onSaved }) {
  const qc = useQueryClient()
  const toast = useToast()
  const { data: opts } = useQuery(billingOptions)
  const editing = !!initial.id
  const [f, setF] = useState({ date: today(), amount: '', mode: 'UPI', reference: '', notes: '', customer_name: '', invoice: null, ...initial })
  const [client, setClient] = useState(initial.lead ? { id: initial.lead, name: initial.lead_name || initial.customer_name, phone: initial.lead_phone || '' } : null)
  const v = useValidation(RULES)
  const put = (k, val) => {
    setF((x) => ({ ...x, [k]: val }))
    v.clear(k)
  }
  const { data: open } = useQuery({
    queryKey: ['admin', 'invoices', 'open-for', client?.id],
    queryFn: () => api.get('/invoices/', { params: { lead: client.id, payment: 'DUE', page_size: 50 } }).then((r) => r.data.results),
    enabled: !!client,
  })
  const invoices = open || []
  const chosen = invoices.find((i) => i.id === Number(f.invoice))
  // Picking an invoice pre-fills the balance due.
  useEffect(() => {
    if (chosen && !editing && !f.amount) put('amount', chosen.balance)
  }, [chosen?.id]) // eslint-disable-line react-hooks/exhaustive-deps

  const save = useMutation({
    mutationFn: () => {
      const body = {
        date: f.date,
        amount: f.amount,
        mode: f.mode,
        reference: f.reference.trim(),
        notes: f.notes.trim(),
        lead: client?.id ?? null,
        invoice: f.invoice ? Number(f.invoice) : null,
        customer_name: client ? '' : f.customer_name.trim(),
      }
      return (editing ? api.patch(`/receipts/${initial.id}/`, body) : api.post('/receipts/', body)).then((r) => r.data)
    },
    onSuccess: (r) => {
      qc.invalidateQueries({ queryKey: ['admin'] })
      toast(`${editing ? 'Updated' : 'Recorded'} ${inr(r.amount)} — receipt ${r.number}`)
      onSaved?.(r)
      onClose()
    },
    onError: (e) => v.fromServer(e) || toast(apiErrorMessage(e), 'bad'),
  })
  const submit = () => {
    const extra = {}
    if (!client && !f.customer_name.trim()) extra.customer_name = 'Pick a client, or type who paid.'
    if (chosen && Number(f.amount) > Number(chosen.balance) + (editing ? Number(initial.amount) : 0)) extra.amount = `Only ${inr(chosen.balance)} is still due on ${chosen.number}.`
    if (v.check(f, extra)) save.mutate()
  }

  return (
    <Drawer
      title={editing ? `Edit receipt ${initial.number}` : 'Record a payment'}
      onClose={onClose}
      footer={
        <>
          <Btn onClick={onClose}>Cancel</Btn>
          <Btn kind="pri" disabled={save.isPending} onClick={submit}>
            {save.isPending ? 'Saving…' : editing ? 'Save' : 'Record payment'}
          </Btn>
        </>
      }
    >
      <form className="ad-form" noValidate onSubmit={(e) => (e.preventDefault(), submit())}>
        <Field label="Client" hint="The receipt is added to this client’s ledger." error={v.errors.lead}>
          <LeadPicker value={client} onChange={(c) => (setClient(c), put('invoice', null))} clientsOnly={false} disabled={editing && !!initial.invoice} />
        </Field>
        {!client && (
          <Field label="Received from *" hint="Only if the payer isn’t in your leads." error={v.errors.customer_name}>
            <input maxLength={160} value={f.customer_name} onChange={(e) => put('customer_name', e.target.value)} />
          </Field>
        )}
        {client && (
          <Field label="Against invoice" hint={invoices.length ? 'Leave as advance if no invoice has been issued yet.' : 'No unpaid invoices — this will be saved as an advance.'} error={v.errors.invoice}>
            <select value={f.invoice ?? ''} onChange={(e) => put('invoice', e.target.value || null)}>
              <option value="">Advance / on account (no invoice)</option>
              {invoices.map((i) => (
                <option key={i.id} value={i.id}>
                  {i.number} — {i.title} · {inr(i.balance)} due
                </option>
              ))}
              {editing && initial.invoice && !invoices.some((i) => i.id === initial.invoice) && <option value={initial.invoice}>{initial.invoice_number}</option>}
            </select>
          </Field>
        )}
        <div className="ad-row2">
          <Field label="Amount (₹) *" error={v.errors.amount}>
            <input type="number" inputMode="decimal" min="0.01" step="0.01" value={f.amount} onChange={(e) => put('amount', e.target.value)} />
          </Field>
          <Field label="Date *" error={v.errors.date}>
            <input type="date" max={today()} value={f.date} onChange={(e) => put('date', e.target.value)} />
          </Field>
        </div>
        <Field label="Paid by">
          <div className="qchips">
            {(opts?.payment_modes || []).map(([k, l]) => (
              <button type="button" key={k} className={f.mode === k ? 'on' : ''} onClick={() => put('mode', k)}>
                {l}
              </button>
            ))}
          </div>
        </Field>
        <Field label="Reference" hint="UTR / transaction id / cheque number" error={v.errors.reference}>
          <input maxLength={80} value={f.reference} onChange={(e) => put('reference', e.target.value)} />
        </Field>
        <Field label="Note" error={v.errors.notes}>
          <input maxLength={300} value={f.notes} onChange={(e) => put('notes', e.target.value)} />
        </Field>
      </form>
    </Drawer>
  )
}

export default function ReceiptsPage() {
  const qc = useQueryClient()
  const toast = useToast()
  const [params, setParams] = useSearchParams()
  const [q, setQ] = useState('')
  const search = useDebounced(q)
  const [range, setRange] = useRange('fy')
  const [mode, setMode] = useState('')
  const [form, setForm] = useState(params.get('new') ? {} : null)
  const page = Number(params.get('page') || 1)
  const setPage = (p) => setParams(p > 1 ? { page: p } : {}, { replace: true })
  const { data: opts } = useQuery(billingOptions)
  const filters = { search: search || undefined, mode: mode || undefined, from: range.from, to: range.to }
  const { data, isLoading } = useQuery({
    queryKey: ['admin', 'receipts', { ...filters, page }],
    queryFn: () => api.get('/receipts/', { params: { ...filters, page, page_size: PAGE_SIZE } }).then((r) => r.data),
    placeholderData: (p) => p,
  })
  const { data: rep } = useQuery({
    queryKey: ['admin', 'billing-summary', range.from, range.to],
    queryFn: () => api.get('/billing/reports/', { params: { from: range.from, to: range.to } }).then((r) => r.data),
  })
  const del = useMutation({
    mutationFn: (r) => api.delete(`/receipts/${r.id}/`),
    onSuccess: () => (qc.invalidateQueries({ queryKey: ['admin'] }), toast('Receipt deleted')),
    onError: (e) => toast(apiErrorMessage(e), 'bad'),
  })
  const pdf = (r, d) => receiptPdf(r, d).catch((e) => toast(apiErrorMessage(e, 'Could not create the PDF.'), 'bad'))

  return (
    <>
      <PageHead title="Receipts" sub="Every payment received — against an invoice, or as an advance.">
        <Btn kind="pri" icon={Plus} onClick={() => setForm({})}>
          Record payment
        </Btn>
      </PageHead>
      {rep && (
        <div className="ad-grid ad-g3" style={{ marginBottom: 16 }}>
          <div className="kpi">
            <span className="lbl">Received in this period</span>
            <b>{inr(rep.cash.received, 0)}</b>
          </div>
          <div className="kpi">
            <span className="lbl">Advances not yet invoiced</span>
            <b>{inr(rep.advances, 0)}</b>
          </div>
          <div className="kpi">
            <span className="lbl">Still to collect</span>
            <b>{inr(rep.outstanding.total, 0)}</b>
          </div>
        </div>
      )}
      <div className="ad-toolbar">
        <SearchBox value={q} onChange={(v) => (setQ(v), setPage(1))} placeholder="Receipt, customer, invoice, UTR…" />
        <select className="ad-input" style={{ width: 'auto' }} value={mode} onChange={(e) => (setMode(e.target.value), setPage(1))} aria-label="Payment mode">
          <option value="">All modes</option>
          {(opts?.payment_modes || []).map(([k, l]) => (
            <option key={k} value={k}>
              {l}
            </option>
          ))}
        </select>
        <DateRange value={range} onChange={(r) => (setRange(r), setPage(1))} />
      </div>
      {isLoading ? (
        <Loading />
      ) : !data?.results.length ? (
        <Empty>No payments recorded in this period.</Empty>
      ) : (
        <>
          <div className="ad-table-wrap">
            <table className="ad-table rtable">
              <thead>
                <tr>
                  <th>Receipt</th>
                  <th>Date</th>
                  <th>Received from</th>
                  <th>Towards</th>
                  <th>Mode</th>
                  <th className="num">Amount</th>
                  <th />
                </tr>
              </thead>
              <tbody>
                {data.results.map((r) => (
                  <tr key={r.id}>
                    <td data-l="Receipt">
                      <b>{r.number}</b>
                    </td>
                    <td data-l="Date" className="small">{formatDate(r.date)}</td>
                    <td data-l="From">{r.lead ? <Link to={`/admin/leads/${r.lead}`}>{r.customer_name}</Link> : r.customer_name}</td>
                    <td data-l="Towards" className="small">
                      {r.invoice ? <Link to={`/admin/accounts/invoices/${r.invoice}`}>{r.invoice_number}</Link> : <span className="muted">Advance</span>}
                    </td>
                    <td data-l="Mode" className="small">
                      {r.mode_label}
                      {r.reference && <div className="muted clip">{r.reference}</div>}
                    </td>
                    <td data-l="Amount" className="num">
                      <b>{inr(r.amount)}</b>
                    </td>
                    <td className="acts">
                      <Btn size="sm" kind="ghost" icon={Eye} title="View PDF" aria-label={`View receipt ${r.number}`} onClick={() => pdf(r)} />
                      <Btn size="sm" kind="ghost" icon={Download} title="Download PDF" aria-label={`Download receipt ${r.number}`} onClick={() => pdf(r, true)} />
                      <Btn size="sm" kind="ghost" icon={Pencil} title="Edit" aria-label={`Edit receipt ${r.number}`} onClick={() => setForm(r)} />
                      <Btn size="sm" kind="ghost" icon={Trash2} title="Delete" aria-label={`Delete receipt ${r.number}`} onClick={() => window.confirm(`Delete receipt ${r.number} for ${inr(r.amount)}? The invoice balance goes back up.`) && del.mutate(r)} />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <Pager count={data.count} page={page} onPage={setPage} noun={['receipt', 'receipts']} />
        </>
      )}
      {form && <ReceiptForm initial={form} onClose={() => setForm(null)} />}
    </>
  )
}
