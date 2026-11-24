/** Shared pieces for working with enquiries: status changes (incl. quotation), quick-pick chips and presets. */
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { useState } from 'react'

import { api, apiErrorMessage } from '@/shared/api/client'
import { maxLen, number, required, useValidation } from '@/shared/validate'

import { Btn, Field, Modal, useToast } from './ui'

export const LOST_REASONS = ['Budget too high', 'Chose another vendor', 'Project postponed', 'Went with plywood / carpenter', 'No response after quotation']
export const QUOTE_TEMPLATES = [
  'Includes carcass, shutters, hardware and installation.',
  '2 finish options included. Valid for 30 days.',
  '50% advance, balance on handover.',
  'Excludes civil, electrical and plumbing work.',
]
export const NOTE_TEMPLATES = {
  NOTE: ['Customer is comparing quotes', 'Asked for finish samples', 'Wants to visit the studio'],
  CALL: ['Called — no answer', 'Called — interested, wants a site visit', 'Called — will decide next week'],
  WHATSAPP: ['Sent brochure and photos', 'Sent quotation PDF', 'Customer shared site photos'],
  VISIT: ['Site visit done — measurements taken', 'Site visit rescheduled'],
}
export const BUDGET_CHOICES = ['Under ₹1 lakh', '₹1–3 lakh', '₹3–6 lakh', '₹6 lakh+', 'Not sure yet']
export const TIMELINE_CHOICES = ['Within a month', '1–3 months', 'Just exploring']
export const QUICK_AMOUNTS = [50000, 100000, 150000, 250000, 400000]

const pad = (n) => String(n).padStart(2, '0')
export const toLocalInput = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`

/** Follow-up time presets → value for <input type="datetime-local">. */
export function followUpPresets() {
  const at = (days, hour) => {
    const d = new Date()
    d.setDate(d.getDate() + days)
    d.setHours(hour, 0, 0, 0)
    return d
  }
  const nextMonday = (() => {
    const d = new Date()
    d.setDate(d.getDate() + ((8 - d.getDay()) % 7 || 7))
    d.setHours(10, 0, 0, 0)
    return d
  })()
  return [
    ['Today 5 pm', at(0, 17)],
    ['Tomorrow 10 am', at(1, 10)],
    ['In 3 days', at(3, 11)],
    ['Next Monday', nextMonday],
    ['In a week', at(7, 11)],
  ].map(([l, d]) => [l, toLocalInput(d)])
}

/** A row of tap-to-fill choices. `append` adds the text to what's there instead of replacing it. */
export function QuickChips({ options, value, onPick, append = false, format = (x) => x }) {
  return (
    <div className="qchips">
      {options.map((o) => {
        const text = format(o)
        const on = !append && String(value) === String(o)
        return (
          <button
            type="button"
            key={text}
            className={on ? 'on' : ''}
            onClick={() => onPick(append && value ? `${value}${String(value).endsWith(' ') ? '' : ' '}${o}` : o)}
          >
            {append && '+ '}
            {text}
          </button>
        )
      })}
    </div>
  )
}

const inr = (n) => `₹${Number(n).toLocaleString('en-IN')}`

/** Statuses that need a little extra information before moving. */
export const NEEDS_DETAILS = ['LOST', 'QUOTATION_SENT']

export function useMoveLead() {
  const qc = useQueryClient()
  const toast = useToast()
  return useMutation({
    mutationFn: ({ id, body }) => api.post(`/crm/leads/${id}/status/`, body).then((r) => r.data),
    onSuccess: (lead) => {
      qc.setQueryData(['admin', 'lead', String(lead.id)], lead)
      qc.invalidateQueries({ queryKey: ['admin'], predicate: (q) => q.queryKey[1] !== 'lead' })
      toast(`${lead.name} → ${lead.status_label}`)
    },
    onError: (e) => {
      qc.invalidateQueries({ queryKey: ['admin'] })
      toast(apiErrorMessage(e), 'bad')
    },
  })
}

/**
 * Confirms a status change. Quotation sent asks for the amount and what it covers;
 * Lost asks why. Both offer tap-to-fill choices so nothing has to be typed from scratch.
 */
export function StatusModal({ lead, target, onClose, onDone }) {
  const move = useMoveLead()
  const [f, setF] = useState({
    lost_reason: '',
    note: '',
    quoted_amount: lead.quoted_amount ?? '',
    quotation_details: lead.quotation_details || '',
  })
  const isQuote = target.status === 'QUOTATION_SENT'
  const isLost = target.status === 'LOST'
  const v = useValidation({
    lost_reason: isLost ? [required('Say why the enquiry was lost.'), maxLen(200)] : [],
    quoted_amount: isQuote ? [required('Enter the quoted amount.'), number({ min: 1, max: 999999999999, integer: true, label: 'an amount in rupees' })] : [],
    quotation_details: [maxLen(2000)],
    note: [maxLen(2000)],
  })
  const put = (k, val) => {
    setF((x) => ({ ...x, [k]: val }))
    v.clear(k)
  }

  const submit = () => {
    if (!v.check(f)) return
    const body = { status: target.status, note: f.note }
    if (isLost) body.lost_reason = f.lost_reason
    if (isQuote) {
      body.quoted_amount = Number(f.quoted_amount)
      body.quotation_details = f.quotation_details
    }
    move.mutate(
      { id: lead.id, body },
      {
        onSuccess: (updated) => {
          onDone?.(updated)
          onClose()
        },
        onError: (e) => v.fromServer(e),
      },
    )
  }

  return (
    <Modal
      title={`${lead.name} → ${target.label}`}
      onClose={onClose}
      footer={
        <>
          <Btn onClick={onClose}>Cancel</Btn>
          <Btn kind="pri" disabled={move.isPending} onClick={submit}>
            {move.isPending ? 'Saving…' : `Move to ${target.label}`}
          </Btn>
        </>
      }
    >
      {isQuote && (
        <>
          <Field label="Quoted amount (₹) *" error={v.errors.quoted_amount}>
            <input type="number" min="1" step="1" autoFocus value={f.quoted_amount} onChange={(e) => put('quoted_amount', e.target.value)} placeholder="e.g. 245000" />
          </Field>
          <QuickChips options={QUICK_AMOUNTS} value={f.quoted_amount} format={inr} onPick={(val) => put('quoted_amount', val)} />
          <Field label="What the quotation covers" error={v.errors.quotation_details}>
            <textarea rows={3} maxLength={2000} value={f.quotation_details} onChange={(e) => put('quotation_details', e.target.value)} placeholder="Items, finishes, validity, payment terms" />
          </Field>
          <QuickChips options={QUOTE_TEMPLATES} value={f.quotation_details} append onPick={(val) => put('quotation_details', val)} />
        </>
      )}
      {isLost && (
        <>
          <Field label="Why was it lost? *" error={v.errors.lost_reason}>
            <input autoFocus maxLength={200} value={f.lost_reason} onChange={(e) => put('lost_reason', e.target.value)} placeholder="Tap a reason below or type one" />
          </Field>
          <QuickChips options={LOST_REASONS} value={f.lost_reason} onPick={(val) => put('lost_reason', val)} />
        </>
      )}
      <Field label="Note (optional)" error={v.errors.note}>
        <textarea rows={2} maxLength={2000} value={f.note} onChange={(e) => put('note', e.target.value)} />
      </Field>
    </Modal>
  )
}
