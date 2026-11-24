import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Save } from 'lucide-react'
import { useEffect, useState } from 'react'

import { api, apiErrorMessage } from '@/shared/api/client'
import { useAuth } from '@/shared/auth/AuthContext'
import { differs, gstin, maxLen, name, number, required, useValidation } from '@/shared/validate'

import { Btn, Field, Loading, PageHead, useToast } from '../components/ui'

const PREFIX = (example) => (v) => (!v || /^[A-Z0-9][A-Z0-9-]{0,7}$/.test(String(v).trim().toUpperCase()) ? '' : `Use up to 8 letters, numbers or dashes, e.g. ${example}.`)
const fy = (() => {
  const d = new Date()
  const s = d.getMonth() >= 3 ? d.getFullYear() : d.getFullYear() - 1
  return `${s}-${String(s + 1).slice(-2)}`
})()

/** [section, intro, fields]; field = [key, label, options]. */
const SECTIONS = [
  ['Business & GST', 'Printed on every quotation, invoice and receipt. Address, phone and email come from Website → Company & contact.', [
    ['legal_name', 'Business name *', { max: 160 }],
    ['gstin', 'GSTIN', { max: 15, upper: true, placeholder: 'e.g. 33ABCDE1234F1Z5' }],
    ['state', 'Your state *', { max: 40, hint: 'Customers in this state get CGST + SGST; others get IGST.' }],
    ['signatory', 'Authorised signatory *', { max: 120 }],
  ]],
  ['Numbering', 'Numbers restart every April. Each document type needs its own prefix.', [
    ['number_prefix', 'Quotation prefix *', { max: 8, upper: true, example: (v) => `${v}/${fy}/001` }],
    ['invoice_prefix', 'Invoice prefix *', { max: 8, upper: true, example: (v) => `${v}/${fy}/001` }],
    ['receipt_prefix', 'Receipt prefix *', { max: 8, upper: true, example: (v) => `${v}/${fy}/001` }],
  ]],
  ['Bank & UPI', 'Shown on invoices under “Pay to”, so customers know where to send money.', [
    ['bank_account_name', 'Account name', { max: 120, placeholder: 'Defaults to the business name' }],
    ['bank_name', 'Bank', { max: 120, placeholder: 'e.g. State Bank of India' }],
    ['bank_account_number', 'Account number', { max: 30, digits: true }],
    ['bank_ifsc', 'IFSC', { max: 11, upper: true, placeholder: 'e.g. SBIN0001234' }],
    ['bank_branch', 'Branch', { max: 120 }],
    ['upi_id', 'UPI ID', { max: 60, placeholder: 'e.g. nationalinterior@okhdfcbank' }],
  ]],
  ['Invoices', 'Defaults for new invoices.', [
    ['invoice_due_days', 'Payment due after (days) *', { type: 'number', min: 0, max: 365, hint: '0 = due on receipt.' }],
    ['invoice_terms', 'Invoice terms (one per line)', { area: 5, max: 6000, wide: true }],
  ]],
  ['Quotations', 'Defaults for new quotations.', [
    ['valid_days', 'Valid for (days) *', { type: 'number', min: 1, max: 365 }],
    ['default_delivery', 'Installation timeline', { area: 2, max: 240 }],
    ['default_warranty', 'Warranty', { area: 2, max: 240, wide: true }],
    ['default_exclusions', 'Not included (one per line)', { area: 3, max: 3000, wide: true }],
    ['default_terms', 'Terms & conditions (one per line)', { area: 6, max: 6000, wide: true }],
  ]],
]
const KEYS = SECTIONS.flatMap(([, , fs]) => fs.map(([k]) => k))
const RULES = {
  legal_name: [required('Enter the business name.'), maxLen(160)],
  gstin: [gstin],
  state: [required('Enter your state.'), maxLen(40)],
  signatory: [required('Enter who signs your documents.'), name, maxLen(120)],
  number_prefix: [required('Enter a prefix.'), PREFIX('NI-QT')],
  invoice_prefix: [required('Enter a prefix.'), PREFIX('NI-INV'), differs('number_prefix', 'Must differ from the quotation prefix.')],
  receipt_prefix: [required('Enter a prefix.'), PREFIX('NI-RC'), differs('number_prefix', 'Must differ from the quotation prefix.'), differs('invoice_prefix', 'Must differ from the invoice prefix.')],
  bank_account_name: [name, maxLen(120)],
  bank_name: [maxLen(120)],
  bank_account_number: [(v) => (!v || /^\d{9,18}$/.test(String(v).replace(/\s/g, '')) ? '' : 'Account numbers are 9–18 digits.')],
  bank_ifsc: [(v) => (!v || /^[A-Z]{4}0[A-Z0-9]{6}$/.test(String(v).trim().toUpperCase()) ? '' : 'An IFSC is 11 characters, e.g. SBIN0001234.'), (v, all) => (all.bank_account_number && !v ? 'Add the IFSC so customers can pay by bank transfer.' : '')],
  bank_branch: [maxLen(120)],
  upi_id: [(v) => (!v || /^[\w.-]{2,256}@[A-Za-z][A-Za-z0-9]{1,63}$/.test(String(v).trim()) ? '' : 'A UPI ID looks like name@okhdfcbank.')],
  invoice_due_days: [required('Enter the number of days.'), number({ min: 0, max: 365, integer: true })],
  invoice_terms: [maxLen(6000)],
  valid_days: [required('Enter the number of days.'), number({ min: 1, max: 365, integer: true })],
  default_delivery: [maxLen(240)],
  default_warranty: [maxLen(240)],
  default_exclusions: [maxLen(3000)],
  default_terms: [maxLen(6000)],
}

export default function AccountsSettings() {
  const qc = useQueryClient()
  const toast = useToast()
  const { hasRole } = useAuth()
  const canEdit = hasRole('OWNER', 'MANAGER')
  const { data } = useQuery({ queryKey: ['admin', 'quote-settings'], queryFn: () => api.get('/quotation-settings/').then((r) => r.data) })
  const [f, setF] = useState(null)
  const [dirty, setDirty] = useState(false)
  const v = useValidation(RULES)
  useEffect(() => data && setF(data), [data])
  const put = (k, val) => {
    setF((x) => ({ ...x, [k]: val }))
    setDirty(true)
    v.clear(k)
  }
  const save = useMutation({
    mutationFn: () => api.patch('/quotation-settings/', Object.fromEntries(KEYS.map((k) => [k, typeof f[k] === 'string' ? f[k].trim() : f[k]]))).then((r) => r.data),
    onSuccess: (fresh) => {
      qc.setQueryData(['admin', 'quote-settings'], fresh)
      setDirty(false)
      toast('Accounts settings saved')
    },
    onError: (e) => v.fromServer(e) || toast(apiErrorMessage(e), 'bad'),
  })
  if (!f) return <Loading />

  return (
    <>
      <PageHead title="Settings" sub="Business details, numbering, bank details and default terms for quotations, invoices and receipts.">
        {canEdit && (
          <Btn kind="pri" icon={Save} disabled={save.isPending || !dirty} onClick={() => v.check(f) && save.mutate()}>
            {save.isPending ? 'Saving…' : dirty ? 'Save changes' : 'Saved'}
          </Btn>
        )}
      </PageHead>
      <form className="as" noValidate onSubmit={(e) => (e.preventDefault(), v.check(f) && save.mutate())}>
        {SECTIONS.map(([title, intro, fields]) => (
          <section key={title} className="ad-card as-sec">
            <div className="as-intro">
              <h2>{title}</h2>
              <p className="muted small">{intro}</p>
            </div>
            <div className="as-fields">
              {fields.map(([k, label, o = {}]) => (
                <div key={k} className={o.wide || o.area > 2 ? 'wide' : ''}>
                  <Field label={label} hint={o.example ? `Numbers look like ${o.example(f[k] || '…')}` : o.hint} error={v.errors[k]}>
                    {o.area ? (
                      <textarea rows={o.area} maxLength={o.max} value={f[k] ?? ''} disabled={!canEdit} onChange={(e) => put(k, e.target.value)} />
                    ) : o.type === 'number' ? (
                      <input type="number" step="1" min={o.min} max={o.max} value={f[k] ?? ''} disabled={!canEdit} onChange={(e) => put(k, e.target.value)} />
                    ) : (
                      <input
                        maxLength={o.max}
                        inputMode={o.digits ? 'numeric' : undefined}
                        placeholder={o.placeholder}
                        value={f[k] ?? ''}
                        disabled={!canEdit}
                        onChange={(e) => put(k, o.upper ? e.target.value.toUpperCase().replace(/\s/g, '') : o.digits ? e.target.value.replace(/[^\d]/g, '') : e.target.value)}
                      />
                    )}
                  </Field>
                </div>
              ))}
            </div>
          </section>
        ))}
        {canEdit && dirty && (
          <div className="as-bar">
            <span>You have unsaved changes.</span>
            <Btn kind="pri" icon={Save} type="submit" disabled={save.isPending}>
              {save.isPending ? 'Saving…' : 'Save changes'}
            </Btn>
          </div>
        )}
      </form>
    </>
  )
}
