import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useEffect, useState } from 'react'

import { api, apiErrorMessage } from '@/shared/api/client'

import { Btn, Loading, PageHead, useToast } from '../components/ui'
import { FormGrid, saveRecord } from './FormFields'

const TABS = {
  company: {
    label: 'Company',
    fields: [
      { name: 'business_name', label: 'Business name', required: true, half: true },
      { name: 'owner_name', label: 'Owner / founder', half: true },
      { name: 'tagline', label: 'Tagline' },
      { name: 'owner_title', label: 'Owner caption', hint: 'Shown under the owner’s name on the home page.' },
      { name: 'owner_photo', label: 'Owner photo', type: 'image' },
      { name: 'legal_name', label: 'Registered legal name', half: true, hint: 'Not shown on the website.' },
      { name: 'gstin', label: 'GSTIN', half: true, max: 15 },
      { name: 'year_established', label: 'Year established', type: 'number', min: 1950, max: 2100 },
    ],
  },
  contact: {
    label: 'Contact & location',
    fields: [
      { name: 'phone', label: 'Phone', half: true, placeholder: '+91 98765 43210' },
      { name: 'phone_2', label: 'Second phone', half: true },
      { name: 'whatsapp', label: 'WhatsApp number', half: true, placeholder: '919876543210', hint: 'Digits with country code. Turns on every WhatsApp button.' },
      { name: 'email', label: 'Email', type: 'email', half: true },
      { name: 'area', label: 'Area (short)', half: true },
      { name: 'service_area', label: 'Service area', half: true },
      { name: 'address', label: 'Full address with PIN', type: 'textarea', rows: 3 },
      { name: 'business_hours', label: 'Working hours', placeholder: 'Mon–Sat, 9:30 am – 7:00 pm' },
      { name: 'map_link', label: 'Google Maps link', type: 'url' },
      { name: 'map_embed_url', label: 'Google Maps embed URL', type: 'url', hint: 'Google Maps → Share → Embed a map → copy only the src="…" link.' },
      { section: 'Social', name: 'instagram_url', label: 'Instagram URL', type: 'url', half: true },
      { name: 'instagram_handle', label: 'Instagram handle', half: true },
      { name: 'facebook_url', label: 'Facebook URL', type: 'url', half: true },
      { name: 'youtube_url', label: 'YouTube URL', type: 'url', half: true },
    ],
  },
  home: {
    label: 'Home page',
    fields: [
      { name: 'hero_location', label: 'Hero location pill' },
      { name: 'hero_title', label: 'Hero headline', half: true },
      { name: 'hero_title_accent', label: 'Hero headline (italic line)', half: true },
      { name: 'hero_subtitle', label: 'Hero text', type: 'textarea', rows: 3 },
      { section: 'Before / after slider', name: 'before_image', label: 'Before photo', type: 'image', half: true },
      { name: 'after_image', label: 'After photo', type: 'image', half: true },
      { section: 'Numbers (0 hides a number)', name: 'stat_projects', label: 'Projects completed', type: 'number', half: true },
      { name: 'stat_years', label: 'Years of experience', type: 'number', half: true },
      { name: 'stat_clients', label: 'Happy families', type: 'number' },
      { section: 'Call-to-action banner', name: 'cta_image', label: 'Background photo', type: 'image' },
    ],
  },
  about: {
    label: 'About',
    fields: [
      { name: 'about_title', label: 'Heading', hint: 'Wrap words in *asterisks* for the italic accent, e.g. A Personal Approach to *Every Home.*' },
      { name: 'about_body', label: 'Short intro (home page)', type: 'textarea', rows: 4 },
      { name: 'about_story', label: 'Our story (About page)', type: 'textarea', rows: 10, hint: 'Blank line = new paragraph.' },
      { name: 'about_image', label: 'Main photo', type: 'image', half: true },
      { name: 'about_image_2', label: 'Second photo', type: 'image', half: true },
      { section: 'Search engines', name: 'seo_description', label: 'Site description for Google', type: 'textarea', rows: 2, max: 180 },
    ],
  },
}

export default function SettingsPage() {
  const qc = useQueryClient()
  const toast = useToast()
  const [tab, setTab] = useState('company')
  const { data, isLoading } = useQuery({ queryKey: ['admin', 'cms', 'settings'], queryFn: () => api.get('/cms/settings/').then((r) => r.data) })
  const [values, setValues] = useState(null)
  useEffect(() => {
    if (data) setValues(data)
  }, [data])

  const save = useMutation({
    mutationFn: () => saveRecord({ endpoint: '/cms/settings/', id: 'singleton', fields: Object.values(TABS).flatMap((t) => t.fields), values, initial: data }),
    onSuccess: (fresh) => {
      qc.setQueryData(['admin', 'cms', 'settings'], fresh)
      qc.invalidateQueries({ queryKey: ['site'] })
      toast('Website details saved')
    },
    onError: (e) => toast(apiErrorMessage(e), 'bad'),
  })

  if (isLoading || !values) return <Loading />
  return (
    <>
      <PageHead title="Company & contact" sub="Details used across the whole website.">
        <Btn kind="pri" onClick={() => save.mutate()} disabled={save.isPending}>
          {save.isPending ? 'Saving…' : 'Save changes'}
        </Btn>
      </PageHead>
      <div className="chips-f" style={{ marginBottom: 16 }}>
        {Object.entries(TABS).map(([k, t]) => (
          <button key={k} className={tab === k ? 'on' : ''} onClick={() => setTab(k)}>
            {t.label}
          </button>
        ))}
      </div>
      <form
        className="ad-card ad-form"
        style={{ maxWidth: 820 }}
        onSubmit={(e) => {
          e.preventDefault()
          save.mutate()
        }}
      >
        <FormGrid fields={TABS[tab].fields} values={values} set={(k, v) => setValues((x) => ({ ...x, [k]: v }))} />
        <div>
          <Btn kind="pri" type="submit" disabled={save.isPending}>
            Save changes
          </Btn>
        </div>
      </form>
    </>
  )
}
