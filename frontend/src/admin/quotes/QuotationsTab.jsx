import { useMutation, useQueryClient } from '@tanstack/react-query'
import { CheckCircle2, Copy, Download, Eye, FilePlus2, FileText, Pencil, Plus, Send, Settings, Trash2, XCircle } from 'lucide-react'
import { Link, useNavigate } from 'react-router-dom'

import { api, apiErrorMessage } from '@/shared/api/client'
import { useAuth } from '@/shared/auth/AuthContext'
import { formatDate } from '@/shared/format'

import { Badge, Btn, Empty, Loading, useToast } from '../components/ui'
import { downloadPdf, openPdf, QUOTE_STATUS_TONE } from './api'
import { inr } from './calc'
import { useLeadQuotations } from '../queries'

export function useQuoteActions() {
  const qc = useQueryClient()
  const toast = useToast()
  const done = (msg) => {
    qc.invalidateQueries({ queryKey: ['admin'] })
    toast(msg)
  }
  return {
    mark: useMutation({
      mutationFn: ({ q, status }) => api.post(`/quotations/${q.id}/mark/`, { status }).then((r) => r.data),
      onSuccess: (q) => done(`${q.number}: ${q.status_label}`),
      onError: (e) => toast(apiErrorMessage(e), 'bad'),
    }),
    duplicate: useMutation({
      mutationFn: (q) => api.post(`/quotations/${q.id}/duplicate/`).then((r) => r.data),
      onError: (e) => toast(apiErrorMessage(e), 'bad'),
    }),
    remove: useMutation({
      mutationFn: (q) => api.delete(`/quotations/${q.id}/`),
      onSuccess: () => done('Quotation deleted'),
      onError: (e) => toast(apiErrorMessage(e), 'bad'),
    }),
    pdf: async (q, download) => {
      try {
        await (download ? downloadPdf(q) : openPdf(q))
      } catch (e) {
        toast(apiErrorMessage(e, 'Could not create the PDF.'), 'bad')
      }
    },
  }
}

export function QuoteCard({ q, showLead = false }) {
  const nav = useNavigate()
  const { hasRole } = useAuth()
  const a = useQuoteActions()
  return (
    <article className="qcard">
      <div className="qcard-top">
        <div>
          <div className="qnum">
            <FileText size={16} /> {q.number}
            {q.revision_of && <span className="muted small"> · revision</span>}
          </div>
          <b className="qtitle">{q.title}</b>
          <div className="muted small">
            {showLead && q.lead_name ? `${q.lead_name} · ` : ''}
            {formatDate(q.date)} · {q.item_count} items{q.valid_until ? ` · valid till ${formatDate(q.valid_until)}` : ''}
          </div>
        </div>
        <div style={{ textAlign: 'right' }}>
          <div className="qamt">{inr(q.total, 0)}</div>
          <Badge tone={QUOTE_STATUS_TONE[q.status]}>{q.status_label}</Badge>
        </div>
      </div>
      <div className="qcard-acts">
        <Btn size="sm" icon={Eye} onClick={() => a.pdf(q, false)}>
          View PDF
        </Btn>
        <Btn size="sm" icon={Download} onClick={() => a.pdf(q, true)}>
          Download
        </Btn>
        <Btn size="sm" icon={Pencil} onClick={() => nav(`/admin/accounts/quotations/${q.id}`)}>
          Edit
        </Btn>
        <Btn
          size="sm"
          icon={Copy}
          disabled={a.duplicate.isPending}
          onClick={() => a.duplicate.mutate(q, { onSuccess: (copy) => nav(`/admin/accounts/quotations/${copy.id}`) })}
          title="Copy into a new draft with a new number"
        >
          Make a revision
        </Btn>
        <span className="sep" />
        {q.status === 'DRAFT' && (
          <Btn size="sm" kind="teak" icon={Send} onClick={() => a.mark.mutate({ q, status: 'SENT' })}>
            Mark as sent
          </Btn>
        )}
        {['DRAFT', 'SENT'].includes(q.status) && (
          <>
            <Btn size="sm" icon={CheckCircle2} onClick={() => window.confirm('Mark this quotation as accepted? The lead will move to Won.') && a.mark.mutate({ q, status: 'ACCEPTED' })}>
              Accepted
            </Btn>
            <Btn size="sm" icon={XCircle} onClick={() => a.mark.mutate({ q, status: 'REJECTED' })}>
              Rejected
            </Btn>
          </>
        )}
        {hasRole('OWNER', 'MANAGER') && ['SENT', 'ACCEPTED'].includes(q.status) && (
          <Btn size="sm" kind={q.status === 'ACCEPTED' ? 'teak' : 'sec'} icon={FilePlus2} onClick={() => nav(`/admin/accounts/invoices/new?quotation=${q.id}`)} title="Start an invoice with this quotation's items">
            Create invoice
          </Btn>
        )}
        {hasRole('OWNER', 'MANAGER') && (
          <Btn size="sm" kind="ghost" icon={Trash2} title="Delete" onClick={() => window.confirm(`Delete quotation ${q.number}?`) && a.remove.mutate(q)} />
        )}
      </div>
    </article>
  )
}

/** The Quotations tab on a lead. */
export default function QuotationsTab({ lead }) {
  const nav = useNavigate()
  const { hasRole } = useAuth()
  const { data, isLoading } = useLeadQuotations(lead.id)
  const list = data?.results || []

  return (
    <div>
      <div className="ad-card qtab-head">
        <div>
          <h2>Quotations for {lead.name}</h2>
          <p className="muted small">
            Build a detailed, room-by-room quotation and download it as a PDF. Marking one as <b>sent</b> moves the lead to Quotation sent with its total; <b>accepted</b> moves it to Won.
          </p>
        </div>
        <div className="abtns">
          {hasRole('OWNER', 'MANAGER') && (
            <Btn icon={Settings} onClick={() => nav('/admin/accounts/settings')}>
              Settings
            </Btn>
          )}
          <Btn kind="pri" icon={Plus} onClick={() => nav(`/admin/leads/${lead.id}/quotations/new`)}>
            New quotation
          </Btn>
        </div>
      </div>
      {isLoading ? (
        <Loading />
      ) : list.length ? (
        <div className="qlist">
          {list.map((q) => (
            <QuoteCard key={q.id} q={q} />
          ))}
        </div>
      ) : (
        <Empty>
          No quotation yet for this lead.{' '}
          <Link to={`/admin/leads/${lead.id}/quotations/new`} style={{ color: 'var(--teak)', fontWeight: 700 }}>
            Create the first one →
          </Link>
        </Empty>
      )}
    </div>
  )
}
