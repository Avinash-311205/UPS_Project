import { useCallback, useEffect, useMemo, useState } from 'react'
import type { AuthUser } from './auth/session'
import type { ContinuityPlan, Modal, Page, Shipment, TemporaryShipmentRecord } from './types'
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
import { pagesByRole } from './data/navigation'
import { roleCanPerformAction, workflowStorageKeys } from './lib/workflow'
import { api } from './services/api'
import { ErrorBanner, LoadingSpinner } from './components/CommonStates'
import './styles/commandCentre.css'

interface DashboardAppProps {
  user: AuthUser
  onLogout: () => void
}

export default function DashboardApp({ user, onLogout }: DashboardAppProps) {
  const [currentPage, setCurrentPage] = useState<Page>('Overview')
  const [navigationParam, setNavigationParam] = useState<string | null>(null)
  const [continuityPlans, setContinuityPlans] = useState<ContinuityPlan[]>([])
  const [temporaryRecords, setTemporaryRecords] = useState<TemporaryShipmentRecord[]>([])
  const [shipments, setShipments] = useState<Shipment[]>([])
  const [tenantDataReady, setTenantDataReady] = useState(false)
  const [tenantDataError, setTenantDataError] = useState<string | null>(null)
  const [workflowMessage, setWorkflowMessage] = useState<string | null>(null)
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
  const [shipmentSearch, setShipmentSearch] = useState('')
  const [shipmentFilter, setShipmentFilter] = useState('All shipments')

  const loadTenantData = useCallback(async () => {
    setTenantDataReady(false)
    setTenantDataError(null)
    try {
      await api.seedTenantData()
      const [shipmentData, planData, temporaryData] = await Promise.all([
        api.getShipments(),
        api.getContinuityPlans(),
        api.getTemporaryShipmentRecords(),
      ])
      setShipments(shipmentData)
      setContinuityPlans(planData)
      setTemporaryRecords(temporaryData)
    } catch (err) {
      setTenantDataError(err instanceof Error ? err.message : 'Failed to prepare tenant operational data.')
    } finally {
      setTenantDataReady(true)
    }
  }, [])

  useEffect(() => {
    void loadTenantData()
  }, [loadTenantData])

  const canApprove = user.role === 'operations-manager'
  const canManageRecovery = user.role === 'security-admin'
  const canUpdateShipments = user.role === 'hub-operator'
  const continuityActive = continuityPlans.some((plan) => plan.approval === 'Approved')
  const approval: 'pending' | 'approved' | 'declined' = continuityActive
    ? 'approved'
    : continuityPlans.some((plan) => plan.approval === 'Pending')
      ? 'pending'
      : 'declined'
  const visibleShipments = useMemo(() => {
    const query = shipmentSearch.trim().toLowerCase()
    return shipments.filter((shipment) => {
      const matchesFilter = shipmentFilter === 'All shipments' || shipment.status === shipmentFilter
      const matchesSearch = !query || [
        shipment.shipmentCode,
        shipment.origin,
        shipment.destination,
        shipment.vehicle,
        shipment.status,
        shipment.priority,
      ]
        .some((value) => value.toLowerCase().includes(query))
      return matchesFilter && matchesSearch
    })
  }, [shipmentFilter, shipmentSearch, shipments])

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

  async function recordShipmentUpdate(shipmentCode: string) {
    if (!canUpdateShipments || !continuityActive) return
    setWorkflowMessage(null)
    try {
      const record = await api.createTemporaryShipmentRecord(shipmentCode, 'Manual shipment update recorded')
      setTemporaryRecords((current) => [...current, record])
      setWorkflowMessage(`Temporary update ${record.recordCode} recorded.`)
    } catch (err) {
      setWorkflowMessage(err instanceof Error ? err.message : 'Failed to record temporary shipment activity.')
    }
  }

  async function updatePlanApproval(planCode: string, nextApproval: 'Approved' | 'Rejected') {
    setWorkflowMessage(null)
    try {
      const updated = await api.updateContinuityPlanApproval(planCode, nextApproval)
      setContinuityPlans((current) => current.map((plan) => plan.planCode === updated.planCode ? updated : plan))
    } catch (err) {
      setWorkflowMessage(err instanceof Error ? err.message : 'Failed to save continuity plan decision.')
    }
  }

  if (!tenantDataReady) return <LoadingSpinner label="PREPARING TENANT OPERATIONAL DATA..." />

  return (
    <AppLayout
      user={user}
      currentPage={currentPage}
      onPageChange={handlePageChange}
      onLogout={onLogout}
      continuityApproval={approval}
    >
      {tenantDataError && (
        <ErrorBanner
          message={tenantDataError}
          onDismiss={() => setTenantDataError(null)}
        />
      )}
      {workflowMessage && <ErrorBanner message={workflowMessage} onDismiss={() => setWorkflowMessage(null)} />}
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
          temporaryRecords={temporaryRecords}
        />
      )}
      {currentPage === 'Continuity' && (
        <ContinuityPage
          canApprove={canApprove}
          continuityActive={continuityActive}
          plans={continuityPlans}
          temporaryRecords={temporaryRecords}
          shipments={shipments}
          onPlanApproval={updatePlanApproval}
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
