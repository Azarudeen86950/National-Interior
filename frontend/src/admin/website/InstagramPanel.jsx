import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { CheckCircle2, ExternalLink, Link2, Plus, RefreshCw, Unplug } from 'lucide-react'
import { useState } from 'react'

import { api, apiErrorMessage } from '@/shared/api/client'
import { formatDate, timeAgo } from '@/shared/format'
import { fieldErrors } from '@/shared/validate'

import { Badge, Btn, Field, useConfirm, useToast } from '../components/ui'

const KEY = ['admin', 'instagram']
const HELP = 'https://developers.facebook.com/docs/instagram-platform/instagram-api-with-instagram-login/get-started'

const REEL_LINK = /instagram\.com\/(?:[\w.]+\/)?(reels?|p|tv)\/[\w-]+/i

/**
 * Top of Website → Instagram reels: paste a reel link to put it on the website (the usual way), with the
 * optional automatic connection (needs a Meta access token) folded away underneath.
 */
export function InstagramPanel() {
  return (
    <>
      <AddByLink />
      <TokenPanel />
    </>
  )
}

/** Paste a reel link → the reel is added and goes live; its cover and caption are fetched by the server. */
function AddByLink() {
  const qc = useQueryClient()
  const toast = useToast()
  const [url, setUrl] = useState('')
  const [title, setTitle] = useState('')
  const [error, setError] = useState('')
  const add = useMutation({
    mutationFn: () => api.post('/cms/reels/', { url: url.trim(), title: title.trim(), is_published: true }).then((r) => r.data),
    onSuccess: (reel) => {
      setUrl('')
      setTitle('')
      qc.invalidateQueries({ queryKey: ['admin', 'cms', '/cms/reels/'] })
      qc.invalidateQueries({ queryKey: ['site'] })
      toast(reel.thumbnail ? `“${reel.title}” added — it’s playing on the website` : `“${reel.title}” added. Instagram didn’t share its cover — edit the reel to upload one.`)
    },
    onError: (e) => {
      const f = fieldErrors(e)
      setError(f.url || f.title || apiErrorMessage(e))
    },
  })
  const submit = (e) => {
    e.preventDefault()
    const u = url.trim()
    if (!u) return setError('Paste the reel’s link.')
    if (!REEL_LINK.test(u)) return setError('Use the link of a single reel, e.g. https://www.instagram.com/reel/ABC123/ (not your profile link).')
    if (title.length > 80) return setError('Keep the title under 80 characters.')
    setError('')
    add.mutate()
  }
  return (
    <form className="ad-card ig-add" onSubmit={submit} noValidate>
      <div>
        <h2>
          <Link2 size={18} /> Add a reel
        </h2>
        <p className="muted small">On Instagram, open the reel → ⋯ (or Share) → Copy link, and paste it here. It plays in the “See our work in action” section of the Projects page.</p>
      </div>
      <div className="ig-add-row">
        <Field label="Reel link" error={error}>
          <input
            type="url"
            inputMode="url"
            placeholder="https://www.instagram.com/reel/…"
            value={url}
            maxLength={500}
            aria-invalid={!!error}
            onChange={(e) => {
              setUrl(e.target.value)
              setError('')
            }}
          />
        </Field>
        <Field label="Title (optional)" hint="Leave blank to use the reel’s caption.">
          <input value={title} maxLength={80} onChange={(e) => setTitle(e.target.value)} />
        </Field>
        <Btn kind="pri" type="submit" icon={Plus} disabled={add.isPending}>
          {add.isPending ? 'Adding…' : 'Add reel'}
        </Btn>
      </div>
    </form>
  )
}

/** Optional: connect the account with a Meta token so every new reel is pulled in automatically. */
function TokenPanel() {
  const qc = useQueryClient()
  const toast = useToast()
  const confirm = useConfirm()
  const [token, setToken] = useState('')
  const [error, setError] = useState('')
  const [editing, setEditing] = useState(false)
  const { data: st } = useQuery({ queryKey: KEY, queryFn: () => api.get('/cms/instagram/').then((r) => r.data) })

  const done = (data, msg) => {
    qc.setQueryData(KEY, data)
    qc.invalidateQueries({ queryKey: ['admin', 'cms', '/cms/reels/'] })
    qc.invalidateQueries({ queryKey: ['site'] })
    if (data.last_error) toast(`Instagram: ${data.last_error}`, 'bad')
    else toast(msg(data))
  }
  const connect = useMutation({
    mutationFn: () => api.patch('/cms/instagram/', { access_token: token.trim() }).then((r) => r.data),
    onSuccess: (data) => {
      setToken('')
      setEditing(false)
      done(data, (d) => `Connected @${d.username} — ${d.synced_reels} reels pulled in`)
    },
    onError: (e) => setError(fieldErrors(e).access_token || apiErrorMessage(e)),
  })
  const sync = useMutation({
    mutationFn: () => api.post('/cms/instagram/sync/').then((r) => r.data),
    onSuccess: (data) => done(data, (d) => `Up to date — ${d.synced_reels} reels from Instagram`),
    onError: (e) => toast(apiErrorMessage(e), 'bad'),
  })
  const disconnect = useMutation({
    mutationFn: () => api.delete('/cms/instagram/'),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: KEY })
      qc.invalidateQueries({ queryKey: ['admin', 'cms', '/cms/reels/'] })
      qc.invalidateQueries({ queryKey: ['site'] })
      toast('Instagram disconnected')
    },
  })

  const submit = (e) => {
    e.preventDefault()
    const t = token.trim()
    if (!t) return setError('Paste the access token.')
    if (!/^[A-Za-z0-9_\-.|]{20,1000}$/.test(t)) return setError("That doesn't look like an Instagram access token.")
    setError('')
    connect.mutate()
  }

  if (!st) return null
  const showForm = !st.connected || editing
  const expiresSoon = st.token_expires_at && new Date(st.token_expires_at) - Date.now() < 7 * 864e5

  return (
    <details className="ad-card ig-panel" open={st.connected || undefined}>
      <summary className="ig-panel-sum">
        {st.connected ? `Automatic sync is on (@${st.username})` : 'Or pull in every reel automatically (needs a Meta access token)'}
      </summary>
      <div className="ig-panel-head">
        <div>
          <h2>Instagram account</h2>
          {st.connected ? (
            <p className="muted small">
              <CheckCircle2 size={14} className="ok-i" /> Connected as <b>@{st.username}</b> · {st.synced_reels} reels ·{' '}
              {st.last_synced_at ? `updated ${timeAgo(st.last_synced_at)}` : 'not synced yet'}. New reels appear on the website by themselves.
            </p>
          ) : (
            <p className="muted small">Connect your account and your latest reels play right on the website, updated automatically.</p>
          )}
        </div>
        {st.connected && (
          <div className="ig-panel-actions">
            <Btn icon={RefreshCw} onClick={() => sync.mutate()} disabled={sync.isPending}>
              {sync.isPending ? 'Syncing…' : 'Sync now'}
            </Btn>
            {!editing && <Btn onClick={() => setEditing(true)}>Change token</Btn>}
            <Btn
              icon={Unplug}
              onClick={() => {
                if (confirm('Disconnect Instagram? Reels pulled from Instagram will be removed from the website. Reels you added by hand stay.'))
                  disconnect.mutate()
              }}
            >
              Disconnect
            </Btn>
          </div>
        )}
      </div>

      {st.connected && st.last_error && (
        <p className="ig-panel-err">
          <Badge tone="LOST">Sync problem</Badge> {st.last_error} The website keeps showing the last reels it pulled.
        </p>
      )}
      {st.connected && expiresSoon && !st.last_error && (
        <p className="ig-panel-err">
          <Badge tone="QUOTATION_SENT">Token</Badge> Expires {formatDate(st.token_expires_at)}. It renews by itself while the website is visited; if it lapses, paste a new one.
        </p>
      )}

      {showForm && (
        <form className="ig-panel-form" onSubmit={submit} noValidate>
          <Field
            label="Instagram access token"
            error={error}
            hint="Long-lived token for a Business or Creator account (Instagram API with Instagram login). It's stored on the server and never shown on the website."
          >
            <input
              type="password"
              autoComplete="off"
              spellCheck={false}
              value={token}
              maxLength={1000}
              placeholder="IGAA…"
              aria-invalid={!!error}
              onChange={(e) => {
                setToken(e.target.value)
                setError('')
              }}
            />
          </Field>
          <div className="ig-panel-actions">
            <Btn kind="pri" type="submit" disabled={connect.isPending}>
              {connect.isPending ? 'Checking with Instagram…' : st.connected ? 'Save new token' : 'Connect Instagram'}
            </Btn>
            {editing && (
              <Btn type="button" onClick={() => (setEditing(false), setToken(''), setError(''))}>
                Cancel
              </Btn>
            )}
            <a className="ig-panel-help" href={HELP} target="_blank" rel="noopener noreferrer">
              How to get a token <ExternalLink size={13} />
            </a>
          </div>
          <details className="ig-panel-steps">
            <summary>Step-by-step</summary>
            <ol>
              <li>Make sure the Instagram account is a Business or Creator account (Instagram app → Settings → Account type).</li>
              <li>
                At <b>developers.facebook.com</b> create an app, add the <b>Instagram</b> product and choose “API setup with Instagram login”.
              </li>
              <li>Under “Generate access tokens”, add your Instagram account and click <b>Generate token</b>.</li>
              <li>Copy the token, paste it above and click Connect. That&apos;s it — it renews itself.</li>
            </ol>
          </details>
        </form>
      )}
    </details>
  )
}
