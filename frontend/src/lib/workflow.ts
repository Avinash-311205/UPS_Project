import { initialSystems, workflowStorageKeys } from '../data/mockData'
import type { System, Modal } from '../types'
import type { UserRole } from '../auth/session'

export type ContinuityApproval = 'pending' | 'approved' | 'declined'

export function readSharedWorkflowValue(key: string): string | null {
  const sharedValue = window.localStorage.getItem(key)
  if (sharedValue !== null) return sharedValue

  const sessionValue = window.sessionStorage.getItem(key)
  if (sessionValue !== null) window.localStorage.setItem(key, sessionValue)
  return sessionValue
}

export function saveSharedWorkflowValue(key: string, value: string): void {
  window.localStorage.setItem(key, value)
  window.sessionStorage.setItem(key, value)
}

export function removeSharedWorkflowValue(key: string): void {
  window.localStorage.removeItem(key)
  window.sessionStorage.removeItem(key)
}

export function restoreApproval(): ContinuityApproval {
  const savedApproval = readSharedWorkflowValue(workflowStorageKeys.approval)
  return savedApproval === 'approved' || savedApproval === 'declined' ? savedApproval : 'pending'
}

export function restoreSystems(): System[] {
  const isValidated = window.sessionStorage.getItem(workflowStorageKeys.permanentSystemsValidated) === 'true'
  const isIsolated = window.sessionStorage.getItem(workflowStorageKeys.isolated) === 'true'
  return initialSystems.map((system) => system.name === 'EDI Gateway'
    ? { ...system, status: isValidated ? 'Operational' : isIsolated ? 'Isolated' : system.status }
    : system)
}

export function roleCanPerformAction(role: UserRole, action: Modal): boolean {
  if (!action) return false
  if (action === 'approve' || action === 'decline') return role === 'operations-manager'
  if (action === 'isolate' || action === 'restore' || action === 'reconcile') return role === 'security-admin'
  return false
}
