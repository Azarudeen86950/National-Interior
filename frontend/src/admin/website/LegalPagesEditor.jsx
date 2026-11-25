import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Bold, ExternalLink, Heading2, List, RotateCcw, Save } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'

import { useContact } from '@/public/hooks'
import { fillText, LEGAL_TOKENS, LegalBody, legalTextValues, legalValues } from '@/public/legal'
import { api, apiErrorMessage } from '@/shared/api/client'
import { cx, formatDate } from '@/shared/format'
import { maxLen, required, useValidation } from '@/shared/validate'

import { Btn, Field, Loading, PageHead, useToast } from '../components/ui'

const PAGES = [
  ['privacy-policy', 'Privacy policy'],
  ['terms-and-conditions', 'Terms & conditions'],
]
const KNOWN = new Set(LEGAL_TOKENS.map(([k]) => k))
const unknownTokens = (v) => [...String(v || '').matchAll(/\{([^}\s]*)\}/g)].map((m) => m[1]).filter((k) => !KNOWN.has(k))
const tokenRule = (v) => {
  const bad = unknownTokens(v)
  return bad.length ? `Unknown placeholder ${bad.map((k) => `{${k}}`).join(', ')} — use one of the placeholders listed below.` : ''
}
const RULES = {
  title: [required('Give the page a title.'), maxLen(120), (v) => (String(v || '').replace(/\*/g, '').trim() ? '' : 'Give the page a title.')],
  intro: [maxLen(400), tokenRule],
  body: [required('The page needs some text.'), maxLen(30000), (v) => (String(v || '').trim().length < 50 ? 'Write at least a few sentences.' : ''), tokenRule],
}

/** Website → Legal pages: edit the privacy policy and terms & conditions, with a live preview. */
export default function LegalPagesEditor() {
  const qc = useQueryClient()
  const toast = useToast()
  const { settings, name } = useContact()
  const [slug, setSlug] = useState(PAGES[0][0])
  const [f, setF] = useState(null)
  const [dirty, setDirty] = useState(false)
  const [view, setView] = useState('edit') // phones: edit | preview
  const body = useRef(null)
  const v = useValidation(RULES)
  const { data: pages } = useQuery({ queryKey: ['admin', 'legal'], queryFn: () => api.get('/cms/legal/').then((r) => r.data) })
  const saved = pages?.find((p) => p.slug === slug)

  useEffect(() => {
    if (saved) {
      setF({ title: saved.title, intro: saved.intro, body: saved.body })
      setDirty(false)
      v.setErrors({})
    }
  }, [saved]) // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    if (!dirty) return undefined
    const warn = (e) => {
      e.preventDefault()
      e.returnValue = ''
    }
    addEventListener('beforeunload', warn)
    return () => removeEventListener('beforeunload', warn)
  }, [dirty])

  const store = (page, msg) => {
    qc.setQueryData(['admin', 'legal'], (old) => (old || []).map((p) => (p.slug === page.slug ? page : p)))
    qc.invalidateQueries({ queryKey: ['site', 'legal'] })
    setDirty(false)
    toast(msg)
  }
  const save = useMutation({
    mutationFn: () => api.patch(`/cms/legal/${slug}/`, { title: f.title.trim(), intro: f.intro.trim(), body: f.body.trim() }).then((r) => r.data),
    onSuccess: (page) => store(page, `${page.name} saved — it’s live on the website`),
    onError: (e) => v.fromServer(e) || toast(apiErrorMessage(e), 'bad'),
  })
  const reset = useMutation({
    mutationFn: () => api.post(`/cms/legal/${slug}/reset/`).then((r) => r.data),
    onSuccess: (page) => store(page, `${page.name} restored to the original text`),
    onError: (e) => toast(apiErrorMessage(e), 'bad'),
  })

  if (!pages || !f) return <Loading />
  const put = (k, val) => {
    setF((x) => ({ ...x, [k]: val }))
    setDirty(true)
    v.clear(k)
  }
  const switchTo = (next) => {
    if (next === slug) return
    if (dirty && !window.confirm('You have unsaved changes on this page. Switch anyway and lose them?')) return
    setSlug(next)
  }

  /** Wraps the selection (bold) or prefixes the selected lines (heading / bullet), keeping the cursor in place. */
  const format = (kind) => {
    const el = body.current
    const { selectionStart: a, selectionEnd: b, value } = el
    let next, caret
    if (kind === 'bold') {
      const sel = value.slice(a, b) || 'bold text'
      next = `${value.slice(0, a)}**${sel}**${value.slice(b)}`
      caret = [a + 2, a + 2 + sel.length]
    } else {
      const start = value.lastIndexOf('\n', a - 1) + 1
      const end = value.indexOf('\n', b) === -1 ? value.length : value.indexOf('\n', b)
      const prefix = kind === 'h' ? '## ' : '- '
      const lines = value
        .slice(start, end)
        .split('\n')
        .map((l) => (l.startsWith(prefix) ? l.slice(prefix.length) : prefix + l.replace(/^(## |- )/, '')))
      next = value.slice(0, start) + lines.join('\n') + value.slice(end)
      caret = [start, start + lines.join('\n').length]
    }
    put('body', next)
    requestAnimationFrame(() => {
      el.focus()
      el.setSelectionRange(...caret)
    })
  }
  const insertToken = (k) => {
    const el = body.current
    const { selectionStart: a, selectionEnd: b, value } = el
    const t = `{${k}}`
    put('body', value.slice(0, a) + t + value.slice(b))
    requestAnimationFrame(() => {
      el.focus()
      el.setSelectionRange(a + t.length, a + t.length)
    })
  }
  const text = legalTextValues(settings, name)
  const words = f.body.trim().split(/\s+/).filter(Boolean).length

  return (
    <>
      <PageHead title="Legal pages" sub="The privacy policy and terms & conditions, linked at the bottom right of every page. Changes go live as soon as you save.">
        <a className="abtn sec" href={`/${slug}`} target="_blank" rel="noopener noreferrer">
          <ExternalLink size={16} /> View on website
        </a>
        <Btn kind="pri" icon={Save} disabled={save.isPending || !dirty} onClick={() => v.check(f) && save.mutate()}>
          {save.isPending ? 'Saving…' : dirty ? 'Save' : 'Saved'}
        </Btn>
      </PageHead>

      <div className="lg-top">
        <div className="seg" role="tablist" aria-label="Page">
          {PAGES.map(([k, l]) => (
            <button key={k} role="tab" aria-selected={slug === k} className={cx(slug === k && 'on')} onClick={() => switchTo(k)}>
              {l}
            </button>
          ))}
        </div>
        <span className="muted small">
          Last updated {formatDate(saved.updated_on, { day: 'numeric', month: 'long', year: 'numeric' })}
          {dirty && <b className="lg-unsaved"> · Unsaved changes</b>}
        </span>
        <div className="seg lg-view" role="tablist" aria-label="View">
          <button role="tab" aria-selected={view === 'edit'} className={cx(view === 'edit' && 'on')} onClick={() => setView('edit')}>
            Edit
          </button>
          <button role="tab" aria-selected={view === 'preview'} className={cx(view === 'preview' && 'on')} onClick={() => setView('preview')}>
            Preview
          </button>
        </div>
      </div>

      <div className={cx('lg-grid', `show-${view}`)}>
        <form className="ad-card lg-edit" noValidate onSubmit={(e) => (e.preventDefault(), v.check(f) && save.mutate())}>
          <Field label="Page title *" hint="Wrap words in *stars* to show them in the accent colour, e.g. Privacy *Policy.*" error={v.errors.title}>
            <input maxLength={120} value={f.title} onChange={(e) => put('title', e.target.value)} />
          </Field>
          <Field label="Introduction" hint="One sentence under the title." error={v.errors.intro}>
            <textarea rows={2} maxLength={400} value={f.intro} onChange={(e) => put('intro', e.target.value)} />
          </Field>
          <Field label="Page text *" error={v.errors.body}>
            <div className="lg-tools" role="toolbar" aria-label="Formatting">
              <button type="button" onClick={() => format('h')} title="Heading — starts the line with ##">
                <Heading2 size={15} /> Heading
              </button>
              <button type="button" onClick={() => format('li')} title="Bullet — starts the line with -">
                <List size={15} /> Bullet
              </button>
              <button type="button" onClick={() => format('bold')} title="Bold — wraps the selection in **">
                <Bold size={15} /> Bold
              </button>
              <span className="muted small">{words.toLocaleString('en-IN')} words</span>
            </div>
            <textarea ref={body} className="lg-body" rows={24} maxLength={30000} spellCheck value={f.body} onChange={(e) => put('body', e.target.value)} />
          </Field>
          <div className="lg-help">
            <b className="small">Placeholders — tap to insert. They fill in from Website → Company &amp; contact, so the page stays up to date.</b>
            <div className="qchips">
              {LEGAL_TOKENS.map(([k, l]) => (
                <button type="button" key={k} onClick={() => insertToken(k)} title={l}>
                  {`{${k}}`}
                </button>
              ))}
            </div>
            <p className="muted small">
              Format: <code>## Heading</code> · <code>- bullet</code> · <code>**bold**</code> · a blank line starts a new paragraph. A “Contact us” box with your details is added at the end automatically.
            </p>
          </div>
          <div className="lg-foot">
            <Btn
              type="button"
              icon={RotateCcw}
              disabled={reset.isPending}
              onClick={() => window.confirm('Replace this page with the original text? Your edits to it will be lost.') && reset.mutate()}
            >
              Restore original text
            </Btn>
            <Btn kind="pri" icon={Save} type="submit" disabled={save.isPending || !dirty}>
              {save.isPending ? 'Saving…' : 'Save'}
            </Btn>
          </div>
        </form>

        <div className="ad-card lg-preview" aria-label="Preview">
          <span className="lg-preview-lbl">Preview</span>
          <h1 className="lg-ptitle">
            {f.title.split(/(\*[^*]+\*)/g).map((p, i) => (p.startsWith('*') && p.endsWith('*') && p.length > 2 ? <em key={i}>{p.slice(1, -1)}</em> : p))}
          </h1>
          {f.intro && <p className="lg-pintro">{fillText(f.intro, text)}</p>}
          <div className="lg-pbody">
            <LegalBody text={f.body} values={legalValues(settings, name)} />
          </div>
        </div>
      </div>
    </>
  )
}
