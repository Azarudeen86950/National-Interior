import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useEffect, useState } from 'react'

import { api, apiErrorMessage } from '@/shared/api/client'

import { Btn, Drawer, Field, Loading, useToast } from '../components/ui'

const FIELDS = [
  ['Business details on the quotation', [
    ['legal_name', 'Business name'],
    ['gstin', 'GSTIN', { max: 15 }],
    ['pan', 'PAN', { max: 10 }],
    ['state', 'Your state', { hint: 'Customers in this state get CGST + SGST; others get IGST.' }],
    ['address', 'Address', { area: 2, hint: 'Blank = use the address from Website → Company & contact.' }],
    ['phone', 'Phone'],
    ['email', 'Email'],
    ['signatory', 'Authorised signatory'],
  ]],
  ['Bank & UPI (printed for payment)', [
    ['bank_name', 'Bank name'],
    ['bank_account_name', 'Account name'],
    ['bank_account_number', 'Account number'],
    ['bank_ifsc', 'IFSC', { max: 11 }],
    ['bank_branch', 'Branch'],
    ['upi_id', 'UPI ID'],
  ]],
  ['Defaults for new quotations', [
    ['number_prefix', 'Number prefix', { hint: 'Numbers look like NI-QT/2026-27/001 and restart every April.' }],
    ['valid_days', 'Valid for (days)', { type: 'number' }],
    ['default_tax_rate', 'Default GST %', { type: 'number' }],
    ['default_delivery', 'Installation timeline', { area: 2 }],
    ['default_warranty', 'Warranty', { area: 2 }],
    ['default_exclusions', 'Not included (one per line)', { area: 3 }],
    ['default_terms', 'Terms & conditions (one per line)', { area: 6 }],
  ]],
]

export default function QuotationSettings({ onClose }) {
  const qc = useQueryClient()
  const toast = useToast()
  const { data } = useQuery({ queryKey: ['admin', 'quote-settings'], queryFn: () => api.get('/quotation-settings/').then((r) => r.data) })
  const [f, setF] = useState(null)
  useEffect(() => data && setF(data), [data])
  const save = useMutation({
    mutationFn: () => api.patch('/quotation-settings/', Object.fromEntries(FIELDS.flatMap(([, fs]) => fs.map(([k]) => [k, f[k]])))).then((r) => r.data),
    onSuccess: (fresh) => {
      qc.setQueryData(['admin', 'quote-settings'], fresh)
      toast('Quotation settings saved')
      onClose()
    },
    onError: (e) => toast(apiErrorMessage(e), 'bad'),
  })
  return (
    <Drawer
      title="Quotation settings"
      onClose={onClose}
      footer={
        <>
          <Btn onClick={onClose}>Cancel</Btn>
          <Btn kind="pri" disabled={!f || save.isPending} onClick={() => save.mutate()}>
            Save
          </Btn>
        </>
      }
    >
      {!f ? (
        <Loading />
      ) : (
        <div className="ad-form">
          {FIELDS.map(([title, fs]) => (
            <div key={title} className="ad-form">
              <h3 style={{ marginTop: 6 }}>{title}</h3>
              {fs.map(([k, label, o = {}]) => (
                <Field key={k} label={label} hint={o.hint}>
                  {o.area ? (
                    <textarea rows={o.area} value={f[k] ?? ''} onChange={(e) => setF({ ...f, [k]: e.target.value })} />
                  ) : (
                    <input type={o.type || 'text'} maxLength={o.max} value={f[k] ?? ''} onChange={(e) => setF({ ...f, [k]: e.target.value })} />
                  )}
                </Field>
              ))}
            </div>
          ))}
        </div>
      )}
    </Drawer>
  )
}
