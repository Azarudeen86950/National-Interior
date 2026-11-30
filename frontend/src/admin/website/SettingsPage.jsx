import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useEffect, useState } from 'react'

import { api, apiErrorMessage } from '@/shared/api/client'
import { gstin, name, phone, rulesFromFields, useValidation, whatsapp } from '@/shared/validate'

import { Btn, Loading, PageHead, useToast } from '../components/ui'
import { FormGrid, saveRecord } from './FormFields'

const HANDLE = (v) => (!v || /^@?[A-Za-z0-9._]{1,30}$/.test(String(v).trim()) ? '' : 'Use letters, numbers, dots and underscores, e.g. @national_interior_.')
const THIS_YEAR = new Date().getFullYear()
const ACCENT = 'Wrap words in *asterisks* for the italic accent.'
const PROMISES = (v) => {
  const lines = (v || []).map((l) => String(l).trim()).filter(Boolean)
  if (lines.length > 3) return 'Add up to 3 points.'
  const bad = lines.find((l) => !/^[^:]+:\s*\S/.test(l))
  return bad ? `Write each point as “Title: description” — check “${bad.slice(0, 40)}”.` : ''
}

const TABS = {
  company: {
    label: 'Company',
    fields: [
      { name: 'business_name', label: 'Business name', required: true, half: true, max: 120 },
      { name: 'owner_name', label: 'Owner / founder', required: true, half: true, max: 120, rules: [name] },
      { name: 'tagline', label: 'Tagline', required: true, max: 200 },
      { name: 'owner_title', label: 'Owner caption', required: true, max: 120, hint: 'Shown under the owner’s name on the home page.' },
      { name: 'owner_photo', label: 'Owner photo', type: 'image' },
      { name: 'legal_name', label: 'Registered legal name', half: true, max: 160, hint: 'Not shown on the website.' },
      { name: 'gstin', label: 'GSTIN', half: true, max: 15, rules: [gstin], placeholder: 'e.g. 33ABCDE1234F1Z5', hint: 'Not shown on the website. Printed on quotations when Quotation settings has no GSTIN.' },
      { name: 'year_established', label: 'Year established', type: 'number', min: 1950, max: THIS_YEAR },
    ],
  },
  contact: {
    label: 'Contact & location',
    fields: [
      { name: 'phone', label: 'Phone', half: true, max: 20, rules: [phone], placeholder: '+91 98765 43210' },
      { name: 'phone_2', label: 'Second phone', half: true, max: 20, rules: [phone] },
      { name: 'whatsapp', label: 'WhatsApp number', half: true, max: 20, rules: [whatsapp], placeholder: '919876543210', hint: 'Digits with country code. Turns on every WhatsApp button.' },
      { name: 'email', label: 'Email', type: 'email', half: true },
      { name: 'area', label: 'Area (short)', required: true, half: true, max: 160 },
      { name: 'service_area', label: 'Service area', required: true, half: true, max: 120 },
      { name: 'address', label: 'Full address with PIN', type: 'textarea', rows: 3, max: 500 },
      { name: 'business_hours', label: 'Working hours', max: 160, placeholder: 'Mon–Sat, 9:30 am – 7:00 pm' },
      { name: 'map_link', label: 'Google Maps link', type: 'url', max: 500 },
      { name: 'map_embed_url', label: 'Google Maps embed URL', type: 'url', max: 1000, hint: 'Google Maps → Share → Embed a map → copy only the src="…" link.' },
      { section: 'Social', name: 'instagram_url', label: 'Instagram URL', type: 'url', half: true, max: 200 },
      { name: 'instagram_handle', label: 'Instagram handle', half: true, max: 60, rules: [HANDLE] },
      { name: 'facebook_url', label: 'Facebook URL', type: 'url', half: true, max: 200 },
      { name: 'youtube_url', label: 'YouTube URL', type: 'url', half: true, max: 200 },
    ],
  },
  home: {
    label: 'Home page',
    fields: [
      { name: 'hero_location', label: 'Hero location pill', required: true, max: 160 },
      { name: 'hero_title', label: 'Hero headline', required: true, half: true, max: 120 },
      { name: 'hero_title_accent', label: 'Hero headline (italic line)', required: true, half: true, max: 120 },
      { name: 'hero_subtitle', label: 'Hero text', type: 'textarea', rows: 3, required: true, max: 300 },
      { section: 'Before / after slider', name: 'before_image', label: 'Before photo', type: 'image', half: true },
      { name: 'after_image', label: 'After photo', type: 'image', half: true },
      { section: 'Numbers (0 hides a number)', name: 'stat_projects', label: 'Projects completed', type: 'number', half: true, max: 100000 },
      { name: 'stat_years', label: 'Years of experience', type: 'number', half: true, max: 100 },
      { name: 'stat_clients', label: 'Happy families', type: 'number', max: 100000 },
    ],
  },
  services: {
    label: 'Services page',
    fields: [
      { section: 'Top of the page', name: 'services_title', label: 'Heading', required: true, max: 160, hint: ACCENT },
      { name: 'services_lead', label: 'Text under the heading', type: 'textarea', rows: 2, required: true, max: 400 },
      { section: 'UPVC Works and Plywood Works', name: 'upvc_intro', label: 'UPVC Works intro', type: 'textarea', rows: 2, required: true, max: 400, hint: 'Shown beside the “UPVC Works” heading. The service cards themselves are under Website → Services.' },
      { name: 'plywood_intro', label: 'Plywood Works intro', type: 'textarea', rows: 2, required: true, max: 400 },
      { section: 'What you can count on', name: 'promises_title', label: 'Heading', required: true, max: 160, hint: ACCENT },
      { name: 'promises', label: 'Points (up to 3)', type: 'lines', rows: 4, rules: [PROMISES], hint: 'One per line, as “Title: description”. {business_name} fills in your business name.' },
      { section: 'UPVC & Plywood comparison', name: 'materials_title', label: 'Heading', required: true, max: 160, hint: `${ACCENT} The material cards and table are under Website → Materials.` },
      { name: 'materials_intro', label: 'Intro', type: 'textarea', rows: 2, required: true, max: 400 },
      { section: 'Our process', name: 'process_title', label: 'Heading', required: true, max: 160, hint: `${ACCENT} The steps are under Website → Process steps — update the number here if you add or remove one.` },
      { name: 'process_intro', label: 'Intro', type: 'textarea', rows: 2, required: true, max: 400 },
      {
        section: 'Free consultation banner',
        name: 'cta_title',
        label: 'Heading',
        required: true,
        max: 160,
        hint: 'Also shown at the bottom of the Home and About pages. Project pages use their own heading.',
      },
      { name: 'cta_text', label: 'Text', type: 'textarea', rows: 3, required: true, max: 400, hint: '{business_name} fills in your business name.' },
      { name: 'cta_image', label: 'Background photo', type: 'image' },
    ],
  },
  about: {
    label: 'About',
    fields: [
      { name: 'about_title', label: 'Heading', required: true, max: 160, hint: 'Wrap words in *asterisks* for the italic accent, e.g. A Personal Approach to *Every Home.*' },
      { name: 'about_body', label: 'Short intro (home page)', type: 'textarea', rows: 4, max: 2000 },
      { name: 'about_story', label: 'Our story (About page)', type: 'textarea', rows: 10, max: 10000, hint: 'Blank line = new paragraph.' },
      { name: 'about_image', label: 'Main photo', type: 'image', half: true },
      { name: 'about_image_2', label: 'Second photo', type: 'image', half: true },
      { section: 'Search engines', name: 'seo_description', label: 'Site description for Google', type: 'textarea', rows: 2, max: 180 },
    ],
  },
}

const ALL_FIELDS = Object.values(TABS).flatMap((t) => t.fields)
const RULES = rulesFromFields(ALL_FIELDS)
const tabOf = (field) => Object.keys(TABS).find((k) => TABS[k].fields.some((f) => f.name === field))

export default function SettingsPage() {
  const qc = useQueryClient()
  const toast = useToast()
  const [tab, setTab] = useState('company')
  const { data, isLoading } = useQuery({ queryKey: ['admin', 'cms', 'settings'], queryFn: () => api.get('/cms/settings/').then((r) => r.data) })
  const [values, setValues] = useState(null)
  const v = useValidation(RULES)
  useEffect(() => {
    if (data) setValues(data)
  }, [data])

  const save = useMutation({
    mutationFn: () => saveRecord({ endpoint: '/cms/settings/', id: 'singleton', fields: ALL_FIELDS, values, initial: data }),
    onSuccess: (fresh) => {
      qc.setQueryData(['admin', 'cms', 'settings'], fresh)
      qc.invalidateQueries({ queryKey: ['site'] })
      toast('Website details saved')
    },
    onError: (e) => {
      if (v.fromServer(e)) {
        const first = Object.keys(e.response.data).map(tabOf).find(Boolean)
        if (first) setTab(first)
        toast('Please fix the highlighted fields.', 'bad')
      } else toast(apiErrorMessage(e), 'bad')
    },
  })
  /** Validates every tab; if something is wrong on another tab, opens that tab first. */
  const submit = () => {
    if (v.check(values)) return save.mutate()
    const bad = Object.keys(TABS).filter((k) => TABS[k].fields.some((f) => f.name && RULES[f.name]?.some((r) => r(values[f.name], values))))
    if (bad.length && !bad.includes(tab)) setTab(bad[0])
    toast(`Please fix the highlighted fields${bad.length > 1 ? ` (${bad.map((k) => TABS[k].label).join(', ')})` : ''}.`, 'bad')
  }

  if (isLoading || !values) return <Loading />
  return (
    <>
      <PageHead title="Company & contact" sub="Details used across the whole website.">
        <Btn kind="pri" onClick={submit} disabled={save.isPending}>
          {save.isPending ? 'Saving…' : 'Save changes'}
        </Btn>
      </PageHead>
      <div className="chips-f" style={{ marginBottom: 16 }}>
        {Object.entries(TABS).map(([k, t]) => {
          const n = t.fields.filter((f) => v.errors[f.name]).length
          return (
            <button key={k} className={tab === k ? 'on' : ''} onClick={() => setTab(k)}>
              {t.label}
              {n > 0 && <span className="err-t"> · {n}</span>}
            </button>
          )
        })}
      </div>
      <form
        className="ad-card ad-form"
        style={{ maxWidth: 820 }}
        noValidate
        onSubmit={(e) => {
          e.preventDefault()
          submit()
        }}
      >
        <FormGrid
          fields={TABS[tab].fields}
          values={values}
          errors={v.errors}
          set={(k, val) => {
            setValues((x) => ({ ...x, [k]: val }))
            v.clear(k)
          }}
        />
        <div>
          <Btn kind="pri" type="submit" disabled={save.isPending}>
            Save changes
          </Btn>
        </div>
      </form>
    </>
  )
}
