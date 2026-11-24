import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { CheckCircle2, ExternalLink, RefreshCw, Unplug } from 'lucide-react'
import { useState } from 'react'

import { api, apiErrorMessage } from '@/shared/api/client'
import { formatDate, timeAgo } from '@/shared/format'
import { fieldErrors } from '@/shared/validate'

import { Badge, Btn, Field, useConfirm, useToast } from '../components/ui'

const KEY = ['admin', 'instagram']
const HELP = 'https://developers.facebook.com/docs/instagram-platform/instagram-api-with-instagram-login/get-started'

/**
 * Connects the business's Instagram account so its reels are pulled in automatically and play on the website.
 * Shown above the reel list on Website → Instagram reels.
 */
export function InstagramPanel() {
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
    <div className="ad-card ig-panel">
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
    </div>
  )
}
