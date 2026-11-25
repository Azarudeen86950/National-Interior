import { useQuery } from '@tanstack/react-query'

import { api } from '@/shared/api/client'

const get = (url, params) => api.get(url, { params }).then((r) => r.data)
// Short enough that edits made in Website details show up within a minute (and as soon as a visitor
// returns to the tab); every page load fetches fresh data anyway.
const opts = { staleTime: 60 * 1000, refetchOnWindowFocus: true }

export const useSettings = () => useQuery({ queryKey: ['site', 'settings'], queryFn: () => get('/website/settings/'), ...opts })
export const useHome = () => useQuery({ queryKey: ['site', 'home'], queryFn: () => get('/website/home/'), ...opts })
export const useServices = (params) => useQuery({ queryKey: ['site', 'services', params], queryFn: () => get('/website/services/', params), ...opts })
export const useService = (slug) => useQuery({ queryKey: ['site', 'service', slug], queryFn: () => get(`/website/services/${slug}/`), enabled: !!slug, retry: false, ...opts })
export const useProjects = (params) => useQuery({ queryKey: ['site', 'projects', params], queryFn: () => get('/website/projects/', params), ...opts })
export const useProject = (slug) => useQuery({ queryKey: ['site', 'project', slug], queryFn: () => get(`/website/projects/${slug}/`), enabled: !!slug, retry: false, ...opts })
export const useFaqs = (params) => useQuery({ queryKey: ['site', 'faqs', params], queryFn: () => get('/website/faqs/', params), ...opts })
export const useProcess = () => useQuery({ queryKey: ['site', 'process'], queryFn: () => get('/website/process/'), ...opts })
export const useMaterials = () => useQuery({ queryKey: ['site', 'materials'], queryFn: () => get('/website/materials/'), ...opts })
export const useTestimonials = () => useQuery({ queryKey: ['site', 'testimonials'], queryFn: () => get('/website/testimonials/'), ...opts })
export const useReels = () => useQuery({ queryKey: ['site', 'reels'], queryFn: () => get('/website/reels/'), ...opts })

export const useLegal = (slug) => useQuery({ queryKey: ['site', 'legal', slug], queryFn: () => get(`/website/legal/${slug}/`), retry: false, ...opts })
export const submitEnquiry = (data) => api.post('/website/enquiry/', data).then((r) => r.data)

/** Project filter buttons, in display order. Keys match WorkCategory on the backend. */
export const PROJECT_FILTERS = [
  ['ALL', 'All Projects'],
  ['KITCHEN', 'Kitchens'],
  ['WARDROBE', 'Wardrobes'],
  ['WINDOWS', 'Windows & Doors'],
  ['LIVING', 'TV & Living'],
  ['FULL_HOME', 'Full Homes'],
]

export const LINES = [
  ['UPVC', 'UPVC Works'],
  ['POLYWOOD', 'Polywood Works'],
]
