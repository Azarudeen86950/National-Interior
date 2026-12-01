import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { ChevronDown, ChevronUp, ExternalLink, Pencil, Plus, Trash2, Upload } from 'lucide-react'
import { useMemo, useState } from 'react'

import { Media } from '@/public/components/ui'
import { api, apiErrorMessage, toFormData } from '@/shared/api/client'
import { cx } from '@/shared/format'
import { IMAGE_ACCEPT, imageFileError, rulesFromFields, useValidation } from '@/shared/validate'

import { Badge, Btn, Drawer, Empty, Loading, PageHead, Toggle, useToast } from '../components/ui'
import { FormGrid, saveRecord } from './FormFields'

function Gallery({ cfg, item }) {
  const qc = useQueryClient()
  const toast = useToast()
  const [busy, setBusy] = useState(false)
  const images = item.images || []
  const refresh = () => qc.invalidateQueries({ queryKey: ['admin', 'cms', cfg.endpoint] })

  const upload = async (picked) => {
    const bad = [...picked].map(imageFileError).filter(Boolean)
    bad.forEach((msg) => toast(msg, 'bad'))
    const files = [...picked].filter((file) => !imageFileError(file))
    if (!files.length) return
    setBusy(true)
    try {
      for (const [i, file] of [...files].entries()) {
        await api.post(cfg.gallery.endpoint, toFormData({ [cfg.gallery.fk]: item.id, image: file, order: images.length + i }))
      }
      toast(`${files.length} photo${files.length > 1 ? 's' : ''} added`)
      refresh()
    } catch (e) {
      toast(apiErrorMessage(e), 'bad')
    } finally {
      setBusy(false)
    }
  }
  const remove = async (id) => {
    if (!window.confirm('Remove this photo?')) return
    await api.delete(`${cfg.gallery.endpoint}${id}/`)
    refresh()
  }

  return (
    <div>
      <h3 style={{ margin: '10px 0' }}>Gallery photos</h3>
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill,minmax(110px,1fr))', gap: 10 }}>
        {images.map((im) => (
          <div key={im.id} style={{ position: 'relative', aspectRatio: '4/3', borderRadius: 10, overflow: 'hidden' }}>
            <img src={im.image} alt="" style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
            <button
              type="button"
              onClick={() => remove(im.id)}
              style={{ position: 'absolute', top: 6, right: 6, background: '#fff', borderRadius: 8, padding: 4, display: 'grid' }}
              aria-label="Remove photo"
            >
              <Trash2 size={14} color="#b04a35" />
            </button>
          </div>
        ))}
        <label className="imgin" style={{ aspectRatio: '4/3', justifyContent: 'center', cursor: 'pointer', flexDirection: 'column', gap: 4 }}>
          {busy ? <span className="ad-spin" /> : <Upload size={18} />}
          <small className="muted">{busy ? 'Uploading…' : 'Add photos'}</small>
          <input
            type="file"
            accept={IMAGE_ACCEPT}
            multiple
            hidden
            disabled={busy}
            onChange={(e) => {
              if (e.target.files.length) upload(e.target.files)
              e.target.value = ''
            }}
          />
        </label>
      </div>
    </div>
  )
}

function Editor({ cfg, item, fields, list, onClose }) {
  const qc = useQueryClient()
  const toast = useToast()
  const [values, setValues] = useState(() => ({ ...cfg.defaults, ...(item || {}) }))
  const [saved, setSaved] = useState(item)
  // Some content types hide fields for certain items (e.g. a synced reel's link comes from Instagram).
  const shown = useMemo(() => (cfg.editFields ? cfg.editFields(fields, item) : fields), [cfg, fields, item])
  const rules = useMemo(() => rulesFromFields(shown), [shown])
  const v = useValidation(rules)
  const set = (k, val) => {
    setValues((x) => ({ ...x, [k]: val }))
    v.clear(k)
  }
  const save = useMutation({
    mutationFn: () => saveRecord({ endpoint: cfg.endpoint, id: saved?.id, fields: shown, values, initial: saved || {} }),
    onSuccess: (data) => {
      qc.invalidateQueries({ queryKey: ['admin', 'cms', cfg.endpoint] })
      qc.invalidateQueries({ queryKey: ['site'] })
      toast(`${cfg.singular[0].toUpperCase()}${cfg.singular.slice(1)} saved`)
      if (cfg.gallery && !saved) {
        // Stay open after creating, so photos can be added to the gallery.
        setSaved(data)
        setValues((x) => ({ ...x, ...data }))
      } else onClose()
    },
    onError: (e) => (v.fromServer(e) ? toast('Please fix the highlighted fields.', 'bad') : toast(apiErrorMessage(e), 'bad')),
  })
  // Gallery images live on the list query; read the fresh copy from it.
  const live = saved ? list.find((x) => x.id === saved.id) || saved : null

  return (
    <Drawer
      title={saved ? `Edit ${cfg.singular}` : `New ${cfg.singular}`}
      onClose={onClose}
      footer={
        <>
          <Btn onClick={onClose}>{saved && cfg.gallery && !item ? 'Done' : 'Cancel'}</Btn>
          <Btn kind="pri" type="submit" form="cms-form" disabled={save.isPending}>
            {save.isPending ? 'Saving…' : 'Save'}
          </Btn>
        </>
      }
    >
      <form
        id="cms-form"
        className="ad-form"
        noValidate
        onSubmit={(e) => {
          e.preventDefault()
          if (v.check(values)) save.mutate()
        }}
      >
        {cfg.editNote?.(item) && <p className="muted small">{cfg.editNote(item)}</p>}
        <FormGrid fields={shown} values={values} set={set} errors={v.errors} />
        {cfg.gallery &&
          (live ? (
            <Gallery cfg={cfg} item={live} />
          ) : (
            <p className="muted small">Save first, then add gallery photos.</p>
          ))}
      </form>
    </Drawer>
  )
}

export function CmsPage({ cfg }) {
  const qc = useQueryClient()
  const toast = useToast()
  const [editing, setEditing] = useState(null)
  const [filter, setFilter] = useState('')
  const key = ['admin', 'cms', cfg.endpoint]
  const { data: items = [], isLoading } = useQuery({ queryKey: key, queryFn: () => api.get(cfg.endpoint).then((r) => r.data) })
  const needsServices = cfg.fields.some((f) => f.optionsFrom === 'services')
  const { data: services = [] } = useQuery({
    queryKey: ['admin', 'cms', '/cms/services/'],
    queryFn: () => api.get('/cms/services/').then((r) => r.data),
    enabled: needsServices,
  })
  const fields = useMemo(
    () => cfg.fields.map((f) => (f.optionsFrom === 'services' ? { ...f, options: services.map((s) => [s.id, s.title]) } : f)),
    [cfg.fields, services],
  )

  const invalidate = () => {
    qc.invalidateQueries({ queryKey: key })
    qc.invalidateQueries({ queryKey: ['site'] })
  }
  const patch = useMutation({
    mutationFn: ({ id, body }) => api.patch(`${cfg.endpoint}${id}/`, body),
    onSuccess: invalidate,
    onError: (e) => toast(apiErrorMessage(e), 'bad'),
  })
  const del = useMutation({
    mutationFn: (id) => api.delete(`${cfg.endpoint}${id}/`),
    onSuccess: () => {
      invalidate()
      toast('Deleted')
    },
    onError: (e) => toast(apiErrorMessage(e), 'bad'),
  })
  const reorder = useMutation({
    mutationFn: (ids) => api.post(`${cfg.endpoint}reorder/`, { ids }),
    onMutate: (ids) => {
      qc.setQueryData(key, (old) => ids.map((id, i) => ({ ...old.find((x) => x.id === id), order: i })))
    },
    onSettled: invalidate,
  })

  const shown = filter ? items.filter((it) => String(it[cfg.filter.field]) === filter) : items
  const [drag, setDrag] = useState({ id: null, over: null })
  const dropOn = (targetId) => {
    const from = drag.id
    setDrag({ id: null, over: null })
    if (from == null || from === targetId) return
    const ids = items.map((x) => x.id).filter((x) => x !== from)
    ids.splice(ids.indexOf(targetId) + (items.findIndex((x) => x.id === from) < items.findIndex((x) => x.id === targetId) ? 1 : 0), 0, from)
    reorder.mutate(ids)
    toast('New order saved')
  }
  const move = (it, d) => {
    const ids = items.map((x) => x.id)
    const i = ids.indexOf(it.id)
    const j = i + d
    if (j < 0 || j >= ids.length) return
    ;[ids[i], ids[j]] = [ids[j], ids[i]]
    reorder.mutate(ids)
  }

  return (
    <>
      <PageHead title={cfg.title} sub={`${cfg.sub} Drag items (or use the arrows) to change their order on the website.`}>
        {!cfg.hideAdd && (
          <Btn kind="pri" icon={Plus} onClick={() => setEditing({})}>
            Add {cfg.singular}
          </Btn>
        )}
      </PageHead>
      {cfg.Panel && <cfg.Panel />}
      {cfg.filter && (
        <div className="chips-f" style={{ marginBottom: 14 }}>
          <button className={!filter ? 'on' : ''} onClick={() => setFilter('')}>
            All <span className="n">{items.length}</span>
          </button>
          {cfg.filter.options.map(([k, l]) => {
            const n = items.filter((it) => String(it[cfg.filter.field]) === String(k)).length
            return n ? (
              <button key={k} className={filter === String(k) ? 'on' : ''} onClick={() => setFilter(String(k))}>
                {l} <span className="n">{n}</span>
              </button>
            ) : null
          })}
        </div>
      )}
      {isLoading ? (
        <Loading />
      ) : !shown.length ? (
        <Empty>{cfg.empty || `Nothing here yet. Click “Add ${cfg.singular}” to create one.`}</Empty>
      ) : (
        <div className="cms-list">
          {shown.map((it, i) => {
            const t = cfg.thumb?.(it)
            const pos = items.findIndex((x) => x.id === it.id)
            return (
              <div
                key={it.id}
                className={cx('cms-item', !it.is_published && 'off', drag.id === it.id && 'lift', drag.over === it.id && drag.id !== it.id && 'drop-target')}
                draggable={!filter}
                onDragStart={(e) => {
                  e.dataTransfer.effectAllowed = 'move'
                  e.dataTransfer.setData('text/plain', String(it.id))
                  setDrag({ id: it.id, over: null })
                }}
                onDragOver={(e) => {
                  if (drag.id == null) return
                  e.preventDefault()
                  if (drag.over !== it.id) setDrag((d) => ({ ...d, over: it.id }))
                }}
                onDrop={(e) => {
                  e.preventDefault()
                  dropOn(it.id)
                }}
                onDragEnd={() => setDrag({ id: null, over: null })}
              >
                <div className="ord" title={filter ? 'Show “All” to reorder' : 'Drag to reorder'}>
                  <button disabled={filter || pos === 0} onClick={() => move(it, -1)} aria-label="Move up">
                    <ChevronUp size={16} />
                  </button>
                  <button disabled={filter || pos === items.length - 1} onClick={() => move(it, 1)} aria-label="Move down">
                    <ChevronDown size={16} />
                  </button>
                </div>
                {t ? (
                  <div className="thumb">
                    <Media image={t.image} art={t.art} options={t.options} />
                  </div>
                ) : (
                  <div className="thumb" style={{ display: 'grid', placeItems: 'center', fontFamily: 'DM Serif Display, serif', fontSize: '1.4rem', color: 'var(--teak)' }}>
                    {cfg.numbered ? String(i + 1).padStart(2, '0') : '?'}
                  </div>
                )}
                <div className="tt">
                  <b>{cfg.line(it)}</b>
                  <div className="muted">{cfg.meta(it)}</div>
                </div>
                <div className="abtns">
                  {!it.is_published && <Badge tone="off">Hidden</Badge>}
                  <Toggle checked={it.is_published} onChange={(v) => patch.mutate({ id: it.id, body: { is_published: v } })} label="" />
                  {cfg.publicUrl && it.is_published && (
                    <a className="abtn ghost icon" href={cfg.publicUrl(it)} target="_blank" rel="noopener noreferrer" title="View on website">
                      <ExternalLink size={16} />
                    </a>
                  )}
                  <Btn icon={Pencil} size="sm" onClick={() => setEditing(it)}>
                    Edit
                  </Btn>
                  <Btn kind="ghost" icon={Trash2} onClick={() => window.confirm(`Delete this ${cfg.singular}? This cannot be undone.`) && del.mutate(it.id)} title="Delete" />
                </div>
              </div>
            )
          })}
        </div>
      )}
      {editing && <Editor cfg={cfg} fields={fields} list={items} item={editing.id ? editing : null} onClose={() => setEditing(null)} />}
    </>
  )
}
