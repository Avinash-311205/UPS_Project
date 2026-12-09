import type { Shipment, TemporaryShipmentRecord } from '../types'
import Icon from '../components/Icon'
import StatusPill from '../components/StatusPill'

interface ShipmentsPageProps {
  filteredShipments: Shipment[]
  search: string
  setSearch: (value: string) => void
  shipmentFilter: string
  setShipmentFilter: (value: string) => void
  continuityActive: boolean
  canUpdate: boolean
  onRecordUpdate: (shipmentCode: string) => void
  temporaryRecords: TemporaryShipmentRecord[]
}

const filters = ['All shipments', 'In Transit', 'Dispatched', 'Processing', 'Pending', 'Delivered']

export default function ShipmentsPage({
  filteredShipments,
  search,
  setSearch,
  shipmentFilter,
  setShipmentFilter,
  continuityActive,
  canUpdate,
  onRecordUpdate,
  temporaryRecords,
}: ShipmentsPageProps) {
  const pendingTemporaryRecords = temporaryRecords.filter((record) => record.syncStatus === 'Pending').length

  function latestRecordFor(shipmentCode: string) {
    return [...temporaryRecords].reverse().find((record) => record.shipmentCode === shipmentCode)
  }

  return (
    <div className="page-stack">
      <section className="shipment-summary">
        <div className="shipment-summary-card">
          <span>SHIPMENTS SHOWN</span>
          <strong>{filteredShipments.length}</strong>
          <small>Matches current search and status filter</small>
        </div>
        <div className="shipment-summary-card">
          <span>HIGH PRIORITY</span>
          <strong className="risk-text">{filteredShipments.filter((shipment) => shipment.priority === 'High').length}</strong>
          <small>Requires priority handling</small>
        </div>
        <div className="shipment-summary-card">
          <span>TEMPORARY UPDATES</span>
          <strong className="continuity-text">{temporaryRecords.length}</strong>
          <small>{pendingTemporaryRecords} pending synchronization</small>
        </div>
      </section>

      <section className="panel full-shipments-panel">
        <div className="shipment-controls">
          <div>
            <h2>Shipment records</h2>
            <p>
              {canUpdate
                ? 'Record temporary activity while an approved continuity plan is active.'
                : 'Review shipment status, route, assigned vehicle, and priority.'}
            </p>
          </div>
          <label className="search-field">
            <Icon name="search" size={16} />
            <input
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder="Search shipments..."
              aria-label="Search shipments"
            />
          </label>
        </div>

        <div className="filter-tabs" role="tablist" aria-label="Filter shipments">
          {filters.map((filter) => (
            <button
              key={filter}
              role="tab"
              aria-selected={shipmentFilter === filter}
              className={shipmentFilter === filter ? 'filter-active' : ''}
              onClick={() => setShipmentFilter(filter)}
            >
              {filter}
            </button>
          ))}
        </div>

        <div className="full-table-wrap">
          <table className="shipment-table full-shipment-table">
            <thead>
              <tr>
                <th>SHIPMENT ID</th>
                <th>ORIGIN</th>
                <th>DESTINATION</th>
                <th>VEHICLE</th>
                <th>STATUS</th>
                <th>PRIORITY</th>
                <th>TEMPORARY ACTIVITY</th>
                {canUpdate && <th>HUB ACTION</th>}
              </tr>
            </thead>
            <tbody>
              {filteredShipments.map((shipment) => {
                const latestRecord = latestRecordFor(shipment.shipmentCode)
                return (
                  <tr key={shipment.shipmentCode}>
                    <td><strong className="shipment-id">{shipment.shipmentCode}</strong></td>
                    <td>{shipment.origin}</td>
                    <td>{shipment.destination}</td>
                    <td>{shipment.vehicle}</td>
                    <td><StatusPill status={shipment.status} /></td>
                    <td><StatusPill status={shipment.priority} /></td>
                    <td>
                      {latestRecord
                        ? `${latestRecord.activity} · ${latestRecord.syncStatus}`
                        : 'No temporary activity'}
                    </td>
                    {canUpdate && (
                      <td>
                        <button
                          className="shipment-update-button"
                          type="button"
                          disabled={!continuityActive}
                          onClick={() => onRecordUpdate(shipment.shipmentCode)}
                        >
                          {continuityActive ? 'Record update' : 'Awaiting approval'}
                        </button>
                      </td>
                    )}
                  </tr>
                )
              })}
            </tbody>
          </table>
          {filteredShipments.length === 0 && (
            <div className="empty-state">
              <Icon name="search" size={24} />
              <strong>No shipments found</strong>
              <span>Try another search or status filter.</span>
            </div>
          )}
        </div>

        <div className="panel-footnote">
          <span>Showing {filteredShipments.length} shipment records</span>
          <span>{continuityActive ? 'Continuity workflows active' : 'Continuity workflows pending approval'}</span>
        </div>
      </section>
    </div>
  )
}
