import { BellRing, Inbox, UserRoundCheck } from 'lucide-react'

import { SectionLayout } from '../components/kit'

/** Leads & clients: the enquiry pipeline, won customers and the follow-up diary as tabs. */
export default function LeadsLayout() {
  return (
    <SectionLayout
      kicker="Leads & clients"
      sub="New enquiries, the customers you’ve won, and every call or visit you’ve promised."
      base="/admin"
      tabs={[
        ['leads', 'Leads', Inbox],
        ['clients', 'Clients', UserRoundCheck],
        ['follow-ups', 'Follow-ups', BellRing],
      ]}
    />
  )
}
