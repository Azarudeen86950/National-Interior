import { useQueryClient } from '@tanstack/react-query'
import { GripVertical, Phone } from 'lucide-react'
import { useState } from 'react'
import { useNavigate } from 'react-router-dom'

import { cx, formatPhone, timeAgo } from '@/shared/format'

import { NEEDS_DETAILS, StatusModal, useMoveLead } from '../components/leadKit'
import { Badge } from '../components/ui'
import { LEAD_STATUSES } from '../labels'

const inr = (n) => `₹${Number(n).toLocaleString('en-IN')}`
const MONEY_COLUMNS = ['QUOTATION_SENT', 'NEGOTIATION', 'WON']

/**
 * Pipeline board: one column per status. Drag a card to another column to change its status.
 * Quotation sent and Lost open a short form first. Every card also has a "Move to" menu for touch screens.
 */
export default function LeadBoard({ leads, queryKey }) {
  const nav = useNavigate()
  const qc = useQueryClient()
  const move = useMoveLead()
  const [dragId, setDragId] = useState(null)
  const [over, setOver] = useState(null)
  const [pending, setPending] = useState(null) // { lead, target } awaiting details

  const requestMove = (lead, status) => {
    if (!lead || lead.status === status) return
    const target = { status, label: LEAD_STATUSES.find(([k]) => k === status)[1] }
    if (NEEDS_DETAILS.includes(status)) {
      setPending({ lead, target })
      return
    }
    // Optimistic: move the card right away; the server confirms (or the list refreshes on error).
    qc.setQueryData(queryKey, (old) => old && { ...old, results: old.results.map((l) => (l.id === lead.id ? { ...l, status, status_label: target.label } : l)) })
    move.mutate({ id: lead.id, body: { status } })
  }

  return (
    <>
      <p className="muted small" style={{ marginBottom: 10 }}>
        Drag a card into another column to change its status. On a phone, use the “Move to” menu on each card.
      </p>
      <div className="kb">
        {LEAD_STATUSES.map(([status, label]) => {
          const cards = leads.filter((l) => l.status === status)
          const total = cards.reduce((s, l) => s + Number(l.quoted_amount || 0), 0)
          return (
            <section
              key={status}
              className={cx('kb-col', over === status && 'over', dragId && 'dragging')}
              onDragOver={(e) => {
                e.preventDefault()
                e.dataTransfer.dropEffect = 'move'
                if (over !== status) setOver(status)
              }}
              onDragLeave={(e) => !e.currentTarget.contains(e.relatedTarget) && setOver(null)}
              onDrop={(e) => {
                e.preventDefault()
                const id = Number(e.dataTransfer.getData('text/plain'))
                setOver(null)
                setDragId(null)
                requestMove(leads.find((l) => l.id === id), status)
              }}
            >
              <header>
                <Badge tone={status}>{label}</Badge>
                <span className="n">{cards.length}</span>
              </header>
              {MONEY_COLUMNS.includes(status) && total > 0 && <div className="kb-total">{inr(total)} quoted</div>}
              <div className="kb-cards">
                {cards.map((l) => (
                  <article
                    key={l.id}
                    className={cx('kb-card', dragId === l.id && 'lift')}
                    draggable
                    onDragStart={(e) => {
                      e.dataTransfer.setData('text/plain', String(l.id))
                      e.dataTransfer.effectAllowed = 'move'
                      setDragId(l.id)
                    }}
                    onDragEnd={() => {
                      setDragId(null)
                      setOver(null)
                    }}
                    onClick={() => nav(`/admin/enquiries/${l.id}`)}
                  >
                    <div className="top">
                      <GripVertical size={14} className="grip" />
                      <b>{l.name}</b>
                    </div>
                    <div className="muted small">{l.service_label || 'Enquiry'}</div>
                    <div className="meta">
                      <span>
                        <Phone size={11} /> {formatPhone(l.phone)}
                      </span>
                      {l.quoted_amount && <span className="amt">{inr(l.quoted_amount)}</span>}
                    </div>
                    <div className="kb-foot">
                      <span className="muted">{l.assigned_to_name || 'Unassigned'} · {timeAgo(l.created_at)}</span>
                      <select
                        aria-label="Move to"
                        value=""
                        onClick={(e) => e.stopPropagation()}
                        onChange={(e) => requestMove(l, e.target.value)}
                      >
                        <option value="">Move to…</option>
                        {LEAD_STATUSES.filter(([k]) => k !== l.status).map(([k, t]) => (
                          <option key={k} value={k}>
                            {t}
                          </option>
                        ))}
                      </select>
                    </div>
                  </article>
                ))}
                {!cards.length && <div className="kb-empty">Drop here</div>}
              </div>
            </section>
          )
        })}
      </div>
      {pending && <StatusModal lead={pending.lead} target={pending.target} onClose={() => setPending(null)} />}
    </>
  )
}
