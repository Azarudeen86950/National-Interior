import { api, toFormData } from '@/shared/api/client'

import { Field, ImageInput, LinesInput, RowsInput, Toggle } from '../components/ui'

/** Renders one field from a CMS schema entry. */
export function FormField({ f, value, onChange, error }) {
  const common = { value: value ?? '', onChange: (e) => onChange(e.target.value) }
  let input
  switch (f.type) {
    case 'textarea':
      input = <textarea rows={f.rows || 4} {...common} maxLength={f.max} placeholder={f.placeholder} />
      break
    case 'select':
      input = (
        <select {...common}>
          {f.blank && <option value="">—</option>}
          {(typeof f.options === 'function' ? f.options() : f.options).map(([k, l]) => (
            <option key={k} value={k}>
              {l}
            </option>
          ))}
        </select>
      )
      break
    case 'bool':
      return <Toggle checked={!!value} onChange={onChange} label={f.label} />
    case 'image':
      input = <ImageInput value={value} onChange={onChange} />
      break
    case 'lines':
      input = <LinesInput value={value || []} onChange={onChange} placeholder={f.placeholder} rows={f.rows} />
      break
    case 'rows':
      input = <RowsInput value={value || []} onChange={onChange} />
      break
    case 'number':
      input = <input type="number" step="1" min={f.min ?? 0} max={f.max} value={value ?? ''} onChange={(e) => onChange(e.target.value === '' ? null : Number(e.target.value))} />
      break
    case 'date':
      input = <input type="date" value={value || ''} onChange={(e) => onChange(e.target.value || null)} />
      break
    case 'email':
    case 'url':
      input = <input type={f.type} {...common} maxLength={f.max ?? (f.type === 'url' ? 500 : 254)} placeholder={f.placeholder ?? (f.type === 'url' ? 'https://…' : undefined)} />
      break
    default:
      input = <input {...common} required={f.required} maxLength={f.max} placeholder={f.placeholder} />
  }
  return (
    <Field label={`${f.label}${f.required ? ' *' : ''}`} hint={f.hint} error={error}>
      {input}
    </Field>
  )
}

/** Lays fields out in rows: fields marked `half` pair up two per row. */
export function FormGrid({ fields, values, set, errors = {} }) {
  const out = []
  for (let i = 0; i < fields.length; i++) {
    const f = fields[i]
    const n = fields[i + 1]
    if (f.section) {
      out.push(
        <h3 key={`s-${f.section}`} style={{ marginTop: 10 }}>
          {f.section}
        </h3>,
      )
    }
    if (!f.name) continue
    if (f.half && n?.half && !n.section) {
      out.push(
        <div className="row" key={f.name}>
          <FormField f={f} value={values[f.name]} onChange={(v) => set(f.name, v)} error={errors[f.name]} />
          <FormField f={n} value={values[n.name]} onChange={(v) => set(n.name, v)} error={errors[n.name]} />
        </div>,
      )
      i++
    } else {
      out.push(<FormField key={f.name} f={f} value={values[f.name]} onChange={(v) => set(f.name, v)} error={errors[f.name]} />)
    }
  }
  return out
}

/**
 * Saves a CMS record in two steps: data as JSON, then any changed photos as multipart.
 * `initial` holds the server copy so unchanged photos are not re-sent.
 */
export async function saveRecord({ endpoint, id, fields, values, initial = {} }) {
  const data = {}
  const files = {}
  fields.forEach((f) => {
    if (!f.name) return
    const v = values[f.name]
    if (f.type === 'image') {
      if (v instanceof File) files[f.name] = v
      else if (v === null && initial[f.name]) files[`clear_${f.name}`] = 'true'
    } else if (v !== undefined) {
      data[f.name] = v
    }
  })
  // `endpoint` without an id is a singleton (site settings): always PATCH it.
  const singleton = id === 'singleton'
  const url = singleton ? endpoint : id ? `${endpoint}${id}/` : endpoint
  let res = singleton || id ? await api.patch(url, data) : await api.post(url, data)
  if (Object.keys(files).length) {
    res = await api.patch(singleton ? endpoint : `${endpoint}${res.data.id}/`, toFormData(files))
  }
  return res.data
}
