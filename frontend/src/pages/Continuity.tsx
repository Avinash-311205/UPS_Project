import type { ContinuityPlan, Shipment, TemporaryShipmentRecord } from '../types'
import Icon from '../components/Icon'
import PanelHeader from '../components/PanelHeader'
import ShipmentTable from '../components/ShipmentTable'
import StatusPill from '../components/StatusPill'

interface ContinuityPageProps {
  canApprove: boolean
  continuityActive: boolean
  plans: ContinuityPlan[]
  temporaryRecords: TemporaryShipmentRecord[]
  shipments: Shipment[]
  onPlanApproval: (planCode: string, approval: 'Approved' | 'Rejected') => void
}

export default function ContinuityPage({
  canApprove,
  continuityActive,
  plans,
  temporaryRecords,
  shipments,
  onPlanApproval,
}: ContinuityPageProps) {
  return (
    <div className="page-stack">
      <section className={`workspace-banner ${continuityActive ? 'workspace-active' : ''}`}>
        <div className="workspace-banner-icon">
          <Icon name={continuityActive ? 'shield' : 'clock'} size={22} />
        </div>
        <div>
          <span className="card-kicker">
            {continuityActive ? 'APPROVED PLANS ACTIVE' : 'MANAGER APPROVAL REQUIRED'}
          </span>
          <h2>{continuityActive ? 'Continuity workflows are available' : 'Continuity plans await review'}</h2>
          <p>
            Operations Managers approve or reject each recommendation. Hub Operators can record temporary
            shipment activity when at least one plan is approved.
          </p>
        </div>
        <span className="workspace-status">
          {plans.filter((plan) => plan.approval === 'Approved').length} APPROVED
        </span>
      </section>

      <section className="panel">
        <PanelHeader title="Continuity plans" subtitle="Incident-linked response recommendations and approval decisions" />
        <div className="full-table-wrap">
          <table className="shipment-table full-shipment-table">
            <thead>
              <tr>
                <th>PLAN</th>
                <th>INCIDENT</th>
                <th>AFFECTED SYSTEM</th>
                <th>RECOMMENDED ACTION</th>
                <th>APPROVAL</th>
                {canApprove && <th>MANAGER DECISION</th>}
              </tr>
            </thead>
            <tbody>
              {plans.map((plan) => (
                <tr key={plan.planCode}>
                  <td><strong className="shipment-id">{plan.planCode}</strong></td>
                  <td>{plan.incidentCode}</td>
                  <td>{plan.affectedSystemCode}</td>
                  <td>{plan.recommendedAction}</td>
                  <td><StatusPill status={plan.approval} /></td>
                  {canApprove && (
                    <td>
                      {plan.approval === 'Pending' ? (
                        <div className="continuity-actions">
                          <button className="button button-reject" onClick={() => onPlanApproval(plan.planCode, 'Rejected')}>
                            Reject
                          </button>
                          <button className="button button-approve" onClick={() => onPlanApproval(plan.planCode, 'Approved')}>
                            Approve
                          </button>
                        </div>
                      ) : (
                        <span className="step-state">{plan.approval}</span>
                      )}
                    </td>
                  )}
                </tr>
              ))}
            </tbody>
          </table>
          {plans.length === 0 && <div className="empty-state">No continuity plans are available.</div>}
        </div>
      </section>

      <section className="panel continuity-loads">
        <PanelHeader
          title="Shipment records"
          subtitle="The logistics shipments available to continuity workflows"
        />
        <ShipmentTable shipments={shipments} />
      </section>

      <section className="panel">
        <PanelHeader
          title="Temporary shipment records"
          subtitle="Updates held separately until they can be synchronized"
        />
        <div className="full-table-wrap">
          <table className="shipment-table full-shipment-table">
            <thead>
              <tr>
                <th>RECORD</th>
                <th>SHIPMENT</th>
                <th>ACTIVITY</th>
                <th>OPERATOR</th>
                <th>SYNC STATUS</th>
              </tr>
            </thead>
            <tbody>
              {temporaryRecords.map((record) => (
                <tr key={record.recordCode}>
                  <td><strong className="shipment-id">{record.recordCode}</strong></td>
                  <td>{record.shipmentCode}</td>
                  <td>{record.activity}</td>
                  <td>{record.operatorCode}</td>
                  <td><StatusPill status={record.syncStatus} /></td>
                </tr>
              ))}
            </tbody>
          </table>
          {temporaryRecords.length === 0 && <div className="empty-state">No temporary shipment updates exist.</div>}
        </div>
      </section>
    </div>
  )
}
