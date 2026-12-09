import type { Shipment } from '../types'
import StatusPill from './StatusPill'

export default function ShipmentTable({ shipments }: { shipments: Shipment[] }) {
  return (
    <div className="table-scroll">
      <table className="shipment-table">
        <thead>
          <tr><th>SHIPMENT</th><th>ORIGIN</th><th>DESTINATION</th><th>VEHICLE</th><th>STATUS</th><th>PRIORITY</th></tr>
        </thead>
        <tbody>
          {shipments.map((shipment) => (
            <tr key={shipment.shipmentCode}>
              <td><strong className="shipment-id">{shipment.shipmentCode}</strong></td>
              <td>{shipment.origin}</td>
              <td>{shipment.destination}</td>
              <td>{shipment.vehicle}</td>
              <td><StatusPill status={shipment.status} /></td>
              <td><StatusPill status={shipment.priority} /></td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}
