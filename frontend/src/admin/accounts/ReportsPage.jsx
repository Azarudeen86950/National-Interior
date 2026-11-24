import { useQuery } from '@tanstack/react-query'
import { Download, Printer } from 'lucide-react'
import { Link } from 'react-router-dom'

import { api } from '@/shared/api/client'
import { formatDate } from '@/shared/format'

import { DateRange, useRange } from '../components/kit'
import { Btn, Loading, PageHead } from '../components/ui'
import { inr } from '../quotes/calc'

function Rows({ rows, total }) {
  return (
    <dl className="rp-dl">
      {rows.map(([k, v, strong]) => (
        <div key={k} className={strong ? 'strong' : ''}>
          <dt>{k}</dt>
          <dd>{inr(v)}</dd>
        </div>
      ))}
      {total && (
        <div className="total">
          <dt>{total[0]}</dt>
          <dd>{inr(total[1])}</dd>
        </div>
      )}
    </dl>
  )
}

function Table({ head, rows, empty }) {
  if (!rows.length) return <p className="muted small">{empty}</p>
  return (
    <div className="ad-scroll-x">
      <table className="ad-table rp-table">
        <thead>
          <tr>
            {head.map((h, i) => (
              <th key={h} className={i ? 'num' : ''}>
                {h}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((r, i) => (
            <tr key={i}>
              {r.map((c, j) => (
                <td key={j} className={j ? 'num' : ''}>
                  {c}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}

const csvCell = (v) => `"${String(v ?? '').replaceAll('"', '""')}"`

function downloadCsv(r) {
  const lines = [
    ['National Interior — accounts report', `${r.from} to ${r.to}`],
    [],
    ['Profit & loss (before GST)'],
    ['Sales', r.profit.sales_before_tax],
    ['Expenses', r.profit.expenses_before_tax],
    ['Profit', r.profit.profit],
    [],
    ['GST'],
    ['Output CGST', r.gst.cgst],
    ['Output SGST', r.gst.sgst],
    ['Output IGST', r.gst.igst],
    ['Input GST (on expenses)', r.gst.input],
    ['Net GST payable', r.gst.net_payable],
    [],
    ['Cash'],
    ['Received', r.cash.received],
    ['Spent', r.cash.spent],
    ['Net', r.cash.net],
    [],
    ['Month', 'Invoiced', 'Received', 'Expenses'],
    ...r.monthly.map((m) => [m.label, m.invoiced, m.received, m.expenses]),
    [],
    ['Expense category', 'Before GST', 'GST', 'Total'],
    ...r.expenses_by_category.map((c) => [c.label, c.amount, c.gst, c.total]),
    [],
    ['Payment mode', 'Received'],
    ...r.receipts_by_mode.map((m) => [m.label, m.amount]),
    [],
    ['Client', 'Outstanding'],
    ...r.outstanding.by_client.map((c) => [c.label, c.amount]),
  ]
  const blob = new Blob([lines.map((l) => l.map(csvCell).join(',')).join('\n')], { type: 'text/csv' })
  const a = document.createElement('a')
  a.href = URL.createObjectURL(blob)
  a.download = `accounts-report-${r.from}-to-${r.to}.csv`
  a.click()
  setTimeout(() => URL.revokeObjectURL(a.href), 5000)
}

export default function ReportsPage() {
  const [range, setRange] = useRange('fy')
  const { data: r, isLoading, isFetching } = useQuery({
    queryKey: ['admin', 'reports', range.from, range.to],
    queryFn: () => api.get('/billing/reports/', { params: { from: range.from, to: range.to } }).then((x) => x.data),
    placeholderData: (p) => p,
  })

  return (
    <>
      <PageHead title="Reports" sub="Profit, GST, cash flow and what customers still owe — for any period.">
        {r && (
          <>
            <Btn icon={Download} onClick={() => downloadCsv(r)}>
              CSV
            </Btn>
            <Btn icon={Printer} onClick={() => window.print()}>
              Print
            </Btn>
          </>
        )}
      </PageHead>
      <div className="ad-toolbar">
        <DateRange value={range} onChange={setRange} />
        {r && (
          <span className="muted small">
            {formatDate(r.from)} – {formatDate(r.to)}
          </span>
        )}
      </div>
      {isLoading || !r ? (
        <Loading />
      ) : (
        <div className={`rp ${isFetching ? 'busy' : ''}`}>
          <div className="rp-grid">
            <section className="ad-card">
              <h2>Profit &amp; loss</h2>
              <p className="muted small">Issued invoices minus expenses, both before GST.</p>
              <Rows
                rows={[
                  ['Sales (taxable value)', r.profit.sales_before_tax],
                  ['Expenses (before GST)', r.profit.expenses_before_tax],
                ]}
                total={[Number(r.profit.profit) >= 0 ? 'Profit' : 'Loss', r.profit.profit]}
              />
            </section>
            <section className="ad-card">
              <h2>GST summary</h2>
              <p className="muted small">GST you charged on invoices, less GST you paid on bills.</p>
              <Rows
                rows={[
                  ['Output CGST', r.gst.cgst],
                  ['Output SGST', r.gst.sgst],
                  ['Output IGST', r.gst.igst],
                  ['Input GST on expenses', r.gst.input],
                ]}
                total={[Number(r.gst.net_payable) >= 0 ? 'Net GST payable' : 'GST credit carried forward', Math.abs(Number(r.gst.net_payable))]}
              />
            </section>
            <section className="ad-card">
              <h2>Cash flow</h2>
              <p className="muted small">Money actually received and paid out.</p>
              <Rows
                rows={[
                  ['Received from customers', r.cash.received],
                  ['Paid out (expenses)', r.cash.spent],
                ]}
                total={['Net cash', r.cash.net]}
              />
            </section>
            <section className="ad-card">
              <h2>Sales</h2>
              <p className="muted small">{r.sales.count} issued invoice{r.sales.count === 1 ? '' : 's'}.</p>
              <Rows
                rows={[
                  ['Taxable value', r.sales.taxable],
                  ['GST charged', r.sales.tax],
                ]}
                total={['Invoiced (incl. GST)', r.sales.total]}
              />
            </section>
          </div>

          <section className="ad-card">
            <div className="an-head">
              <div>
                <h2>Still to collect</h2>
                <p className="muted small">All unpaid invoices today, by how late they are.</p>
              </div>
              <b className="rp-big">{inr(r.outstanding.total)}</b>
            </div>
            <div className="rp-aging">
              {r.outstanding.aging.map((a) => (
                <div key={a.key} className={a.key !== 'current' && Number(a.amount) > 0 ? 'late' : ''}>
                  <span>{a.label}</span>
                  <b>{inr(a.amount, 0)}</b>
                  <small>
                    {a.count} invoice{a.count === 1 ? '' : 's'}
                  </small>
                </div>
              ))}
            </div>
            <Table
              head={['Client', 'Invoices', 'Outstanding']}
              rows={r.outstanding.by_client.map((c) => [c.lead ? <Link to={`/admin/leads/${c.lead}`}>{c.label}</Link> : c.label, c.invoices, <b>{inr(c.amount)}</b>])}
              empty="Nobody owes you anything right now."
            />
          </section>

          <div className="rp-grid">
            <section className="ad-card">
              <h2>Expenses by category</h2>
              <Table
                head={['Category', 'Before GST', 'GST', 'Total']}
                rows={r.expenses_by_category.map((c) => [c.label, inr(c.amount), inr(c.gst), <b>{inr(c.total)}</b>])}
                empty="No expenses in this period."
              />
            </section>
            <section className="ad-card">
              <h2>Payments by mode</h2>
              <Table head={['Mode', 'Payments', 'Received']} rows={r.receipts_by_mode.map((m) => [m.label, m.count, <b>{inr(m.amount)}</b>])} empty="No payments in this period." />
            </section>
          </div>

          <section className="ad-card">
            <h2>Month by month</h2>
            <Table
              head={['Month', 'Invoiced', 'Received', 'Expenses']}
              rows={r.monthly.map((m) => [m.label, inr(m.invoiced), inr(m.received), inr(m.expenses)])}
              empty="Nothing recorded in this period."
            />
          </section>
        </div>
      )}
    </>
  )
}
