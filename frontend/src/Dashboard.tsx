import { useEffect, useMemo, useState } from 'react'
import type { AuthUser } from './auth/session'
import type { Modal, Page, Shipment } from './types'
import AppLayout from './components/AppLayout'
import ActionModal from './components/ActionModal'
import OverviewPage from './pages/Overview'
import SystemsPage from './pages/Systems'
import DependenciesPage from './pages/Dependencies'
import BusinessOperationsPage from './pages/BusinessOperations'
import IncidentsPage from './pages/Incidents'
import ImpactAnalysisPage from './pages/ImpactAnalysis'
import ShipmentsPage from './pages/Shipments'
import ContinuityPage from './pages/Continuity'
import RecoveryPage from './pages/Recovery'
import { initialShipments, operatorShipmentIds, pagesByRole, workflowStorageKeys } from './data/mockData'
import {
  readSharedWorkflowValue,
  removeSharedWorkflowValue,
  restoreApproval,
  roleCanPerformAction,
  saveSharedWorkflowValue,
} from './lib/workflow'
import './styles/commandCentre.css'

interface DashboardAppProps {
  user: AuthUser
  onLogout: () => void
}

export default function DashboardApp({ user, onLogout }: DashboardAppProps) {
  const [currentPage, setCurrentPage] = useState<Page>('Overview')
  const [navigationParam, setNavigationParam] = useState<string | null>(null)
  const [approval, setApproval] = useState(restoreApproval)
  const [continuityActive, setContinuityActive] = useState(
    () => readSharedWorkflowValue(workflowStorageKeys.continuityActive) === 'true',
  )
  const [isolated, setIsolated] = useState(
    () => window.sessionStorage.getItem(workflowStorageKeys.isolated) === 'true',
  )
  const [permanentSystemsValidated, setPermanentSystemsValidated] = useState(
    () => window.sessionStorage.getItem(workflowStorageKeys.permanentSystemsValidated) === 'true',
  )
  const [reconciled, setReconciled] = useState(
    () => window.sessionStorage.getItem(workflowStorageKeys.reconciled) === 'true',
  )
  const [pendingAction, setPendingAction] = useState<Modal>(null)
  const [shipments, setShipments] = useState<Shipment[]>(initialShipments)
  const [shipmentSearch, setShipmentSearch] = useState('')
  const [shipmentFilter, setShipmentFilter] = useState('All shipments')

  useEffect(() => {
    function syncContinuityState(event: StorageEvent) {
      if (event.storageArea !== window.localStorage) return

      if (event.key === workflowStorageKeys.approval) {
        const nextApproval: 'pending' | 'approved' | 'declined' =
          event.newValue === 'approved' || event.newValue === 'declined' ? event.newValue : 'pending'
        if (event.newValue === null) window.sessionStorage.removeItem(workflowStorageKeys.approval)
        setApproval(nextApproval)
      }

      if (event.key === workflowStorageKeys.continuityActive) {
        if (event.newValue === null) window.sessionStorage.removeItem(workflowStorageKeys.continuityActive)
        setContinuityActive(event.newValue === 'true')
      }
    }

    window.addEventListener('storage', syncContinuityState)
    return () => window.removeEventListener('storage', syncContinuityState)
  }, [])

  const canApprove = user.role === 'operations-manager'
  const canManageRecovery = user.role === 'security-admin'
  const canUpdateShipments = user.role === 'hub-operator'
  const visibleShipments = useMemo(() => {
    const assigned = canUpdateShipments
      ? shipments.filter((shipment) => operatorShipmentIds.includes(shipment.id))
      : shipments
    const query = shipmentSearch.trim().toLowerCase()
    return assigned.filter((shipment) => {
      const matchesFilter = shipmentFilter === 'All shipments' || shipment.status === shipmentFilter
      const matchesSearch = !query || [shipment.id, shipment.customer, shipment.destination, shipment.system]
        .some((value) => value.toLowerCase().includes(query))
      return matchesFilter && matchesSearch
    })
  }, [canUpdateShipments, shipmentFilter, shipmentSearch, shipments])

  function handleNavigate(page: Page, param?: string) {
    if (!pagesByRole[user.role].includes(page)) return
    setCurrentPage(page)
    setNavigationParam(param || null)
    // Scroll workspace to top on navigation
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }

  function handlePageChange(page: Page) {
    if (!pagesByRole[user.role].includes(page)) return
    setCurrentPage(page)
    setNavigationParam(null)
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }

  function confirmAction() {
    const action = pendingAction
    if (!action || !roleCanPerformAction(user.role, action)) return

    switch (action) {
      case 'isolate':
        setIsolated(true)
        window.sessionStorage.setItem(workflowStorageKeys.isolated, 'true')
        break
      case 'approve':
        setApproval('approved')
        setContinuityActive(true)
        saveSharedWorkflowValue(workflowStorageKeys.approval, 'approved')
        saveSharedWorkflowValue(workflowStorageKeys.continuityActive, 'true')
        break
      case 'decline':
        setApproval('declined')
        setContinuityActive(false)
        saveSharedWorkflowValue(workflowStorageKeys.approval, 'declined')
        removeSharedWorkflowValue(workflowStorageKeys.continuityActive)
        break
      case 'restore':
        setPermanentSystemsValidated(true)
        setIsolated(false)
        window.sessionStorage.setItem(workflowStorageKeys.permanentSystemsValidated, 'true')
        window.sessionStorage.removeItem(workflowStorageKeys.isolated)
        break
      case 'reconcile':
        setReconciled(true)
        window.sessionStorage.setItem(workflowStorageKeys.reconciled, 'true')
        break
    }

    setPendingAction(null)
  }

  function recordShipmentUpdate(shipmentId: string) {
    if (!canUpdateShipments || !continuityActive) return
    setShipments((current) => current.map((shipment) => shipment.id === shipmentId
      ? { ...shipment, lastUpdate: new Date().toLocaleString() }
      : shipment))
  }

  return (
    <AppLayout
      user={user}
      currentPage={currentPage}
      onPageChange={handlePageChange}
      onLogout={onLogout}
      continuityApproval={approval}
    >
      {currentPage === 'Overview' && <OverviewPage onNavigate={handleNavigate} role={user.role} />}
      {currentPage === 'Systems' && (
        <SystemsPage
          onNavigate={handleNavigate}
          canManage={user.role !== 'hub-operator'}
          canRunImpactAnalysis={pagesByRole[user.role].includes('ImpactAnalysis')}
        />
      )}
      {currentPage === 'Dependencies' && (
        <DependenciesPage
          onNavigate={handleNavigate}
          canManage={user.role !== 'hub-operator'}
        />
      )}
      {currentPage === 'Operations' && <BusinessOperationsPage onNavigate={handleNavigate} />}
      {currentPage === 'Incidents' && <IncidentsPage onNavigate={handleNavigate} />}
      {currentPage === 'ImpactAnalysis' && (
        <ImpactAnalysisPage
          initialSystemId={navigationParam}
          onNavigate={handleNavigate}
        />
      )}
      {currentPage === 'Shipments' && (
        <ShipmentsPage
          filteredShipments={visibleShipments}
          search={shipmentSearch}
          setSearch={setShipmentSearch}
          shipmentFilter={shipmentFilter}
          setShipmentFilter={setShipmentFilter}
          continuityActive={continuityActive}
          canUpdate={canUpdateShipments}
          onRecordUpdate={recordShipmentUpdate}
        />
      )}
      {currentPage === 'Continuity' && (
        <ContinuityPage
          canApprove={canApprove}
          approval={approval}
          continuityActive={continuityActive}
          shipments={shipments}
          onAction={setPendingAction}
          onPage={handlePageChange}
        />
      )}
      {currentPage === 'Recovery' && (
        <RecoveryPage
          canManageRecovery={canManageRecovery}
          isolated={isolated}
          continuityActive={continuityActive}
          permanentSystemsValidated={permanentSystemsValidated}
          reconciled={reconciled}
          onAction={setPendingAction}
          onPage={handlePageChange}
        />
      )}
      {pendingAction && <ActionModal modal={pendingAction} onConfirm={confirmAction} onClose={() => setPendingAction(null)} />}
    </AppLayout>
  )
}
