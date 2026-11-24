import { BookOpen, FileText, NotebookTabs, PieChart, ReceiptIndianRupee, Settings, Wallet } from 'lucide-react'

import { useAuth } from '@/shared/auth/AuthContext'

import { SectionLayout } from '../components/kit'

/** Accounts & billing: invoices, quotations, receipts, expenses, ledger, reports and settings as tabs. */
export const ACCOUNT_TABS = [
  ['invoices', 'Invoices', FileText, { roles: ['OWNER', 'MANAGER'] }],
  ['quotations', 'Quotations', NotebookTabs, {}],
  ['receipts', 'Receipts', ReceiptIndianRupee, { roles: ['OWNER', 'MANAGER'] }],
  ['expenses', 'Expenses', Wallet, { roles: ['OWNER', 'MANAGER'] }],
  ['ledger', 'Ledger', BookOpen, { roles: ['OWNER', 'MANAGER'] }],
  ['reports', 'Reports', PieChart, { roles: ['OWNER', 'MANAGER'] }],
  ['settings', 'Settings', Settings, { roles: ['OWNER', 'MANAGER'] }],
]

export default function AccountsLayout() {
  const { hasRole } = useAuth()
  const tabs = ACCOUNT_TABS.filter(([, , , o]) => !o.roles || hasRole(...o.roles))
  return <SectionLayout kicker="Accounts & billing" sub="Invoices, payments, expenses and GST — numbered per financial year (April–March)." tabs={tabs} base="/admin/accounts" />
}
