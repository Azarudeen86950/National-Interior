/** Admin data shared by more than one screen, so each is fetched once under one cache key. */
import { useQuery } from '@tanstack/react-query'

import { api } from '@/shared/api/client'

/**
 * The dashboard payload. The sidebar badges only need `kpis`, so they read it through `select`
 * from the same cached request the Dashboard page uses, instead of downloading it a second time.
 */
export const useDashboard = (options = {}) =>
  useQuery({ queryKey: ['admin', 'dashboard'], queryFn: () => api.get('/analytics/dashboard/').then((r) => r.data), ...options })

/** Every quotation for one enquiry (newest first). Used by the enquiry header and its Quotations tab. */
export const useLeadQuotations = (leadId) =>
  useQuery({
    queryKey: ['admin', 'quotations', { lead: Number(leadId) }],
    queryFn: () => api.get('/quotations/', { params: { lead: leadId, page_size: 100 } }).then((r) => r.data),
    enabled: !!leadId,
    // The enquiry header and its tab mount a moment apart; without this the second one refetches.
    // Saving or marking a quotation invalidates ['admin'], so edits still show at once.
    staleTime: 30_000,
  })
