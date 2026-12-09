export default function StatusPill({ status }: { status: string }) {
  const className = status.toLowerCase().replaceAll(' ', '-')
  return <span className={`status-pill ${className}`}><span className="status-dot" />{status}</span>
}
