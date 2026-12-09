import type { Modal } from '../types'
import type { UserRole } from '../auth/session'

export type ContinuityApproval = 'pending' | 'approved' | 'declined'

export const workflowStorageKeys = {
  isolated: 'resiliencex-workflow-isolated',
  permanentSystemsValidated: 'resiliencex-workflow-systems-validated',
  reconciled: 'resiliencex-workflow-reconciled',
}

export function roleCanPerformAction(role: UserRole, action: Modal): boolean {
  return role === 'security-admin' &&
    (action === 'isolate' || action === 'restore' || action === 'reconcile')
}
