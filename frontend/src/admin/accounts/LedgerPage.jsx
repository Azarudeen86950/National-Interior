import { useQuery } from '@tanstack/react-query'
import { BookOpen, UserRound } from 'lucide-react'
import { useState } from 'react'
import { Link } from 'react-router-dom'

import { api } from '@/shared/api/client'
import { cx, formatDate } from '@/shared/format'

import { DateRange, LeadPicker, Pager, useRange } from '../components/kit'
import { Empty, Loading, PageHead } from '../components/ui'
import { inr } from '../quotes/calc'

const LEDGER_PAGE = 50

function Totals({ items }) {
  return (
    <div className="ad-grid ad-g4" style={{ marginBottom: 16 }}>
      {items.map(([label, value, tone]) => (
        <div key={label} className={cx('kpi', tone)}>
          <span className="lbl">{label}</span>
          <b>{inr(value)}</b>
        </div>
      ))}
    </div>
  )
}

export default function LedgerPage() {
  const [mode, setMode] = useState('cash')
  const [client, setClient] = useState(null)
  const [range, setRange] = useRange('fy')
  const [page, setPage] = useState(1)
  const statement = mode === 'client'
  const { data, isLoading, isFetching } = useQuery({
    queryKey: ['admin', 'ledger', mode, client?.id, range.from, range.to, page],
    queryFn: () => api.get('/billing/ledger/', { params: { from: range.from, to: range.to, lead: statement ? client.id : undefined, page, page_size: LEDGER_PAGE } }).then((r) => r.data),
    enabled: !statement || !!client,
    placeholderData: (p) => p,
  })
  const shown = data && (!statement || data.client?.id === client?.id) ? data : null

  return (
    <>
      <PageHead title="Ledger" sub="The cash book (money in and out), or one client’s statement with the balance they owe after every entry." />
      <div className="ad-toolbar">
        <div className="seg" role="tablist" aria-label="Ledger type">
          <button role="tab" aria-selected={!statement} className={cx(!statement && 'on')} onClick={() => (setMode('cash'), setPage(1))}>
            <BookOpen size={15} /> Cash book
          </button>
          <button role="tab" aria-selected={statement} className={cx(statement && 'on')} onClick={() => (setMode('client'), setPage(1))}>
            <UserRound size={15} /> Client statement
          </button>
        </div>
        {statement && (
          <div style={{ minWidth: 260, flex: '1 1 260px', maxWidth: 420 }}>
            <LeadPicker value={client} onChange={(c) => (setClient(c), setPage(1))} clientsOnly placeholder="Pick a client…" />
          </div>
        )}
        <DateRange value={range} onChange={(r) => (setRange(r), setPage(1))} />
      </div>

      {statement && !client ? (
        <Empty>Pick a client to see everything they were billed and paid.</Empty>
      ) : isLoading || !shown ? (
        <Loading />
      ) : (
        <>
          {statement ? (
            <Totals
              items={[
                ['Opening balance', shown.opening],
                ['Billed', shown.total_debit],
                ['Paid', shown.total_credit],
                ['Balance due', shown.closing, Number(shown.closing) > 0 ? 'alert-soft' : ''],
              ]}
            />
          ) : (
            <Totals
              items={[
                ['Opening balance', shown.opening],
                ['Money in', shown.total_in],
                ['Money out', shown.total_out],
                ['Closing balance', shown.closing],
              ]}
            />
          )}
          {!shown.results.length ? (
            <Empty>No entries between {formatDate(shown.from)} and {formatDate(shown.to)}.</Empty>
          ) : (
            <>
              <div className={cx('ad-table-wrap', isFetching && 'busy')}>
                <table className="ad-table rtable ledger">
                  <thead>
                    <tr>
                      <th>Date</th>
                      <th>Entry</th>
                      <th>{statement ? 'Details' : 'Party · details'}</th>
                      <th className="num">{statement ? 'Billed' : 'In'}</th>
                      <th className="num">{statement ? 'Paid' : 'Out'}</th>
                      <th className="num">Balance</th>
                    </tr>
                  </thead>
                  <tbody>
                    <tr className="ledger-open">
                      <td colSpan={5}>Opening balance on {formatDate(shown.from)}</td>
                      <td className="num">
                        <b>{inr(shown.opening)}</b>
                      </td>
                    </tr>
                    {shown.results.map((r) => {
                      const a = statement ? r.debit : r.money_in
                      const b = statement ? r.credit : r.money_out
                      const href = r.kind === 'INVOICE' ? `/admin/accounts/invoices/${r.id}` : r.kind === 'RECEIPT' ? '/admin/accounts/receipts' : '/admin/accounts/expenses'
                      return (
                        <tr key={`${r.kind}-${r.id}`}>
                          <td data-l="Date" className="small">{formatDate(r.date)}</td>
                          <td data-l="Entry">
                            <span className={cx('lg-kind', r.kind.toLowerCase())}>{r.kind_label}</span>
                            {r.number && (
                              <Link to={href} className="small" style={{ display: 'block' }}>
                                {r.number}
                              </Link>
                            )}
                          </td>
                          <td data-l="Details" className="small">
                            {!statement && <b>{r.party} </b>}
                            <span className="muted">{r.detail}</span>
                          </td>
                          <td data-l={statement ? 'Billed' : 'In'} className="num">{Number(a) ? inr(a) : ''}</td>
                          <td data-l={statement ? 'Paid' : 'Out'} className="num">{Number(b) ? inr(b) : ''}</td>
                          <td data-l="Balance" className="num">
                            <b>{inr(r.balance)}</b>
                          </td>
                        </tr>
                      )
                    })}
                  </tbody>
                </table>
              </div>
              <Pager count={shown.count} page={page} pageSize={LEDGER_PAGE} onPage={setPage} noun={['entry', 'entries']} />
            </>
          )}
        </>
      )}
    </>
  )
}
