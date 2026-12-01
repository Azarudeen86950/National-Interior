import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Paperclip, Pencil, Plus, Trash2 } from 'lucide-react'
import { useState } from 'react'
import { useSearchParams } from 'react-router-dom'

import { api, apiErrorMessage, toFormData } from '@/shared/api/client'
import { formatDate } from '@/shared/format'
import { decimals, gstin, isHeic, maxLen, number, required, useValidation } from '@/shared/validate'

import { DateRange, LeadPicker, Pager, PAGE_SIZE, useDebounced, useRange } from '../components/kit'
import { Btn, Drawer, Empty, Field, Loading, PageHead, SearchBox, useToast } from '../components/ui'
import { inr } from '../quotes/calc'
import { billingOptions } from './shared'

const today = () => new Date().toLocaleDateString('en-CA')
const BILL_TYPES = ['application/pdf', 'image/jpeg', 'image/png', 'image/webp', 'image/heic', 'image/heif']
const RULES = {
  date: [required('Pick the date of the bill.'), (v) => (v && v > today() ? 'The date can’t be in the future.' : '')],
  description: [required('Say what it was for.'), maxLen(300)],
  vendor: [maxLen(160)],
  vendor_gstin: [gstin],
  amount: [required('Enter the amount before GST.'), number({ min: 0.01, max: 999999999999, label: 'an amount' }), decimals(2)],
  gst_amount: [number({ min: 0, label: 'an amount' }), decimals(2), (v, all) => (Number(v || 0) > Number(all.amount || 0) * 0.28 + 1 ? 'GST can’t be more than 28% of the amount.' : '')],
  reference: [maxLen(80)],
  notes: [maxLen(300)],
}

function ExpenseForm({ initial, onClose }) {
  const qc = useQueryClient()
  const toast = useToast()
  const { data: opts } = useQuery(billingOptions)
  const editing = !!initial?.id
  const [f, setF] = useState({ date: today(), category: 'MATERIAL', vendor: '', vendor_gstin: '', description: '', amount: '', gst_amount: '0', mode: 'UPI', reference: '', notes: '', bill: null, ...initial })
  const [project, setProject] = useState(initial?.lead ? { id: initial.lead, name: initial.lead_name } : null)
  const [billErr, setBillErr] = useState('')
  const v = useValidation(RULES)
  const put = (k, val) => {
    setF((x) => ({ ...x, [k]: val }))
    v.clear(k)
  }
  const gstPreset = (rate) => f.amount && put('gst_amount', (Math.round(Number(f.amount) * rate) / 100).toFixed(2))
  const save = useMutation({
    mutationFn: () => {
      const body = {
        date: f.date,
        category: f.category,
        vendor: f.vendor.trim(),
        vendor_gstin: f.vendor_gstin.trim().toUpperCase(),
        description: f.description.trim(),
        amount: f.amount,
        gst_amount: f.gst_amount || 0,
        mode: f.mode,
        reference: f.reference.trim(),
        notes: f.notes.trim(),
        lead: project?.id ?? '',
      }
      if (f.bill instanceof File) body.bill = f.bill
      else if (editing && f.bill === null && initial.bill) body.bill = ''
      const data = f.bill instanceof File || body.bill === '' ? toFormData(body) : { ...body, lead: project?.id ?? null }
      return (editing ? api.patch(`/expenses/${initial.id}/`, data) : api.post('/expenses/', data)).then((r) => r.data)
    },
    onSuccess: (e) => {
      qc.invalidateQueries({ queryKey: ['admin'] })
      toast(`${editing ? 'Updated' : 'Added'} ${inr(e.total)} — ${e.category_label}`)
      onClose()
    },
    onError: (e) => v.fromServer(e) || toast(apiErrorMessage(e), 'bad'),
  })
  const total = Number(f.amount || 0) + Number(f.gst_amount || 0)

  return (
    <Drawer
      title={editing ? 'Edit expense' : 'Add an expense'}
      onClose={onClose}
      footer={
        <>
          <Btn onClick={onClose}>Cancel</Btn>
          <Btn kind="pri" disabled={save.isPending} onClick={() => v.check(f) && !billErr && save.mutate()}>
            {save.isPending ? 'Saving…' : 'Save'}
          </Btn>
        </>
      }
    >
      <form className="ad-form" noValidate onSubmit={(e) => (e.preventDefault(), v.check(f) && save.mutate())}>
        <div className="ad-row2">
          <Field label="Date *" error={v.errors.date}>
            <input type="date" max={today()} value={f.date} onChange={(e) => put('date', e.target.value)} />
          </Field>
          <Field label="Category">
            <select value={f.category} onChange={(e) => put('category', e.target.value)}>
              {(opts?.expense_categories || []).map(([k, l]) => (
                <option key={k} value={k}>
                  {l}
                </option>
              ))}
            </select>
          </Field>
        </div>
        <Field label="What was it for? *" error={v.errors.description}>
          <input maxLength={300} value={f.description} onChange={(e) => put('description', e.target.value)} placeholder="e.g. 20 UPVC boards, 18 mm" />
        </Field>
        <div className="ad-row2">
          <Field label="Paid to (vendor)" error={v.errors.vendor}>
            <input maxLength={160} value={f.vendor} onChange={(e) => put('vendor', e.target.value)} />
          </Field>
          <Field label="Vendor GSTIN" hint="To claim the GST back." error={v.errors.vendor_gstin}>
            <input maxLength={15} value={f.vendor_gstin} onChange={(e) => put('vendor_gstin', e.target.value.toUpperCase().replace(/\s/g, ''))} placeholder="33ABCDE1234F1Z5" />
          </Field>
        </div>
        <div className="ad-row2">
          <Field label="Amount before GST (₹) *" error={v.errors.amount}>
            <input type="number" inputMode="decimal" min="0.01" step="0.01" value={f.amount} onChange={(e) => put('amount', e.target.value)} />
          </Field>
          <Field label="GST paid (₹)" error={v.errors.gst_amount}>
            <input type="number" inputMode="decimal" min="0" step="0.01" value={f.gst_amount} onChange={(e) => put('gst_amount', e.target.value)} />
          </Field>
        </div>
        <div className="qchips" aria-label="Fill GST at a rate">
          {[0, 5, 12, 18, 28].map((r) => (
            <button type="button" key={r} onClick={() => gstPreset(r)} disabled={!f.amount}>
              GST {r}%
            </button>
          ))}
          <span className="muted small" style={{ alignSelf: 'center', marginLeft: 'auto' }}>
            Total <b>{inr(total)}</b>
          </span>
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
        <Field label="Reference" hint="Bill number, UTR or cheque number" error={v.errors.reference}>
          <input maxLength={80} value={f.reference} onChange={(e) => put('reference', e.target.value)} />
        </Field>
        <Field label="For a client’s project (optional)" hint="Shows up when you look at that project’s costs.">
          <LeadPicker value={project} onChange={setProject} placeholder="Search a client…" />
        </Field>
        <Field label="Bill / receipt (PDF or photo, up to 8 MB)" error={billErr}>
          <div className="bill-in">
            {f.bill && !(f.bill instanceof File) ? (
              <a href={f.bill} target="_blank" rel="noopener noreferrer" className="small">
                <Paperclip size={13} /> View attached bill
              </a>
            ) : f.bill instanceof File ? (
              <span className="small">
                <Paperclip size={13} /> {f.bill.name}
              </span>
            ) : null}
            <input
              type="file"
              accept=".pdf,image/jpeg,image/png,image/webp,image/heic,image/heif,.heic,.heif"
              onChange={(e) => {
                const file = e.target.files?.[0]
                if (!file) return
                if (!BILL_TYPES.includes(file.type) && !isHeic(file)) return setBillErr('Use a PDF, JPG, PNG, WebP or HEIC file.')
                if (file.size > 8 * 1024 * 1024) return setBillErr(`That file is ${(file.size / 1048576).toFixed(1)} MB — bills must be under 8 MB.`)
                setBillErr('')
                put('bill', file)
              }}
            />
            {f.bill && (
              <button type="button" className="link small" onClick={() => put('bill', null)}>
                Remove
              </button>
            )}
          </div>
        </Field>
        <Field label="Note" error={v.errors.notes}>
          <input maxLength={300} value={f.notes} onChange={(e) => put('notes', e.target.value)} />
        </Field>
      </form>
    </Drawer>
  )
}

export default function ExpensesPage() {
  const qc = useQueryClient()
  const toast = useToast()
  const [params, setParams] = useSearchParams()
  const [q, setQ] = useState('')
  const search = useDebounced(q)
  const [range, setRange] = useRange('month')
  const [category, setCategory] = useState('')
  const [form, setForm] = useState(null)
  const page = Number(params.get('page') || 1)
  const setPage = (p) => setParams(p > 1 ? { page: p } : {}, { replace: true })
  const { data: opts } = useQuery(billingOptions)
  const filters = { search: search || undefined, category: category || undefined, from: range.from, to: range.to }
  const { data, isLoading } = useQuery({
    queryKey: ['admin', 'expenses', { ...filters, page }],
    queryFn: () => api.get('/expenses/', { params: { ...filters, page, page_size: PAGE_SIZE } }).then((r) => r.data),
    placeholderData: (p) => p,
  })
  const { data: rep } = useQuery({
    queryKey: ['admin', 'billing-summary', range.from, range.to],
    queryFn: () => api.get('/billing/reports/', { params: { from: range.from, to: range.to } }).then((r) => r.data),
  })
  const del = useMutation({
    mutationFn: (e) => api.delete(`/expenses/${e.id}/`),
    onSuccess: () => (qc.invalidateQueries({ queryKey: ['admin'] }), toast('Expense deleted')),
    onError: (e) => toast(apiErrorMessage(e), 'bad'),
  })
  const spent = rep ? rep.expenses_by_category.reduce((s, c) => s + Number(c.total), 0) : 0
  const gst = rep ? rep.expenses_by_category.reduce((s, c) => s + Number(c.gst), 0) : 0
  const top = rep?.expenses_by_category[0]

  return (
    <>
      <PageHead title="Expenses" sub="Materials, labour, rent and everything else the business pays for.">
        <Btn kind="pri" icon={Plus} onClick={() => setForm({})}>
          Add expense
        </Btn>
      </PageHead>
      {rep && (
        <div className="ad-grid ad-g3" style={{ marginBottom: 16 }}>
          <div className="kpi">
            <span className="lbl">Spent in this period</span>
            <b>{inr(spent, 0)}</b>
          </div>
          <div className="kpi">
            <span className="lbl">GST paid (claimable)</span>
            <b>{inr(gst, 0)}</b>
          </div>
          <div className="kpi">
            <span className="lbl">Biggest category</span>
            <b className="kpi-txt">{top ? top.label : '—'}</b>
            {top && <span className="muted small">{inr(top.total, 0)}</span>}
          </div>
        </div>
      )}
      <div className="ad-toolbar">
        <SearchBox value={q} onChange={(val) => (setQ(val), setPage(1))} placeholder="Description, vendor, reference…" />
        <select className="ad-input" style={{ width: 'auto' }} value={category} onChange={(e) => (setCategory(e.target.value), setPage(1))} aria-label="Category">
          <option value="">All categories</option>
          {(opts?.expense_categories || []).map(([k, l]) => (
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
        <Empty>No expenses in this period. Add bills as you pay them, so Reports can show your profit and GST.</Empty>
      ) : (
        <>
          <div className="ad-table-wrap">
            <table className="ad-table rtable">
              <thead>
                <tr>
                  <th>Date</th>
                  <th>Description</th>
                  <th>Category</th>
                  <th>Paid to</th>
                  <th className="num">Amount</th>
                  <th className="num">GST</th>
                  <th className="num">Total</th>
                  <th />
                </tr>
              </thead>
              <tbody>
                {data.results.map((e) => (
                  <tr key={e.id}>
                    <td data-l="Date" className="small">{formatDate(e.date)}</td>
                    <td data-l="For">
                      <b>{e.description}</b>
                      {(e.lead_name || e.bill) && (
                        <div className="muted small">
                          {e.lead_name && `Project: ${e.lead_name}`}
                          {e.bill && (
                            <a href={e.bill} target="_blank" rel="noopener noreferrer" style={{ marginLeft: e.lead_name ? 8 : 0 }}>
                              <Paperclip size={12} /> bill
                            </a>
                          )}
                        </div>
                      )}
                    </td>
                    <td data-l="Category" className="small">{e.category_label}</td>
                    <td data-l="Paid to" className="small">
                      {e.vendor || '—'}
                      <div className="muted">{e.mode_label}</div>
                    </td>
                    <td data-l="Amount" className="num small">{inr(e.amount)}</td>
                    <td data-l="GST" className="num small">{Number(e.gst_amount) ? inr(e.gst_amount) : '—'}</td>
                    <td data-l="Total" className="num">
                      <b>{inr(e.total)}</b>
                    </td>
                    <td className="acts">
                      <Btn size="sm" kind="ghost" icon={Pencil} title="Edit" aria-label="Edit expense" onClick={() => setForm(e)} />
                      <Btn size="sm" kind="ghost" icon={Trash2} title="Delete" aria-label="Delete expense" onClick={() => window.confirm(`Delete “${e.description}” (${inr(e.total)})?`) && del.mutate(e)} />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <Pager count={data.count} page={page} onPage={setPage} noun={['expense', 'expenses']} />
        </>
      )}
      {form && <ExpenseForm initial={form} onClose={() => setForm(null)} />}
    </>
  )
}
