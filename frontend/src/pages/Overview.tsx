import { useEffect, useState, useCallback } from 'react'
import { api } from '../services/api'
import type {
  Page,
  LogisticsSystemResponseDTO,
  IncidentResponseDTO,
  BusinessOperationResponseDTO,
  AttackSimulationResult,
} from '../types'
import { IncidentSeverity, IncidentStatus, SystemLifecycleStatus } from '../types'
import type { UserRole } from '../auth/session'
import StatusBadge from '../components/StatusBadge'
import StatusPill from '../components/StatusPill'
import { LoadingSpinner, ErrorBanner, EmptyState } from '../components/CommonStates'

interface OverviewProps {
  onNavigate: (page: Page, param?: string) => void
  role: UserRole
}

const simulationScenarios = [
  { value: 'ddos', label: 'DDoS response' },
  { value: 'ransomware', label: 'Ransomware response' },
  { value: 'unauthorized-access', label: 'Unauthorized access' },
  { value: 'suspicious-data-transfer', label: 'Suspicious data transfer' },
  { value: 'system-outage', label: 'System outage' },
] as const

type SimulationScenario = (typeof simulationScenarios)[number]['value']

const simulationScenarioLabels: Record<SimulationScenario, string> = {
  ddos: 'DDoS',
  ransomware: 'Ransomware',
  'unauthorized-access': 'Unauthorized-access',
  'suspicious-data-transfer': 'Suspicious data-transfer',
  'system-outage': 'System-outage',
}

export default function OverviewPage({ onNavigate, role }: OverviewProps) {
  const [systems, setSystems] = useState<LogisticsSystemResponseDTO[]>([])
  const [incidents, setIncidents] = useState<IncidentResponseDTO[]>([])
  const [operations, setOperations] = useState<BusinessOperationResponseDTO[]>([])
  const [attackResults, setAttackResults] = useState<AttackSimulationResult[]>([])
  const [simulationScenario, setSimulationScenario] = useState<SimulationScenario>('ddos')
  const [simulationActive, setSimulationActive] = useState(false)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  const loadData = useCallback(async () => {
    try {
      const [sysData, incData, opsData, attackData] = await Promise.all([
        api.getSystems(true),
        api.getIncidents(),
        api.getOperations(true),
        role === 'security-admin' ? api.getAttackSimulationResults() : Promise.resolve([]),
      ])
      setSystems(sysData)
      setIncidents(incData)
      setOperations(opsData)
      setAttackResults(attackData)
      setError(null)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Telemetry synchronization failed.')
    } finally {
      setLoading(false)
    }
  }, [role])

  useEffect(() => {
    loadData()
  }, [loadData])

  const activeSystemsCount = systems.filter((s) => s.lifecycleStatus === SystemLifecycleStatus.Active).length
  const activeIncidents = incidents.filter(
    (i) => i.status !== IncidentStatus.Resolved && i.status !== IncidentStatus.Closed
  )
  const criticalIncidentsCount = incidents.filter(
    (i) =>
      i.severity === IncidentSeverity.Critical &&
      i.status !== IncidentStatus.Resolved &&
      i.status !== IncidentStatus.Closed
  ).length

  // High & Critical operations
  const criticalOpsCount = operations.filter((o) => o.criticality === 4).length

  return (
    <div>
      <div className="cc-page-header">
        <div className="cc-page-title-group">
          <h1>Operational overview</h1>
          <p>Monitor system health, active incidents, and business continuity from one place.</p>
        </div>

        <div style={{ display: 'flex', gap: '8px' }}>
          <button
            type="button"
            className="cc-button"
            onClick={() => {
              setLoading(true)
              loadData()
            }}
            title="Refresh operational telemetry"
          >
            REFRESH TELEMETRY
          </button>
          <button
            type="button"
            className="cc-button cc-button-primary"
            onClick={() => onNavigate('Incidents')}
          >
            + REPORT DISRUPTION
          </button>
        </div>
      </div>

      {role === 'security-admin' && (
        <section className="cc-table-container" aria-labelledby="security-drill-heading" style={{ marginBottom: 24, padding: 16 }}>
          <div className="cc-toolbar">
            <div>
              <h2 id="security-drill-heading">Safe security tabletop drill</h2>
              <p>Simulate response steps without sending traffic or changing production data.</p>
            </div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <select
                id="security-drill-scenario"
                className="cc-select"
                aria-label="Simulation scenario"
                value={simulationScenario}
                onChange={(event) => {
                  const scenario = simulationScenarios.find((item) => item.value === event.target.value)
                  if (scenario) setSimulationScenario(scenario.value)
                }}
                disabled={simulationActive}
              >
                {simulationScenarios.map((scenario) => (
                  <option key={scenario.value} value={scenario.value}>{scenario.label}</option>
                ))}
              </select>
              <button
                type="button"
                className="cc-button cc-button-primary"
                onClick={() => setSimulationActive((active) => !active)}
              >
                {simulationActive ? 'End tabletop drill' : 'Start tabletop drill'}
              </button>
            </div>
          </div>
          {simulationActive && (
            <p role="status" aria-live="polite">
              {simulationScenarioLabels[simulationScenario]} tabletop drill active. This is a local response exercise only; no production traffic or data is affected.
            </p>
          )}
          <div className="full-table-wrap" style={{ marginTop: 16 }}>
            <table className="shipment-table full-shipment-table">
              <thead>
                <tr>
                  <th>TEST ID</th>
                  <th>SCENARIO</th>
                  <th>TARGET</th>
                  <th>DETECTION</th>
                  <th>CONTINUITY</th>
                </tr>
              </thead>
              <tbody>
                {attackResults.map((result) => (
                  <tr key={result.testCode}>
                    <td><strong className="shipment-id">{result.testCode}</strong></td>
                    <td>{result.scenario}</td>
                    <td>{result.targetSystemCode}</td>
                    <td><StatusPill status={result.detectionResult} /></td>
                    <td><StatusPill status={result.continuityResult} /></td>
                  </tr>
                ))}
              </tbody>
            </table>
            {attackResults.length === 0 && <EmptyState title="NO TEST RUNS" description="No synthetic attack simulation results are available." />}
          </div>
        </section>
      )}

      {error && <ErrorBanner message={error} onDismiss={() => setError(null)} />}

      {loading ? (
        <LoadingSpinner label="SYNCHRONIZING TELEMETRY STREAM..." />
      ) : (
        <>
          {/* Key Metrics Grid */}
          <div className="cc-grid-stats">
            <div className="cc-stat-tile">
              <div className="cc-stat-header">
                <span>REGISTERED SYSTEMS</span>
                <span>[01]</span>
              </div>
              <div className="cc-stat-value">{systems.length}</div>
              <div className="cc-stat-sub">
                <span style={{ color: 'var(--cc-green)' }}>{activeSystemsCount} ACTIVE</span>
                <span style={{ color: '#555555', margin: '0 4px' }}>|</span>
                <span>{systems.length - activeSystemsCount} INACTIVE</span>
              </div>
            </div>

            <div className="cc-stat-tile">
              <div className="cc-stat-header">
                <span>ACTIVE INCIDENTS</span>
                <span>[02]</span>
              </div>
              <div className="cc-stat-value" style={{ color: activeIncidents.length > 0 ? 'var(--cc-amber)' : 'var(--cc-text-primary)' }}>
                {activeIncidents.length}
              </div>
              <div className="cc-stat-sub">
                <span>{incidents.length - activeIncidents.length} RESOLVED / CLOSED</span>
              </div>
            </div>

            <div className="cc-stat-tile">
              <div className="cc-stat-header">
                <span>CRITICAL INCIDENTS</span>
                <span>[03]</span>
              </div>
              <div className="cc-stat-value" style={{ color: criticalIncidentsCount > 0 ? 'var(--cc-red)' : 'var(--cc-green)' }}>
                {criticalIncidentsCount}
              </div>
              <div className="cc-stat-sub">
                <span>IMMEDIATE TRIAGE REQUIRED</span>
              </div>
            </div>

            <div className="cc-stat-tile">
              <div className="cc-stat-header">
                <span>BUSINESS OPERATIONS</span>
                <span>[04]</span>
              </div>
              <div className="cc-stat-value">{operations.length}</div>
              <div className="cc-stat-sub">
                <span style={{ color: 'var(--cc-amber)' }}>{criticalOpsCount} CRITICAL CLASS</span>
              </div>
            </div>
          </div>

          {/* Active Disruption Incidents Section */}
          <div style={{ marginBottom: '32px' }}>
            <div className="cc-toolbar">
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                <span style={{ fontFamily: 'var(--cc-font-mono)', fontSize: '11px', fontWeight: 800 }}>
                  Active incidents
                </span>
                <span className="cc-badge cc-badge-neutral">{activeIncidents.length}</span>
              </div>
              <button
                type="button"
                className="cc-button cc-button-sm"
                onClick={() => onNavigate('Incidents')}
              >
                VIEW ALL INCIDENTS →
              </button>
            </div>

            {activeIncidents.length === 0 ? (
              <EmptyState
                title={error ? 'INCIDENT TELEMETRY UNAVAILABLE' : 'ALL SYSTEMS NOMINAL'}
                description={error
                  ? 'Incident status could not be verified because the telemetry request failed. Refresh after connectivity is restored.'
                  : 'No active disruption incidents reported for this workspace. Network telemetry indicates standard operating parameters.'}
              />
            ) : (
              <div className="cc-table-container">
                <table className="cc-table">
                  <thead>
                    <tr>
                      <th>INCIDENT ID</th>
                      <th>TITLE</th>
                      <th>FAILED SYSTEM</th>
                      <th>SEVERITY</th>
                      <th>STATUS</th>
                      <th>DETECTION SOURCE</th>
                      <th>DETECTED AT</th>
                      <th style={{ textAlign: 'right' }}>ACTIONS</th>
                    </tr>
                  </thead>
                  <tbody>
                    {activeIncidents.map((inc) => (
                      <tr key={inc.id}>
                        <td style={{ fontFamily: 'var(--cc-font-mono)', fontSize: '11px', color: '#888888' }}>
                          {inc.incidentCode || `${inc.id.substring(0, 8)}...`}
                        </td>
                        <td style={{ fontWeight: 600 }}>{inc.title}</td>
                        <td>
                          <span style={{ fontFamily: 'var(--cc-font-mono)' }}>{inc.failedSystemName}</span>
                        </td>
                        <td>
                          <StatusBadge type="incidentSeverity" value={inc.severity} />
                        </td>
                        <td>
                          <StatusBadge type="incidentStatus" value={inc.status} />
                        </td>
                        <td>{inc.detectionSource || '—'}</td>
                        <td style={{ fontFamily: 'var(--cc-font-mono)', fontSize: '11px', color: '#888888' }}>
                          {new Date(inc.detectedAt).toLocaleString()}
                        </td>
                        <td style={{ textAlign: 'right' }}>
                          <button
                            type="button"
                            className="cc-button cc-button-sm cc-button-danger"
                            onClick={() => onNavigate('ImpactAnalysis', inc.failedSystemId)}
                            title="Analyze operational blast radius"
                          >
                            BLAST RADIUS →
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>

          {/* Systems Overview Section */}
          <div>
            <div className="cc-toolbar">
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                <span style={{ fontFamily: 'var(--cc-font-mono)', fontSize: '11px', fontWeight: 800 }}>
                  Logistics systems
                </span>
                <span className="cc-badge cc-badge-neutral">{systems.length} SYSTEMS</span>
              </div>
              <button
                type="button"
                className="cc-button cc-button-sm"
                onClick={() => onNavigate('Systems')}
              >
                MANAGE SYSTEMS REGISTRY →
              </button>
            </div>

            {systems.length === 0 ? (
              <EmptyState
                title="NO SYSTEMS REGISTERED"
                description="No logistics systems registered in this tenant database yet."
                action={
                  <button
                    type="button"
                    className="cc-button cc-button-primary"
                    onClick={() => onNavigate('Systems')}
                  >
                    + REGISTER FIRST SYSTEM
                  </button>
                }
              />
            ) : (
              <div className="cc-table-container">
                <table className="cc-table">
                  <thead>
                    <tr>
                      <th>SYSTEM NAME</th>
                      <th>SYSTEM ID</th>
                      <th>TYPE</th>
                      <th>CRITICALITY</th>
                      <th>STATUS</th>
                      <th>CPU</th>
                      <th>MEMORY</th>
                      <th>UPTIME</th>
                      <th style={{ textAlign: 'right' }}>TELEMETRY ACTION</th>
                    </tr>
                  </thead>
                  <tbody>
                    {systems.slice(0, 8).map((sys) => (
                      <tr key={sys.id}>
                        <td>
                          <div style={{ fontWeight: 700 }}>{sys.name}</div>
                          {sys.businessPurpose && (
                            <div style={{ fontSize: '11px', color: '#666666' }}>{sys.businessPurpose}</div>
                          )}
                        </td>
                        <td style={{ fontFamily: 'var(--cc-font-mono)' }}>{sys.systemCode || sys.id.substring(0, 8)}</td>
                        <td>
                          <span className="cc-badge cc-badge-neutral">
                            {sys.systemType === 1
                              ? 'TMS'
                              : sys.systemType === 2
                              ? 'WMS'
                              : sys.systemType === 3
                              ? 'YMS'
                              : sys.systemType === 4
                              ? 'Telematics'
                              : sys.systemType === 5
                              ? 'EDI'
                              : sys.systemType === 6
                              ? 'ERP'
                              : 'Other'}
                          </span>
                        </td>
                        <td>
                          <StatusBadge type="systemCriticality" value={sys.criticality} />
                        </td>
                        <td>
                          <StatusBadge type="systemHealth" value={sys.healthStatus} />
                        </td>
                        <td>{sys.cpuUsagePercent == null ? '—' : `${sys.cpuUsagePercent}%`}</td>
                        <td>{sys.memoryUsagePercent == null ? '—' : `${sys.memoryUsagePercent}%`}</td>
                        <td>{sys.uptimePercent == null ? '—' : `${sys.uptimePercent}%`}</td>
                        <td style={{ textAlign: 'right' }}>
                          <button
                            type="button"
                            className="cc-button cc-button-sm"
                            onClick={() => onNavigate('ImpactAnalysis', sys.id)}
                          >
                            RUN IMPACT ANALYSIS →
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </>
      )}
    </div>
  )
}
