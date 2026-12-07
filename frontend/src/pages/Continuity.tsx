import type { Modal, Page, Shipment } from '../types'
import type { ContinuityApproval } from '../lib/workflow'
import Icon from '../components/Icon'
import PanelHeader from '../components/PanelHeader'
import ShipmentTable from '../components/ShipmentTable'
import OperationCard from '../components/OperationCard'

interface ContinuityPageProps {
  canApprove: boolean
  approval: ContinuityApproval
  continuityActive: boolean
  shipments: Shipment[]
  onAction: (action: Modal) => void
  onPage: (page: Page) => void
}

export default function ContinuityPage({
  canApprove,
  approval,
  continuityActive,
  shipments,
  onAction,
  onPage,
}: ContinuityPageProps) {
  const approvalLabel = approval === 'approved' ? 'ACCEPTED' : approval === 'declined' ? 'REJECTED' : null
  const statusDescription = approval === 'approved'
    ? 'The plan was accepted. Temporary operations are available in the controlled continuity workspace.'
    : approval === 'declined'
      ? 'The plan was rejected. Temporary workspace actions remain locked until a manager approves a plan.'
      : 'The approved plan creates a secure temporary environment while the EDI Gateway is investigated.'

  return (
    <div className="page-stack">
      <section className={`workspace-banner ${continuityActive ? 'workspace-active' : ''}`}>
        <div className="workspace-banner-icon">
          <Icon name={continuityActive ? 'shield' : 'clock'} size={22} />
        </div>
        <div>
          <span className="card-kicker">
            {approvalLabel ? `CONTINUITY PLAN ${approvalLabel}` : 'MANAGER APPROVAL REQUIRED'}
          </span>
          <h2>
            {continuityActive
              ? 'Continuity workspace is ready'
              : approval === 'declined'
                ? 'Continuity plan was rejected'
                : 'A safe way to keep moving'}
          </h2>
          <p>{statusDescription}</p>
        </div>
        {approval === 'approved' ? (
          <span className="workspace-status">ACCEPTED</span>
        ) : canApprove ? (
          <div className="continuity-actions">
            <button className="button button-reject" onClick={() => onAction('decline')}>Reject plan</button>
            <button className="button button-approve" onClick={() => onAction('approve')}>
              {approval === 'pending' ? 'Review & approve' : 'Resubmit plan'}
            </button>
          </div>
        ) : (
          <span className={`status-pill ${approval === 'declined' ? 'rejected' : 'at-risk'}`}>
            <span className="status-dot" />
            {approval === 'declined' ? 'Rejected' : 'Awaiting manager approval'}
          </span>
        )}
      </section>

      <section className="panel">
        <PanelHeader
          title="Temporary operations"
          subtitle="Controlled backup workflows captured in the separate continuity database"
        />
        <div className="operation-grid">
          <OperationCard icon="package" title="Shipment updates" detail="Record status, exceptions, and proof-of-delivery notes." count="08 ready" />
          <OperationCard icon="truck" title="Dispatch assignments" detail="Assign eligible loads to available drivers and routes." count="03 pending" />
          <OperationCard icon="pin" title="Vehicle movements" detail="Log fleet location and arrival milestones." count="Live tracking" />
          <OperationCard icon="warehouse" title="Warehouse activities" detail="Capture picks, packing, and dock handoffs." count="2 facilities" />
        </div>
      </section>

      <section className="panel continuity-loads">
        <PanelHeader
          title="Eligible shipments"
          subtitle="Loads ready to continue through the controlled backup workflow"
          action="View all"
          onAction={() => onPage('Shipments')}
        />
        <ShipmentTable shipments={shipments.filter((shipment) => shipment.status === 'Continuity')} />
        {!continuityActive && (
          <div className="approval-note">
            <Icon name="alert" size={15} />
            Temporary updates remain locked until a manager accepts the continuity plan.
          </div>
        )}
      </section>
    </div>
  )
}
