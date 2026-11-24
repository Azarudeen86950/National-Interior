import { useQuery } from '@tanstack/react-query'
import { Table2 } from 'lucide-react'
import { useState } from 'react'
import { Bar, BarChart, CartesianGrid, Cell, Legend, Line, LineChart, Pie, PieChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'

import { api } from '@/shared/api/client'
import { useAuth } from '@/shared/auth/AuthContext'
import { cx, rupees } from '@/shared/format'

import { Loading, PageHead } from '../components/ui'

/** Categorical order (validated for colour-blind separation and contrast on the card surface). Never cycled. */
export const SERIES = ['#B4692F', '#2F6EAD', '#3E8A5B', '#A0469A', '#8A7A1E']
const INK = '#2C241E'
const MUTE = '#7A6E64'
const GRID = '#EFE6DA'
const PERIODS = [
  [3, '3 months'],
  [6, '6 months'],
  [12, '12 months'],
  [24, '2 years'],
]
const tip = {
  contentStyle: { borderRadius: 10, border: '1px solid #E9DFD2', fontSize: 13, boxShadow: '0 8px 24px -12px rgba(44,36,30,.25)' },
  labelStyle: { color: INK, fontWeight: 700 },
  itemStyle: { color: INK },
}
const axis = { tick: { fontSize: 11, fill: MUTE }, axisLine: false, tickLine: false }
const compact = (n) => (n >= 1e7 ? `₹${(n / 1e7).toFixed(1)}Cr` : n >= 1e5 ? `₹${(n / 1e5).toFixed(1)}L` : n >= 1e3 ? `₹${Math.round(n / 1e3)}k` : `₹${n}`)
const total = (rows, k = 'count') => rows.reduce((s, r) => s + Number(r[k] || 0), 0)

/** A chart card with a "Table" toggle, so every number is also readable without the picture. */
export function ChartCard({ title, sub, rows, cols, empty, wide, children }) {
  const [table, setTable] = useState(false)
  return (
    <div className={cx('ad-card an-card', wide && 'wide')}>
      <div className="an-head">
        <div>
          <h2>{title}</h2>
          {sub && <p className="muted small">{sub}</p>}
        </div>
        {!empty && rows && (
          <button type="button" className={cx('an-tbl', table && 'on')} onClick={() => setTable((t) => !t)} aria-pressed={table}>
            <Table2 size={14} /> Table
          </button>
        )}
      </div>
      {empty ? (
        <p className="an-empty">No data for this period yet.</p>
      ) : table ? (
        <div className="ad-scroll-x">
          <table className="ad-table an-table">
            <thead>
              <tr>
                {cols.map(([, h]) => (
                  <th key={h}>{h}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {rows.map((r, i) => (
                <tr key={i}>
                  {cols.map(([k, , fmt]) => (
                    <td key={k}>{fmt ? fmt(r[k]) : r[k]}</td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        children
      )}
    </div>
  )
}

/** Horizontal bars for one measure across categories (single series → one colour, no legend). */
export function HBars({ rows, dataKey = 'count', name = 'Leads', color = SERIES[0], format, colorBy }) {
  return (
    <div style={{ height: Math.max(140, rows.length * 38 + 20) }}>
      <ResponsiveContainer>
        <BarChart data={rows} layout="vertical" margin={{ left: 4, right: 48, top: 4, bottom: 4 }} barCategoryGap={6}>
          <XAxis type="number" hide allowDecimals={false} />
          <YAxis type="category" dataKey="label" width={128} tick={{ fontSize: 12, fill: INK }} axisLine={false} tickLine={false} />
          <Tooltip {...tip} cursor={{ fill: '#F6EFE6' }} formatter={(v) => [format ? format(v) : v, name]} />
          <Bar
            dataKey={dataKey}
            name={name}
            fill={color}
            radius={[0, 4, 4, 0]}
            barSize={20}
            isAnimationActive={false}
            label={{ position: 'right', fontSize: 12, fill: INK, formatter: (v) => (format ? format(v) : v) }}
          >
            {colorBy && rows.map((r) => <Cell key={r.key || r.label} fill={colorBy(r)} />)}
          </Bar>
        </BarChart>
      </ResponsiveContainer>
    </div>
  )
}

export function Donut({ rows, name = 'Leads' }) {
  const sum = total(rows)
  return (
    <div className="an-donut">
      <div style={{ height: 200 }}>
        <ResponsiveContainer>
          <PieChart>
            <Pie data={rows} dataKey="count" nameKey="label" innerRadius="58%" outerRadius="92%" paddingAngle={1.5} stroke="#fff" strokeWidth={2} isAnimationActive={false}>
              {rows.map((r, i) => (
                <Cell key={r.label} fill={SERIES[i] || '#9A8F84'} />
              ))}
            </Pie>
            <Tooltip {...tip} formatter={(v, n) => [`${v} (${Math.round((v * 100) / sum)}%)`, n]} />
          </PieChart>
        </ResponsiveContainer>
      </div>
      <ul className="an-legend">
        {rows.map((r, i) => (
          <li key={r.label}>
            <i style={{ background: SERIES[i] || '#9A8F84' }} />
            <span>{r.label}</span>
            <b>
              {r.count} <small>{Math.round((r.count * 100) / sum)}%</small>
            </b>
          </li>
        ))}
      </ul>
      <span className="sr-only">
        {name}: {rows.map((r) => `${r.label} ${r.count}`).join(', ')}
      </span>
    </div>
  )
}

/** Bars per month; several series are grouped side by side with a legend. */
export function MonthBars({ rows, series, format, height = 240 }) {
  return (
    <div style={{ height }}>
      <ResponsiveContainer>
        <BarChart data={rows} margin={{ left: -8, right: 8, top: 10 }} barGap={2} barCategoryGap="22%">
          <CartesianGrid stroke={GRID} vertical={false} />
          <XAxis dataKey="label" {...axis} interval="preserveStartEnd" minTickGap={8} />
          <YAxis {...axis} allowDecimals={false} tickFormatter={format ? (v) => (v ? compact(v) : '0') : undefined} width={format ? 56 : 40} />
          <Tooltip {...tip} cursor={{ fill: '#F6EFE6' }} formatter={(v, n) => [format ? format(v) : v, n]} />
          {series.length > 1 && <Legend iconType="circle" iconSize={9} wrapperStyle={{ fontSize: 12, color: INK }} />}
          {series.map(([key, name], i) => (
            <Bar key={key} dataKey={key} name={name} fill={SERIES[i]} radius={[4, 4, 0, 0]} maxBarSize={28} isAnimationActive={false} />
          ))}
        </BarChart>
      </ResponsiveContainer>
    </div>
  )
}

const STAGE_COLOR = { NEW: SERIES[1], CONTACTED: SERIES[4], SITE_VISIT: SERIES[3], QUOTATION_SENT: SERIES[0], NEGOTIATION: SERIES[2] }

function Kpi({ label, value, hint }) {
  return (
    <div className="kpi">
      <span className="lbl">{label}</span>
      <b>{value}</b>
      {hint && <span className="muted small">{hint}</span>}
    </div>
  )
}

export default function AnalyticsPage() {
  const { hasRole } = useAuth()
  const [months, setMonths] = useState(12)
  const { data, isLoading, isFetching } = useQuery({
    queryKey: ['admin', 'analytics', months],
    queryFn: () => api.get('/analytics/business/', { params: { months } }).then((r) => r.data),
    placeholderData: (prev) => prev,
  })
  const finance = hasRole('OWNER', 'MANAGER')
  const { data: fin } = useQuery({
    queryKey: ['admin', 'analytics', 'finance', months],
    queryFn: () => api.get('/billing/reports/analytics/', { params: { months } }).then((r) => r.data),
    enabled: finance,
    placeholderData: (prev) => prev,
    retry: false,
  })
  if (isLoading || !data) return <Loading />
  const k = data.kpis
  const leadCols = [
    ['label', 'Month'],
    ['count', 'Enquiries'],
    ['won', 'Won'],
    ['lost', 'Lost'],
  ]
  const catCols = [
    ['label', 'Category'],
    ['count', 'Leads'],
  ]

  return (
    <>
      <PageHead title="Business analytics" sub="Enquiries, pipeline, quotations and money — all the charts in one place.">
        <div className="chips-f" role="group" aria-label="Period">
          {PERIODS.map(([m, l]) => (
            <button key={m} className={months === m ? 'on' : ''} onClick={() => setMonths(m)} aria-pressed={months === m}>
              {l}
            </button>
          ))}
        </div>
      </PageHead>

      <div className={cx('an-wrap', isFetching && 'busy')}>
        <div className="ad-grid ad-g4 an-kpis">
          <Kpi label="Enquiries" value={k.leads} hint={`last ${PERIODS.find(([m]) => m === months)[1]}`} />
          <Kpi label="Won" value={k.won} hint={k.win_rate != null ? `${k.win_rate}% of closed` : 'none closed yet'} />
          <Kpi label="Open pipeline" value={k.open} hint="leads still in progress" />
          <Kpi label="Accepted quotations" value={rupees(k.accepted_value)} hint={`${rupees(k.quoted_value)} quoted`} />
        </div>

        <h3 className="an-sec">Enquiries &amp; pipeline</h3>
        <div className="an-grid">
          <ChartCard title="Enquiries per month" sub="New enquiries, and how many of them were won or lost" rows={data.monthly_leads} cols={leadCols} empty={!total(data.monthly_leads)} wide>
            <div style={{ height: 260 }}>
              <ResponsiveContainer>
                <LineChart data={data.monthly_leads} margin={{ left: -16, right: 12, top: 10 }}>
                  <CartesianGrid stroke={GRID} vertical={false} />
                  <XAxis dataKey="label" {...axis} interval="preserveStartEnd" minTickGap={8} />
                  <YAxis {...axis} allowDecimals={false} />
                  <Tooltip {...tip} />
                  <Legend iconType="circle" iconSize={9} wrapperStyle={{ fontSize: 12, color: INK }} />
                  <Line type="monotone" dataKey="count" name="Enquiries" stroke={SERIES[0]} strokeWidth={2} dot={{ r: 3 }} activeDot={{ r: 5 }} isAnimationActive={false} />
                  <Line type="monotone" dataKey="won" name="Won" stroke={SERIES[2]} strokeWidth={2} dot={{ r: 3 }} activeDot={{ r: 5 }} isAnimationActive={false} />
                  <Line type="monotone" dataKey="lost" name="Lost" stroke={SERIES[1]} strokeWidth={2} strokeDasharray="5 4" dot={{ r: 3 }} activeDot={{ r: 5 }} isAnimationActive={false} />
                </LineChart>
              </ResponsiveContainer>
            </div>
          </ChartCard>

          <ChartCard title="Sales pipeline" sub="Open leads right now, by stage" rows={data.pipeline} cols={catCols} empty={!data.pipeline.length}>
            <HBars rows={data.pipeline} colorBy={(r) => STAGE_COLOR[r.key] || SERIES[0]} />
          </ChartCard>

          <ChartCard title="Conversion funnel" sub="How far this period's enquiries got" rows={data.funnel} cols={catCols} empty={!data.funnel[0].count}>
            <HBars rows={data.funnel} color={SERIES[1]} />
          </ChartCard>

          <ChartCard title="Where enquiries come from" rows={data.by_source} cols={catCols} empty={!data.by_source.length}>
            <HBars rows={data.by_source} />
          </ChartCard>

          <ChartCard title="Most requested services" rows={data.by_service} cols={catCols} empty={!data.by_service.length}>
            <HBars rows={data.by_service} color={SERIES[1]} />
          </ChartCard>

          <ChartCard title="UPVC vs Polywood" sub="Material the customer asked about" rows={data.by_line} cols={catCols} empty={!data.by_line.length}>
            <Donut rows={data.by_line} />
          </ChartCard>

          <ChartCard title="Property type" rows={data.by_property} cols={catCols} empty={!data.by_property.length}>
            <HBars rows={data.by_property} color={SERIES[2]} />
          </ChartCard>
        </div>

        <h3 className="an-sec">Quotations</h3>
        <div className="an-grid">
          <ChartCard
            title="Quotations per month"
            rows={data.monthly_quotations}
            cols={[
              ['label', 'Month'],
              ['count', 'Quotations'],
            ]}
            empty={!total(data.monthly_quotations)}
          >
            <MonthBars rows={data.monthly_quotations} series={[['count', 'Quotations']]} />
          </ChartCard>
          <ChartCard
            title="Quoted vs accepted value"
            sub="Sent, accepted or rejected quotations (drafts excluded)"
            rows={data.monthly_quotations}
            cols={[
              ['label', 'Month'],
              ['value', 'Quoted', rupees],
              ['accepted', 'Accepted', rupees],
            ]}
            empty={!total(data.monthly_quotations, 'value')}
          >
            <MonthBars
              rows={data.monthly_quotations}
              series={[
                ['value', 'Quoted'],
                ['accepted', 'Accepted'],
              ]}
              format={rupees}
            />
          </ChartCard>
          <ChartCard
            title="Quotations by status"
            sub="Total value in each status"
            rows={data.quotations_by_status}
            cols={[
              ['label', 'Status'],
              ['count', 'Quotations'],
              ['value', 'Value', rupees],
            ]}
            empty={!total(data.quotations_by_status)}
          >
            <HBars rows={data.quotations_by_status} dataKey="value" name="Value" format={rupees} color={SERIES[3]} />
          </ChartCard>
        </div>

        {finance && fin && <FinanceCharts fin={fin} />}
      </div>
    </>
  )
}

function FinanceCharts({ fin }) {
  return (
    <>
      <h3 className="an-sec">Money</h3>
      <div className="ad-grid ad-g4 an-kpis">
        <Kpi label="Invoiced" value={rupees(fin.kpis.invoiced)} hint="incl. GST" />
        <Kpi label="Received" value={rupees(fin.kpis.received)} />
        <Kpi label="Expenses" value={rupees(fin.kpis.expenses)} />
        <Kpi label="Outstanding" value={rupees(fin.kpis.outstanding)} hint="still to collect, all time" />
      </div>
      <div className="an-grid">
        <ChartCard
          title="Invoiced, received and spent"
          sub="Per month"
          rows={fin.monthly}
          cols={[
            ['label', 'Month'],
            ['invoiced', 'Invoiced', rupees],
            ['received', 'Received', rupees],
            ['expenses', 'Expenses', rupees],
          ]}
          empty={!total(fin.monthly, 'invoiced') && !total(fin.monthly, 'received') && !total(fin.monthly, 'expenses')}
          wide
        >
          <MonthBars
            rows={fin.monthly}
            series={[
              ['invoiced', 'Invoiced'],
              ['received', 'Received'],
              ['expenses', 'Expenses'],
            ]}
            format={rupees}
            height={280}
          />
        </ChartCard>
        <ChartCard
          title="Expenses by category"
          rows={fin.expenses_by_category}
          cols={[
            ['label', 'Category'],
            ['amount', 'Amount', rupees],
          ]}
          empty={!fin.expenses_by_category.length}
        >
          <HBars rows={fin.expenses_by_category} dataKey="amount" name="Spent" format={rupees} color={SERIES[1]} />
        </ChartCard>
        <ChartCard
          title="Payments received by mode"
          rows={fin.receipts_by_mode}
          cols={[
            ['label', 'Mode'],
            ['amount', 'Amount', rupees],
          ]}
          empty={!fin.receipts_by_mode.length}
        >
          <HBars rows={fin.receipts_by_mode} dataKey="amount" name="Received" format={rupees} color={SERIES[2]} />
        </ChartCard>
        <ChartCard
          title="Who owes the most"
          sub="Clients with unpaid invoices"
          rows={fin.top_outstanding}
          cols={[
            ['label', 'Client'],
            ['amount', 'Outstanding', rupees],
          ]}
          empty={!fin.top_outstanding.length}
        >
          <HBars rows={fin.top_outstanding} dataKey="amount" name="Outstanding" format={rupees} color={SERIES[0]} />
        </ChartCard>
      </div>
    </>
  )
}
