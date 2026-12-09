import type { Page } from '../types'
import type { UserRole } from '../auth/session'

export const navItems: { label: Page; icon: string; group: string }[] = [
  { label: 'Overview', icon: 'grid', group: 'WORKSPACE' },
  { label: 'Shipments', icon: 'package', group: 'WORKSPACE' },
  { label: 'Systems', icon: 'server', group: 'RESILIENCE' },
  { label: 'Dependencies', icon: 'network', group: 'RESILIENCE' },
  { label: 'Incidents', icon: 'shield', group: 'RESILIENCE' },
  { label: 'ImpactAnalysis', icon: 'activity', group: 'RESILIENCE' },
  { label: 'Operations', icon: 'layers', group: 'RESILIENCE' },
  { label: 'Continuity', icon: 'refresh', group: 'RESILIENCE' },
  { label: 'Recovery', icon: 'activity', group: 'RESILIENCE' },
]

export const pagesByRole: Record<UserRole, Page[]> = {
  'operations-manager': ['Overview', 'Shipments', 'Systems', 'Incidents', 'ImpactAnalysis', 'Operations', 'Continuity', 'Recovery'],
  'security-admin': ['Overview', 'Systems', 'Dependencies', 'Incidents', 'ImpactAnalysis', 'Continuity', 'Recovery'],
  'hub-operator': ['Overview', 'Shipments', 'Systems', 'Dependencies', 'Incidents', 'ImpactAnalysis', 'Continuity'],
}
