import React, { useEffect, useState, useMemo } from 'react'
import { api } from '../services/api'
import type {
  Page,
  SystemDependencyResponseDTO,
  LogisticsSystemResponseDTO,
  CreateSystemDependencyDTO,
} from '../types'
import { DependencyType, SystemLifecycleStatus, dependencyTypeLabels } from '../types'
import StatusBadge from '../components/StatusBadge'
import Modal from '../components/Modal'
import { LoadingSpinner, ErrorBanner, EmptyState } from '../components/CommonStates'

interface DependenciesPageProps {
  onNavigate: (page: Page, systemId?: string) => void
  canManage: boolean
}

interface DependencyGraphNode {
  id: string
  name: string
  level: number
  x: number
  y: number
  isProvider: boolean
}

interface DependencyGraphEdge {
  id: string
  sourceId: string
  targetId: string
  dependencyType: DependencyType
  description?: string | null
}

interface DependencyGraphLayout {
  nodes: DependencyGraphNode[]
  edges: DependencyGraphEdge[]
  width: number
  height: number
}

function buildDependencyGraph(dependencies: SystemDependencyResponseDTO[]): DependencyGraphLayout {
  const nodeNames = new Map<string, string>()
  const outgoing = new Map<string, string[]>()
  const incomingCount = new Map<string, number>()
  const edges = dependencies.map((dependency) => {
    const sourceId = dependency.dependencySystemId
    const targetId = dependency.dependentSystemId
    if (!nodeNames.has(sourceId) || dependency.dependencySystem?.name) {
      nodeNames.set(sourceId, dependency.dependencySystem?.name || sourceId)
    }
    if (!nodeNames.has(targetId) || dependency.dependentSystem?.name) {
      nodeNames.set(targetId, dependency.dependentSystem?.name || targetId)
    }
    outgoing.set(sourceId, [...(outgoing.get(sourceId) || []), targetId])
    incomingCount.set(sourceId, incomingCount.get(sourceId) || 0)
    incomingCount.set(targetId, (incomingCount.get(targetId) || 0) + 1)

    return {
      id: dependency.id,
      sourceId,
      targetId,
      dependencyType: dependency.dependencyType,
      description: dependency.description,
    }
  })

  const levels = new Map(Array.from(nodeNames.keys(), (id) => [id, 0]))
  const remainingIncoming = new Map(incomingCount)
  const queue = Array.from(nodeNames.keys()).filter((id) => (remainingIncoming.get(id) || 0) === 0)
  const processed = new Set<string>()
  let queueIndex = 0

  while (queueIndex < queue.length) {
    const sourceId = queue[queueIndex]
    if (sourceId === undefined) break
    queueIndex += 1
    processed.add(sourceId)

    for (const targetId of outgoing.get(sourceId) || []) {
      levels.set(targetId, Math.max(levels.get(targetId) || 0, (levels.get(sourceId) || 0) + 1))
      const count = (remainingIncoming.get(targetId) || 0) - 1
      remainingIncoming.set(targetId, count)
      if (count === 0) queue.push(targetId)
    }
  }

  const unresolvedNodes = Array.from(nodeNames.keys()).filter((id) => !processed.has(id))
  if (unresolvedNodes.length > 0) {
    const unresolved = new Set(unresolvedNodes)
    const neighbors = new Map<string, Set<string>>(
      unresolvedNodes.map((id) => [id, new Set<string>()]),
    )
    for (const [sourceId, targetIds] of outgoing) {
      if (!unresolved.has(sourceId)) continue
      for (const targetId of targetIds) {
        if (!unresolved.has(targetId)) continue
        neighbors.get(sourceId)?.add(targetId)
        neighbors.get(targetId)?.add(sourceId)
      }
    }

    const compareNames = (left: string, right: string) =>
      (nodeNames.get(left) || left).localeCompare(nodeNames.get(right) || right)
    const unassigned = new Set(unresolvedNodes)
    const baseLevel = Math.max(-1, ...Array.from(processed, (id) => levels.get(id) || 0)) + 1

    while (unassigned.size > 0) {
      const start = Array.from(unassigned).sort(compareNames)[0]
      if (!start) break
      unassigned.delete(start)
      levels.set(start, baseLevel)
      const queue = [start]

      for (let index = 0; index < queue.length; index += 1) {
        const sourceId = queue[index]
        if (!sourceId) continue
        const nextLevel = (levels.get(sourceId) || baseLevel) + 1
        const connected = Array.from(neighbors.get(sourceId) || []).sort(compareNames)
        for (const targetId of connected) {
          if (!unassigned.delete(targetId)) continue
          levels.set(targetId, nextLevel)
          queue.push(targetId)
        }
      }
    }
  }

  const nodesByLevel = new Map<number, string[]>()
  for (const id of nodeNames.keys()) {
    const level = levels.get(id) || 0
    nodesByLevel.set(level, [...(nodesByLevel.get(level) || []), id])
  }

  for (const ids of nodesByLevel.values()) {
    ids.sort((left, right) => (nodeNames.get(left) || left).localeCompare(nodeNames.get(right) || right))
  }

  const maxLevel = Math.max(0, ...nodesByLevel.keys())
  const maxNodesInLevel = Math.max(1, ...Array.from(nodesByLevel.values(), (ids) => ids.length))
  const width = Math.max(860, 144 + maxLevel * 320)
  const height = Math.max(320, maxNodesInLevel * 160 + 104)
  const nodes = Array.from(nodesByLevel, ([level, ids]) =>
    ids.map((id, index) => ({
      id,
      name: nodeNames.get(id) || id,
      level,
      x: maxLevel === 0 ? width / 2 : 72 + (level * (width - 144)) / maxLevel,
      y: 52 + ((index + 1) * (height - 104)) / (ids.length + 1),
      isProvider: (outgoing.get(id) || []).length > 0,
    }))
  ).flat()

  return { nodes, edges, width, height }
}

export default function DependenciesPage({ onNavigate, canManage }: DependenciesPageProps) {
  const [dependencies, setDependencies] = useState<SystemDependencyResponseDTO[]>([])
  const [systems, setSystems] = useState<LogisticsSystemResponseDTO[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [actionSuccess, setActionSuccess] = useState<string | null>(null)

  // Filters & View Mode
  const [searchTerm, setSearchTerm] = useState('')
  const [typeFilter, setTypeFilter] = useState<string>('all')
  const [viewMode, setViewMode] = useState<'table' | 'visual'>('visual')

  // Modals
  const [isAddOpen, setIsAddOpen] = useState(false)
  const [editingDep, setEditingDep] = useState<SystemDependencyResponseDTO | null>(null)
  const [deletingId, setDeletingId] = useState<string | null>(null)

  // Form State
  const [formData, setFormData] = useState<CreateSystemDependencyDTO>({
    dependentSystemId: '',
    dependencySystemId: '',
    dependencyType: DependencyType.Mandatory,
  })
  const [formError, setFormError] = useState<string | null>(null)
  const [submitting, setSubmitting] = useState(false)

  useEffect(() => {
    loadData()
  }, [])

  async function loadData() {
    setLoading(true)
    setError(null)
    try {
      const [depsData, sysData] = await Promise.all([
        api.getDependencies(),
        api.getSystems(false), // only active systems for dependency creation
      ])
      setDependencies(depsData)
      setSystems(sysData)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to retrieve dependency relationships.')
    } finally {
      setLoading(false)
    }
  }

  const activeSystems = useMemo(
    () => systems.filter((s) => s.lifecycleStatus === SystemLifecycleStatus.Active),
    [systems]
  )

  function handleOpenAdd() {
    const firstSys = activeSystems[0]?.id || ''
    const secondSys = activeSystems[1]?.id || ''
    setFormData({
      dependentSystemId: firstSys,
      dependencySystemId: secondSys,
      dependencyType: DependencyType.Mandatory,
    })
    setFormError(null)
    setIsAddOpen(true)
  }

  function handleOpenEdit(dep: SystemDependencyResponseDTO) {
    setEditingDep(dep)
    setFormData({
      dependentSystemId: dep.dependentSystemId,
      dependencySystemId: dep.dependencySystemId,
      dependencyType: dep.dependencyType,
    })
    setFormError(null)
  }

  async function handleAddSubmit(e: React.FormEvent) {
    e.preventDefault()
    if (!formData.dependentSystemId || !formData.dependencySystemId) {
      setFormError('Both dependent system and provider system are required.')
      return
    }
    if (formData.dependentSystemId === formData.dependencySystemId) {
      setFormError('A system cannot depend on itself (self-dependency is prohibited).')
      return
    }

    setSubmitting(true)
    setFormError(null)
    try {
      await api.createDependency({
        dependentSystemId: formData.dependentSystemId,
        dependencySystemId: formData.dependencySystemId,
        dependencyType: Number(formData.dependencyType) as DependencyType,
      })
      setIsAddOpen(false)
      setActionSuccess('Dependency edge mapped successfully.')
      await loadData()
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Failed to map dependency.')
    } finally {
      setSubmitting(false)
    }
  }

  async function handleEditSubmit(e: React.FormEvent) {
    e.preventDefault()
    if (!editingDep) return

    setSubmitting(true)
    setFormError(null)
    try {
      await api.updateDependency(editingDep.id, {
        dependencyType: Number(formData.dependencyType) as DependencyType,
      })
      setEditingDep(null)
      setActionSuccess('Dependency classification updated.')
      await loadData()
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Update failed.')
    } finally {
      setSubmitting(false)
    }
  }

  async function handleDeleteConfirm() {
    if (!deletingId) return
    setSubmitting(true)
    try {
      await api.deleteDependency(deletingId)
      setDeletingId(null)
      setActionSuccess('Dependency relationship removed.')
      await loadData()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Deletion failed.')
    } finally {
      setSubmitting(false)
    }
  }

  const filteredDependencies = useMemo(() => {
    return dependencies.filter((dep) => {
      const depName = dep.dependentSystem?.name || dep.dependentSystemId
      const provName = dep.dependencySystem?.name || dep.dependencySystemId
      const matchesSearch =
        depName.toLowerCase().includes(searchTerm.toLowerCase()) ||
        provName.toLowerCase().includes(searchTerm.toLowerCase()) ||
        (dep.description || '').toLowerCase().includes(searchTerm.toLowerCase())
      const matchesType = typeFilter === 'all' || dep.dependencyType === Number(typeFilter)
      return matchesSearch && matchesType
    })
  }, [dependencies, searchTerm, typeFilter])

  const dependencyGraph = useMemo(
    () => buildDependencyGraph(filteredDependencies),
    [filteredDependencies]
  )
  const graphNodesById = useMemo(
    () => new Map(dependencyGraph.nodes.map((node) => [node.id, node])),
    [dependencyGraph.nodes]
  )

  return (
    <div>
      <div className="cc-page-header">
        <div className="cc-page-title-group">
          <h1>System dependencies</h1>
          <p>
            Upstream provider to downstream reliant system dependencies. Ingested into the Graph Engine for blast radius calculation.
          </p>
        </div>

        <div style={{ display: 'flex', gap: '8px' }}>
          <div style={{ display: 'inline-flex', border: '1px solid var(--cc-border)' }}>
            <button
              type="button"
              className={`cc-button cc-button-sm ${viewMode === 'table' ? 'cc-button-primary' : ''}`}
              style={{ border: 'none' }}
              onClick={() => setViewMode('table')}
            >
              TABLE VIEW
            </button>
            <button
              type="button"
              className={`cc-button cc-button-sm ${viewMode === 'visual' ? 'cc-button-primary' : ''}`}
              style={{ border: 'none' }}
              onClick={() => setViewMode('visual')}
            >
              RELATIONSHIP FLOW
            </button>
          </div>

          {canManage && (
            <button
              type="button"
              className="cc-button cc-button-primary"
              onClick={handleOpenAdd}
              disabled={activeSystems.length < 2}
              title={activeSystems.length < 2 ? 'At least 2 active systems required' : undefined}
            >
              + MAP DEPENDENCY
            </button>
          )}
        </div>
      </div>

      {actionSuccess && (
        <div
          className="cc-badge cc-badge-green"
          style={{ width: '100%', padding: '10px 14px', marginBottom: '16px', boxSizing: 'border-box' }}
        >
          ✓ {actionSuccess}
        </div>
      )}

      {error && <ErrorBanner message={error} onDismiss={() => setError(null)} />}

      {/* Filter toolbar */}
      <div className="cc-toolbar">
        <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap', alignItems: 'center' }}>
          <div className="cc-search-box">
            <span style={{ color: '#555555', fontFamily: 'var(--cc-font-mono)' }}>⌕</span>
            <input
              type="text"
              placeholder="SEARCH DEPENDENCIES..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
            />
          </div>

          <select
            className="cc-select"
            style={{ width: 'auto' }}
            value={typeFilter}
            onChange={(e) => setTypeFilter(e.target.value)}
          >
            <option value="all">ALL DEPENDENCY TYPES</option>
            {Object.entries(dependencyTypeLabels).map(([key, label]) => (
              <option key={key} value={key}>
                {label.toUpperCase()}
              </option>
            ))}
          </select>
        </div>

        <div style={{ fontFamily: 'var(--cc-font-mono)', fontSize: '11px', color: '#888888' }}>
          REGISTERED EDGES: <strong>{filteredDependencies.length}</strong> / {dependencies.length}
        </div>
      </div>

      {loading ? (
        <LoadingSpinner label="COMPUTING DEPENDENCY EDGES..." />
      ) : filteredDependencies.length === 0 ? (
        <EmptyState
          title="NO DEPENDENCY EDGES RECORDED"
          description={
            activeSystems.length < 2
              ? 'At least two active logistics systems must be registered before dependency edges can be defined.'
              : canManage
                ? 'Define dependency linkages to enable Graph Engine traversal and downstream impact simulation.'
                : 'No dependency relationships have been recorded for the systems inventory.'
          }
          action={
            canManage && activeSystems.length >= 2 ? (
              <button
                type="button"
                className="cc-button cc-button-primary"
                onClick={handleOpenAdd}
              >
                + MAP FIRST DEPENDENCY
              </button>
            ) : undefined
          }
        />
      ) : viewMode === 'table' ? (
        /* TABLE VIEW */
        <div className="cc-table-container">
          <table className="cc-table">
            <thead>
              <tr>
                <th>DEPENDENT SYSTEM (RELIANT)</th>
                <th style={{ textAlign: 'center' }}>RELATIONSHIP</th>
                <th>PROVIDER SYSTEM (DEPENDENCY)</th>
                <th>DEPENDENCY DETAILS</th>
                <th>CLASSIFICATION</th>
                <th>ESTABLISHED</th>
                <th style={{ textAlign: 'right' }}>ACTIONS</th>
              </tr>
            </thead>
            <tbody>
              {filteredDependencies.map((dep) => (
                <tr key={dep.id}>
                  <td>
                    <div style={{ fontWeight: 700 }}>
                      {dep.dependentSystem?.name || dep.dependentSystemId}
                    </div>
                    {dep.dependentSystem && (
                      <div style={{ fontSize: '11px', color: '#666666' }}>
                        ID: {dep.dependentSystem.id.substring(0, 8)}...
                      </div>
                    )}
                  </td>
                  <td style={{ textAlign: 'center' }}>
                    <span style={{ fontFamily: 'var(--cc-font-mono)', color: '#888888', fontSize: '11px' }}>
                      ── relies upon ──▶
                    </span>
                  </td>
                  <td>
                    <div style={{ fontWeight: 700 }}>
                      {dep.dependencySystem?.name || dep.dependencySystemId}
                    </div>
                    {dep.dependencySystem && (
                      <div style={{ fontSize: '11px', color: '#666666' }}>
                        ID: {dep.dependencySystem.id.substring(0, 8)}...
                      </div>
                    )}
                  </td>
                  <td>{dep.description || '—'}</td>
                  <td>
                    <StatusBadge type="dependencyType" value={dep.dependencyType} />
                  </td>
                  <td style={{ fontFamily: 'var(--cc-font-mono)', fontSize: '11px', color: '#888888' }}>
                    {new Date(dep.createdAt).toLocaleDateString()}
                  </td>
                  <td style={{ textAlign: 'right' }}>
                    <div style={{ display: 'inline-flex', gap: '6px' }}>
                      <button
                        type="button"
                        className="cc-button cc-button-sm"
                        onClick={() => onNavigate('ImpactAnalysis', dep.dependencySystemId)}
                        title="Analyze blast radius if provider fails"
                      >
                        SIMULATE →
                      </button>
                      {canManage && (
                        <>
                          <button
                            type="button"
                            className="cc-button cc-button-sm"
                            onClick={() => handleOpenEdit(dep)}
                          >
                            EDIT
                          </button>
                          <button
                            type="button"
                            className="cc-button cc-button-sm cc-button-danger"
                            onClick={() => setDeletingId(dep.id)}
                          >
                            DELETE
                          </button>
                        </>
                      )}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <section className="cc-relationship-graph" aria-label="Dependency relationship graph">
          <div className="cc-graph-legend">
            <span>
              <i className="cc-graph-legend-node cc-graph-legend-provider" /> Provider
            </span>
            <span>
              <i className="cc-graph-legend-node cc-graph-legend-dependent" /> Dependent
            </span>
            <span>
              <i className="cc-graph-legend-line" /> Mandatory
            </span>
            <span>
              <i className="cc-graph-legend-line cc-graph-legend-optional" /> Optional
            </span>
          </div>
          <div className="cc-graph-canvas">
            <svg
              className="cc-graph-svg"
              viewBox={`0 0 ${dependencyGraph.width} ${dependencyGraph.height}`}
              role="img"
              aria-label="Systems connected by directed dependency relationships"
            >
              <title>System dependency graph</title>
              <defs>
                <marker
                  id="dependency-graph-arrow"
                  markerWidth="9"
                  markerHeight="9"
                  refX="8"
                  refY="4.5"
                  orient="auto"
                  markerUnits="strokeWidth"
                >
                  <path d="M0,0 L9,4.5 L0,9 Z" className="cc-graph-arrow" />
                </marker>
              </defs>
              {dependencyGraph.edges.map((edge) => {
                const source = graphNodesById.get(edge.sourceId)
                const target = graphNodesById.get(edge.targetId)
                if (!source || !target) return null

                const forward = source.x < target.x
                const startX = source.x + (forward ? 28 : 18)
                const startY = source.y + (forward ? 0 : source.y <= target.y ? 18 : -18)
                const endX = target.x - (forward ? 28 : -18)
                const endY = target.y + (forward ? 0 : source.y <= target.y ? -18 : 18)
                const bend = Math.max(48, Math.abs(endX - startX) / 2)
                const direction = forward ? 1 : -1

                return (
                  <path
                    key={edge.id}
                    className={`cc-graph-link ${edge.dependencyType === DependencyType.Optional ? 'optional' : ''}`}
                    d={`M ${startX} ${startY} C ${startX + bend * direction} ${startY}, ${endX - bend * direction} ${endY}, ${endX} ${endY}`}
                    markerEnd="url(#dependency-graph-arrow)"
                  >
                    <title>
                      {source.name} supports {target.name} (
                      {dependencyTypeLabels[edge.dependencyType]})
                      {edge.description ? `: ${edge.description}` : ''}
                    </title>
                  </path>
                )
              })}
              {dependencyGraph.nodes.map((node) => (
                <g
                  key={node.id}
                  className={`cc-graph-svg-node ${node.isProvider ? 'provider' : 'dependent'}`}
                  aria-label={node.name}
                >
                  <title>{node.name}</title>
                  <circle cx={node.x} cy={node.y} r="28" />
                  <text x={node.x} y={node.y + 48} textAnchor="middle">
                    {node.name.length > 20 ? `${node.name.slice(0, 19)}…` : node.name}
                  </text>
                </g>
              ))}
            </svg>
          </div>
          <div className="cc-graph-relationships">
            {filteredDependencies.map((dep) => (
              <article key={dep.id} className="cc-graph-relationship">
                <span className="cc-graph-relationship-name">
                  {dep.dependencySystem?.name || dep.dependencySystemId}
                </span>
                <span className="cc-graph-relationship-arrow" aria-hidden="true">→</span>
                <span className="cc-graph-relationship-name">
                  {dep.dependentSystem?.name || dep.dependentSystemId}
                </span>
                <StatusBadge type="dependencyType" value={dep.dependencyType} />
                {canManage && (
                  <div className="cc-graph-actions">
                    <button
                      type="button"
                      className="cc-button cc-button-sm"
                      onClick={() => handleOpenEdit(dep)}
                    >
                      Edit
                    </button>
                    <button
                      type="button"
                      className="cc-button cc-button-sm cc-button-danger"
                      onClick={() => setDeletingId(dep.id)}
                    >
                      Delete
                    </button>
                  </div>
                )}
              </article>
            ))}
          </div>
        </section>
      )}

      {/* Add Dependency Modal */}
      {canManage && <Modal
        isOpen={isAddOpen}
        title="MAP SYSTEM DEPENDENCY"
        onClose={() => setIsAddOpen(false)}
        footer={
          <>
            <button
              type="button"
              className="cc-button"
              onClick={() => setIsAddOpen(false)}
            >
              CANCEL
            </button>
            <button
              type="button"
              className="cc-button cc-button-primary"
              disabled={submitting}
              onClick={handleAddSubmit}
            >
              {submitting ? 'CONNECTING...' : 'ESTABLISH DEPENDENCY'}
            </button>
          </>
        }
      >
        <form onSubmit={handleAddSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
          {formError && <div className="cc-form-error">[VALIDATION ERROR] {formError}</div>}

          <div className="cc-form-group">
            <label className="cc-form-label">DEPENDENT SYSTEM (The system that requires support) *</label>
            <select
              className="cc-select"
              required
              value={formData.dependentSystemId}
              onChange={(e) => setFormData({ ...formData, dependentSystemId: e.target.value })}
            >
              <option value="">-- SELECT DEPENDENT SYSTEM --</option>
              {activeSystems.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name} ({s.environment === 3 ? 'PROD' : 'NON-PROD'})
                </option>
              ))}
            </select>
          </div>

          <div className="cc-form-group">
            <label className="cc-form-label">DEPENDENCY / PROVIDER SYSTEM (The prerequisite system) *</label>
            <select
              className="cc-select"
              required
              value={formData.dependencySystemId}
              onChange={(e) => setFormData({ ...formData, dependencySystemId: e.target.value })}
            >
              <option value="">-- SELECT PROVIDER SYSTEM --</option>
              {activeSystems.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name} ({s.environment === 3 ? 'PROD' : 'NON-PROD'})
                </option>
              ))}
            </select>
            <span className="cc-form-hint">
              Traversal direction: If Provider fails, Dependent will be marked downstream affected.
            </span>
          </div>

          <div className="cc-form-group">
            <label className="cc-form-label">DEPENDENCY TYPE CLASSIFICATION *</label>
            <select
              className="cc-select"
              value={formData.dependencyType}
              onChange={(e) => setFormData({ ...formData, dependencyType: Number(e.target.value) as DependencyType })}
            >
              <option value={DependencyType.Mandatory}>Mandatory (Strict Outage Cascade)</option>
              <option value={DependencyType.Optional}>Optional (Graceful Degradation / Fallback Available)</option>
            </select>
          </div>
        </form>
      </Modal>}

      {/* Edit Dependency Modal */}
      {canManage && <Modal
        isOpen={editingDep !== null}
        title="MODIFY DEPENDENCY CLASSIFICATION"
        onClose={() => setEditingDep(null)}
        footer={
          <>
            <button
              type="button"
              className="cc-button"
              onClick={() => setEditingDep(null)}
            >
              CANCEL
            </button>
            <button
              type="button"
              className="cc-button cc-button-primary"
              disabled={submitting}
              onClick={handleEditSubmit}
            >
              {submitting ? 'UPDATING...' : 'SAVE CHANGES'}
            </button>
          </>
        }
      >
        <form onSubmit={handleEditSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
          {formError && <div className="cc-form-error">[VALIDATION ERROR] {formError}</div>}

          <div className="cc-form-group">
            <span className="cc-form-label">RELATIONSHIP PAIR:</span>
            <div style={{ fontFamily: 'var(--cc-font-mono)', fontSize: '12px', padding: '8px', background: '#111111' }}>
              <strong>{editingDep?.dependencySystem?.name || editingDep?.dependencySystemId}</strong>
              <span style={{ color: 'var(--cc-cyan)', margin: '0 8px' }}>──▶</span>
              <strong>{editingDep?.dependentSystem?.name || editingDep?.dependentSystemId}</strong>
            </div>
          </div>

          <div className="cc-form-group">
            <label className="cc-form-label">DEPENDENCY TYPE *</label>
            <select
              className="cc-select"
              value={formData.dependencyType}
              onChange={(e) => setFormData({ ...formData, dependencyType: Number(e.target.value) as DependencyType })}
            >
              <option value={DependencyType.Mandatory}>Mandatory (Cascading)</option>
              <option value={DependencyType.Optional}>Optional (Non-Cascading)</option>
            </select>
          </div>
        </form>
      </Modal>}

      {/* Delete Confirmation Modal */}
      {canManage && <Modal
        isOpen={deletingId !== null}
        title="CONFIRM REMOVAL OF DEPENDENCY EDGE"
        onClose={() => setDeletingId(null)}
        footer={
          <>
            <button
              type="button"
              className="cc-button"
              onClick={() => setDeletingId(null)}
            >
              CANCEL
            </button>
            <button
              type="button"
              className="cc-button cc-button-danger"
              disabled={submitting}
              onClick={handleDeleteConfirm}
            >
              {submitting ? 'REMOVING...' : 'DELETE EDGE'}
            </button>
          </>
        }
      >
        <p style={{ margin: 0, fontSize: '13px' }}>
          Are you sure you want to delete this dependency edge?
          <br /><br />
          The Graph Engine will no longer traverse from provider to dependent during blast radius impact analysis.
        </p>
      </Modal>}
    </div>
  )
}
