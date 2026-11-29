import { useState } from 'react'
import type { AuthUser } from '../auth/session'
import './LandingPage.css'

interface LandingPageProps {
  onNavigateLogin: () => void
  onNavigateRegister: () => void
  authenticatedUser?: AuthUser | null
  onNavigateDashboard?: () => void
}

interface NodeData {
  code: string
  title: string
  desc: string
  edgeIds: string[]
  isImpact: boolean
}

const DEFAULT_NODE: NodeData = {
  code: 'WMS',
  title: 'Warehouse Management System',
  desc: 'Incident Active · Downstream dependencies traced to EDI, YMS, Order Fulfillment, and Dock Scheduling.',
  edgeIds: ['edge-wms-edi', 'edge-wms-yms', 'edge-edi-ord', 'edge-yms-dock'],
  isImpact: true,
}

interface ScenarioStage {
  status: string
  title: string
  detail: string
  focus: string
  scope: Array<{ label: string; style: string }>
}

const SCENARIO_STAGES: ScenarioStage[] = [
  {
    status: 'DISRUPTION REPORTED',
    title: 'A WMS disruption is identified',
    detail:
      'Warehouse operations teams report that the primary Warehouse Management System is unavailable, disrupting active picking, packing, and staging workflows.',
    focus: 'Operational Visibility',
    scope: [
      { label: 'WMS (Disrupted)', style: 'bg-red-600 text-white font-bold' },
      { label: 'Warehouse Workflows', style: 'bg-neutral-800 text-neutral-200' },
    ],
  },
  {
    status: 'INCIDENT CREATED',
    title: 'The affected system is recorded as an incident',
    detail:
      'An operator logs the WMS disruption inside ResilienceX, establishing a centralized incident record with status tracking, ownership, and an audit trail.',
    focus: 'Incident Management',
    scope: [
      { label: 'INC-WMS-01 Logged', style: 'bg-signal text-pitch font-bold' },
      { label: 'WMS', style: 'bg-red-600 text-white font-bold' },
    ],
  },
  {
    status: 'DEPENDENCY REVIEW',
    title: 'Dependency relationships are examined',
    detail:
      'Teams inspect the dependency map to see how the Warehouse Management System connects upstream and downstream to EDI gateways and Yard Management.',
    focus: 'Dependency Intelligence',
    scope: [
      { label: 'WMS → EDI', style: 'bg-signal text-pitch font-bold' },
      { label: 'WMS → YMS', style: 'bg-signal text-pitch font-bold' },
    ],
  },
  {
    status: 'IMPACT ANALYSIS',
    title: 'Connected systems and dependent business operations are analyzed',
    detail:
      'Using business operations mapping, teams identify that Order Fulfillment and Dock Scheduling are exposed to downstream disruption while Carrier Dispatch remains unaffected.',
    focus: 'Business Impact Analysis',
    scope: [
      { label: 'Order Fulfillment', style: 'bg-signal text-pitch font-bold' },
      { label: 'Dock Scheduling', style: 'bg-signal text-pitch font-bold' },
      { label: 'EDI & YMS', style: 'bg-neutral-700 text-white' },
    ],
  },
  {
    status: 'ACTIVE RESPONSE',
    title: 'Response teams investigate and mitigate the disruption',
    detail:
      'Admins, Hub Operators, and Security Managers collaborate within their assigned roles to document investigation findings, coordinate workarounds, and execute mitigation.',
    focus: 'Incident Coordination',
    scope: [
      { label: 'Admin', style: 'bg-neutral-700 text-white' },
      { label: 'Hub Operator', style: 'bg-neutral-700 text-white' },
      { label: 'Security Manager', style: 'bg-neutral-700 text-white' },
    ],
  },
  {
    status: 'RESOLVED & CLOSED',
    title: 'The incident progresses through resolution and closure',
    detail:
      'Once WMS service is restored and dependent business operations resume, the incident is resolved and closed with a complete activity record retained for auditability.',
    focus: 'Recovery & Auditability',
    scope: [
      { label: 'WMS Restored', style: 'bg-emerald-600 text-white font-bold' },
      { label: 'Audit Record Saved', style: 'bg-signal text-pitch font-bold' },
    ],
  },
]

export default function LandingPage({
  onNavigateLogin,
  onNavigateRegister,
  authenticatedUser,
  onNavigateDashboard,
}: LandingPageProps) {
  const [activeNav, setActiveNav] = useState('home')
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false)
  const [selectedNode, setSelectedNode] = useState<NodeData>(DEFAULT_NODE)
  const [scenarioStep, setScenarioStep] = useState(0)
  const [authModalOpen, setAuthModalOpen] = useState(false)
  const [authModalMode, setAuthModalMode] = useState<'signin' | 'register'>('signin')
  const [toastMessage, setToastMessage] = useState('')
  const [toastVisible, setToastVisible] = useState(false)

  const showToast = (msg: string) => {
    setToastMessage(msg)
    setToastVisible(true)
    setTimeout(() => setToastVisible(false), 3400)
  }

  const handleOpenAuth = (mode: 'signin' | 'register') => {
    setAuthModalMode(mode)
    setAuthModalOpen(true)
  }

  const handleSelectNode = (node: NodeData) => {
    setSelectedNode(node)
    showToast(`Inspecting ${node.code} · ${node.title}`)
  }

  const isEdgeHighlighted = (edgeId: string): string => {
    if (selectedNode.edgeIds.includes(edgeId)) {
      return selectedNode.isImpact ? 'dep-edge edge-impact' : 'dep-edge edge-active'
    }
    return 'dep-edge'
  }

  const currentStage = SCENARIO_STAGES[scenarioStep]

  return (
    <div className="rx-landing-page">
      {/* ========================================================================
          1. PITCH-BLACK GLOBAL NAVIGATION BAR
          ======================================================================== */}
      <header className="sticky top-0 z-40 bg-pitch text-white border-b-4 border-signal">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex items-center justify-between h-16 gap-4">
            {/* Brand Mark */}
            <a href="#home" className="flex items-center gap-3 text-left focus:outline-none group shrink-0">
              <div className="w-9 h-9 rounded bg-signal text-pitch flex items-center justify-center font-display font-extrabold text-lg tracking-tighter">
                RX
              </div>
              <div className="leading-tight">
                <div className="font-display font-extrabold text-lg tracking-tight text-white">
                  RESILIENCE<span className="text-signal">X</span>
                </div>
                <div className="text-[10px] font-semibold uppercase tracking-[0.14em] text-neutral-400">
                  Operational Resilience
                </div>
              </div>
            </a>

            {/* Desktop Navigation Links */}
            <nav className="hidden lg:flex items-center gap-1.5" aria-label="Main Navigation">
              {[
                { id: 'home', label: 'Home', href: '#home' },
                { id: 'platform', label: 'Platform', href: '#platform' },
                { id: 'capabilities', label: 'Capabilities', href: '#capabilities' },
                { id: 'how-it-works', label: 'How It Works', href: '#how-it-works' },
                { id: 'about', label: 'About', href: '#about' },
              ].map((item) => (
                <a
                  key={item.id}
                  href={item.href}
                  onClick={() => setActiveNav(item.id)}
                  className={`rx-nav-pill ${activeNav === item.id ? 'active' : ''}`}
                >
                  {item.label}
                </a>
              ))}
              <button
                type="button"
                onClick={() => {
                  setActiveNav('signin')
                  handleOpenAuth('signin')
                }}
                className={`rx-nav-pill ${activeNav === 'signin' ? 'active' : ''}`}
              >
                Sign In
              </button>
            </nav>

            {/* Right Action CTAs */}
            <div className="hidden sm:flex items-center gap-2.5 shrink-0">
              {authenticatedUser ? (
                <button
                  type="button"
                  onClick={onNavigateDashboard}
                  className="px-4 py-2 rounded-full text-xs font-bold bg-signal hover:bg-signalHover text-pitch border border-signal transition-colors flex items-center gap-1.5 shadow-sm"
                >
                  <span>Dashboard ({authenticatedUser.name})</span>
                  <span>→</span>
                </button>
              ) : (
                <>
                  <a
                    href="#platform"
                    onClick={() => setActiveNav('platform')}
                    className="rx-btn-explore-platform"
                  >
                    Explore Platform
                  </a>
                  <button
                    type="button"
                    onClick={() => handleOpenAuth('register')}
                    className="rx-btn-get-started"
                  >
                    Get Started
                  </button>
                </>
              )}
            </div>

            {/* Mobile Menu Toggle */}
            <button
              type="button"
              id="mobile-menu-btn"
              onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
              aria-label="Toggle Menu"
              className="lg:hidden p-2 rounded-full bg-carbon border border-neutral-800 text-white hover:text-signal hover:border-signal transition-colors"
            >
              <svg
                className="w-5 h-5"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
              >
                <line x1="3" y1="6" x2="21" y2="6"></line>
                <line x1="3" y1="12" x2="21" y2="12"></line>
                <line x1="3" y1="18" x2="21" y2="18"></line>
              </svg>
            </button>
          </div>

          {/* Mobile Navigation Drawer */}
          {mobileMenuOpen && (
            <div id="mobile-nav" className="lg:hidden pb-4 pt-2 border-t border-neutral-800 space-y-2">
              <div className="grid grid-cols-2 gap-2">
                {[
                  { id: 'home', label: 'Home', href: '#home' },
                  { id: 'platform', label: 'Platform', href: '#platform' },
                  { id: 'capabilities', label: 'Capabilities', href: '#capabilities' },
                  { id: 'how-it-works', label: 'How It Works', href: '#how-it-works' },
                  { id: 'about', label: 'About', href: '#about' },
                ].map((item) => (
                  <a
                    key={item.id}
                    href={item.href}
                    onClick={() => {
                      setActiveNav(item.id)
                      setMobileMenuOpen(false)
                    }}
                    className={`rx-nav-pill text-xs ${activeNav === item.id ? 'active' : 'bg-carbon text-neutral-200'}`}
                  >
                    {item.label}
                  </a>
                ))}
                <button
                  type="button"
                  onClick={() => {
                    setActiveNav('signin')
                    setMobileMenuOpen(false)
                    handleOpenAuth('signin')
                  }}
                  className={`rx-nav-pill text-xs ${activeNav === 'signin' ? 'active' : 'bg-carbon text-neutral-200'}`}
                >
                  Sign In
                </button>
              </div>
              <div className="flex items-center gap-2 pt-2">
                <a
                  href="#platform"
                  onClick={() => {
                    setActiveNav('platform')
                    setMobileMenuOpen(false)
                  }}
                  className="flex-1 text-center px-4 py-2 rounded-full text-xs font-semibold border border-neutral-700 text-white"
                >
                  Explore Platform
                </a>
                <button
                  type="button"
                  onClick={() => {
                    setMobileMenuOpen(false)
                    handleOpenAuth('register')
                  }}
                  className="flex-1 px-4 py-2 rounded-full text-xs font-bold bg-signal text-pitch"
                >
                  Get Started
                </button>
              </div>
            </div>
          )}
        </div>
      </header>

      <main className="flex-1">
        {/* ======================================================================
             2. HERO SECTION
             ====================================================================== */}
        <section id="home" className="bg-surface border-b border-borderLight">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-14 lg:py-20">
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-center">
              {/* Left Column: Core Positioning & CTAs */}
              <div className="lg:col-span-6 space-y-6">
                <div className="inline-flex items-center gap-2 px-3 py-1 rounded bg-pitch text-signal text-[11px] font-bold uppercase tracking-[0.14em]">
                  <span className="w-2 h-2 rounded-full bg-signal"></span>
                  <span>LOGISTICS OPERATIONAL RESILIENCE</span>
                </div>

                <h1 className="font-display font-extrabold text-3xl sm:text-4xl lg:text-5xl tracking-tight text-pitch leading-[1.12]">
                  Your Operations Are Connected. Your Resilience Should Be Too.
                </h1>

                <div className="space-y-3 text-sm sm:text-base text-neutral-700 leading-relaxed">
                  <p>
                    Modern logistics operations depend on interconnected systems, from Transportation Management
                    Systems and Warehouse Management Systems to EDI, telematics, and yard management.
                  </p>
                  <p>
                    When one system experiences a disruption, the consequences can extend across multiple business
                    operations.
                  </p>
                  <p className="font-medium text-pitch">
                    ResilienceX helps you visualize these dependencies, understand cascading impacts, coordinate
                    incident response, and manage operational recovery — all from one centralized platform.
                  </p>
                </div>

                {/* Hero CTAs */}
                <div className="flex flex-wrap items-center gap-3 pt-1">
                  <a
                    href="#platform"
                    className="rx-btn-explore"
                  >
                    <span>Explore ResilienceX</span>
                    <svg
                      className="w-4 h-4"
                      viewBox="0 0 24 24"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="2.4"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    >
                      <line x1="5" y1="12" x2="19" y2="12"></line>
                      <polyline points="12 5 19 12 12 19"></polyline>
                    </svg>
                  </a>
                  <a
                    href="#how-it-works"
                    className="rx-btn-discover"
                  >
                    <span>Discover How It Works</span>
                  </a>
                </div>

                {/* Supporting Keywords Strip */}
                <div className="pt-4 border-t border-borderLight">
                  <div className="text-[11px] font-bold uppercase tracking-wider text-neutral-500 mb-2.5">
                    See the impact. Understand the dependencies. Stay resilient.
                  </div>
                  <div className="flex flex-wrap gap-2">
                    <span className="px-3 py-1 rounded bg-white border border-borderLight text-xs font-semibold text-pitch">
                      Operational Visibility
                    </span>
                    <span className="px-3 py-1 rounded bg-white border border-borderLight text-xs font-semibold text-pitch">
                      Dependency Intelligence
                    </span>
                    <span className="px-3 py-1 rounded bg-white border border-borderLight text-xs font-semibold text-pitch">
                      Incident Coordination
                    </span>
                    <span className="px-3 py-1 rounded bg-white border border-borderLight text-xs font-semibold text-pitch">
                      Business Impact Analysis
                    </span>
                  </div>
                </div>
              </div>

              {/* Right Column: Interactive Operational Dependency Network Visual */}
              <div className="lg:col-span-6">
                <div className="bg-white border border-borderLight rounded-lg shadow-sm overflow-hidden">
                  {/* Panel Header */}
                  <div className="px-4 py-3 bg-pitch text-white flex flex-wrap items-center justify-between gap-2 border-b-2 border-signal">
                    <div className="flex items-center gap-2">
                      <span className="w-2 h-2 rounded-full bg-signal"></span>
                      <span className="font-display font-bold text-xs uppercase tracking-wider">
                        Operational Dependency Graph
                      </span>
                    </div>
                    <div className="flex items-center gap-3 text-[11px] font-medium text-neutral-300">
                      <span className="flex items-center gap-1.5">
                        <span className="w-2 h-2 rounded-full bg-white"></span> Operational
                      </span>
                      <span className="flex items-center gap-1.5">
                        <span className="w-2 h-2 rounded-full bg-red-500"></span> Disruption
                      </span>
                      <span className="flex items-center gap-1.5">
                        <span className="w-2 h-2 rounded-full bg-signal"></span> Impacted Op
                      </span>
                    </div>
                  </div>

                  {/* Interactive SVG Network */}
                  <div className="p-4 bg-surface">
                    <svg
                      viewBox="0 0 600 320"
                      className="w-full h-auto block bg-white border border-borderLight rounded"
                      aria-label="Interconnected Logistics Systems and Business Operations"
                    >
                      {/* Subtle Background Grid */}
                      <g stroke="#EFEFEF" strokeWidth="1">
                        <line x1="0" y1="80" x2="600" y2="80" />
                        <line x1="0" y1="160" x2="600" y2="160" />
                        <line x1="0" y1="240" x2="600" y2="240" />
                        <line x1="200" y1="0" x2="200" y2="320" />
                        <line x1="400" y1="0" x2="400" y2="320" />
                      </g>

                      {/* Column Labels */}
                      <text x="85" y="24" textAnchor="middle" fill="#737373" fontSize="9.5" fontWeight="700" letterSpacing="0.08em">
                        CORE SYSTEMS
                      </text>
                      <text x="300" y="24" textAnchor="middle" fill="#737373" fontSize="9.5" fontWeight="700" letterSpacing="0.08em">
                        CONNECTED SYSTEMS
                      </text>
                      <text x="510" y="24" textAnchor="middle" fill="#737373" fontSize="9.5" fontWeight="700" letterSpacing="0.08em">
                        BUSINESS OPERATIONS
                      </text>

                      {/* Dependency Edges */}
                      <g id="hero-edges">
                        <path id="edge-wms-edi" className={isEdgeHighlighted('edge-wms-edi')} d="M 150 92 C 195 92, 195 78, 235 78" />
                        <path id="edge-wms-yms" className={isEdgeHighlighted('edge-wms-yms')} d="M 150 92 C 195 92, 195 162, 235 162" />
                        <path id="edge-tms-edi" className={isEdgeHighlighted('edge-tms-edi')} d="M 150 185 C 195 185, 195 78, 235 78" />
                        <path id="edge-tms-tel" className={isEdgeHighlighted('edge-tms-tel')} d="M 150 185 C 195 185, 195 246, 235 246" />
                        <path id="edge-edi-ord" className={isEdgeHighlighted('edge-edi-ord')} d="M 365 78 C 405 78, 405 88, 435 88" />
                        <path id="edge-yms-dock" className={isEdgeHighlighted('edge-yms-dock')} d="M 365 162 C 405 162, 405 168, 435 168" />
                        <path id="edge-tel-flt" className={isEdgeHighlighted('edge-tel-flt')} d="M 365 246 C 405 246, 405 248, 435 248" />
                      </g>

                      {/* Node: WMS */}
                      <g
                        className="sys-node"
                        onClick={() =>
                          handleSelectNode({
                            code: 'WMS',
                            title: 'Warehouse Management System',
                            desc: 'Incident Active · Downstream dependencies traced to EDI, YMS, Order Fulfillment, and Dock Scheduling.',
                            edgeIds: ['edge-wms-edi', 'edge-wms-yms', 'edge-edi-ord', 'edge-yms-dock'],
                            isImpact: true,
                          })
                        }
                      >
                        <rect className="node-box" x="22" y="64" width="128" height="56" rx="5" fill="#FEF2F2" stroke="#DC2626" strokeWidth="2" />
                        <circle cx="36" cy="80" r="4" fill="#DC2626" />
                        <text x="46" y="84" fill="#991B1B" fontSize="10.5" fontWeight="800">WMS</text>
                        <text x="32" y="102" fill="#404040" fontSize="9" fontWeight="600">Warehouse Mgmt</text>
                        <rect x="96" y="70" width="46" height="14" rx="2" fill="#DC2626" />
                        <text x="119" y="80" textAnchor="middle" fill="#FFFFFF" fontSize="7.5" fontWeight="700">INCIDENT</text>
                      </g>

                      {/* Node: TMS */}
                      <g
                        className="sys-node"
                        onClick={() =>
                          handleSelectNode({
                            code: 'TMS',
                            title: 'Transportation Management System',
                            desc: 'Operational · Connected to EDI messaging and Fleet Telematics for shipment routing.',
                            edgeIds: ['edge-tms-edi', 'edge-tms-tel', 'edge-tel-flt'],
                            isImpact: false,
                          })
                        }
                      >
                        <rect className="node-box" x="22" y="157" width="128" height="56" rx="5" fill="#FFFFFF" stroke="#000000" strokeWidth="1.8" />
                        <circle cx="36" cy="173" r="4" fill="#000000" />
                        <text x="46" y="177" fill="#000000" fontSize="10.5" fontWeight="800">TMS</text>
                        <text x="32" y="195" fill="#525252" fontSize="9" fontWeight="500">Transport Mgmt</text>
                      </g>

                      {/* Node: EDI */}
                      <g
                        className="sys-node"
                        onClick={() =>
                          handleSelectNode({
                            code: 'EDI',
                            title: 'Electronic Data Interchange',
                            desc: 'Dependent System · Exchanges order & shipping notices between WMS, TMS, and Order Fulfillment.',
                            edgeIds: ['edge-wms-edi', 'edge-tms-edi', 'edge-edi-ord'],
                            isImpact: true,
                          })
                        }
                      >
                        <rect className="node-box" x="235" y="52" width="130" height="52" rx="5" fill="#FFFFFF" stroke="#000000" strokeWidth="1.8" />
                        <circle cx="249" cy="68" r="4" fill="#FFD400" stroke="#000000" strokeWidth="1" />
                        <text x="259" y="72" fill="#000000" fontSize="10.5" fontWeight="800">EDI Gateway</text>
                        <text x="245" y="90" fill="#525252" fontSize="9">Partner Messaging</text>
                      </g>

                      {/* Node: YMS */}
                      <g
                        className="sys-node"
                        onClick={() =>
                          handleSelectNode({
                            code: 'YMS',
                            title: 'Yard Management System',
                            desc: 'Dependent System · Relies on WMS allocation feeds to coordinate dock doors and trailer movements.',
                            edgeIds: ['edge-wms-yms', 'edge-yms-dock'],
                            isImpact: true,
                          })
                        }
                      >
                        <rect className="node-box" x="235" y="136" width="130" height="52" rx="5" fill="#FFFFFF" stroke="#000000" strokeWidth="1.8" />
                        <circle cx="249" cy="152" r="4" fill="#FFD400" stroke="#000000" strokeWidth="1" />
                        <text x="259" y="156" fill="#000000" fontSize="10.5" fontWeight="800">YMS</text>
                        <text x="245" y="174" fill="#525252" fontSize="9">Yard Management</text>
                      </g>

                      {/* Node: Telematics */}
                      <g
                        className="sys-node"
                        onClick={() =>
                          handleSelectNode({
                            code: 'TEL',
                            title: 'Telematics Platform',
                            desc: 'Operational · Provides fleet status and routing telemetry for Carrier Dispatch operations.',
                            edgeIds: ['edge-tms-tel', 'edge-tel-flt'],
                            isImpact: false,
                          })
                        }
                      >
                        <rect className="node-box" x="235" y="220" width="130" height="52" rx="5" fill="#FFFFFF" stroke="#000000" strokeWidth="1.8" />
                        <circle cx="249" cy="236" r="4" fill="#000000" />
                        <text x="259" y="240" fill="#000000" fontSize="10.5" fontWeight="800">Telematics</text>
                        <text x="245" y="258" fill="#525252" fontSize="9">Fleet Tracking</text>
                      </g>

                      {/* Business Operation 1: Order Fulfillment */}
                      <g
                        className="sys-node"
                        onClick={() =>
                          handleSelectNode({
                            code: 'OP-01',
                            title: 'Order Fulfillment',
                            desc: 'Impacted Business Operation · Depends on WMS inventory accuracy and EDI order confirmation.',
                            edgeIds: ['edge-wms-edi', 'edge-edi-ord'],
                            isImpact: true,
                          })
                        }
                      >
                        <rect className="node-box" x="435" y="62" width="145" height="52" rx="5" fill="#000000" stroke="#FFD400" strokeWidth="2" />
                        <text x="448" y="83" fill="#FFD400" fontSize="10" fontWeight="800">Order Fulfillment</text>
                        <text x="448" y="99" fill="#E5E5E5" fontSize="8.5">Impact Analysis Active</text>
                      </g>

                      {/* Business Operation 2: Dock Scheduling */}
                      <g
                        className="sys-node"
                        onClick={() =>
                          handleSelectNode({
                            code: 'OP-02',
                            title: 'Dock & Yard Dispatch',
                            desc: 'Impacted Business Operation · Depends on YMS and WMS staging availability.',
                            edgeIds: ['edge-wms-yms', 'edge-yms-dock'],
                            isImpact: true,
                          })
                        }
                      >
                        <rect className="node-box" x="435" y="142" width="145" height="52" rx="5" fill="#000000" stroke="#FFD400" strokeWidth="2" />
                        <text x="448" y="163" fill="#FFD400" fontSize="10" fontWeight="800">Dock Scheduling</text>
                        <text x="448" y="179" fill="#E5E5E5" fontSize="8.5">Downstream Dependency</text>
                      </g>

                      {/* Business Operation 3: Fleet Dispatch */}
                      <g
                        className="sys-node"
                        onClick={() =>
                          handleSelectNode({
                            code: 'OP-03',
                            title: 'Carrier Dispatch',
                            desc: 'Operational Business Activity · Supported by TMS and Telematics with no direct WMS outage impact.',
                            edgeIds: ['edge-tms-tel', 'edge-tel-flt'],
                            isImpact: false,
                          })
                        }
                      >
                        <rect className="node-box" x="435" y="222" width="145" height="52" rx="5" fill="#FFFFFF" stroke="#000000" strokeWidth="1.8" />
                        <text x="448" y="243" fill="#000000" fontSize="10" fontWeight="800">Carrier Dispatch</text>
                        <text x="448" y="259" fill="#525252" fontSize="8.5">Nominal Operations</text>
                      </g>
                    </svg>

                    {/* Selected Node Inspector Bar */}
                    <div className="mt-3 px-3.5 py-2.5 rounded bg-pitch text-white flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                      <div className="flex items-center gap-2.5">
                        <span id="hero-node-badge" className="px-2 py-0.5 rounded bg-signal text-pitch font-mono font-bold text-[11px] shrink-0">
                          {selectedNode.code}
                        </span>
                        <span id="hero-node-title" className="text-xs font-bold">
                          {selectedNode.title}
                        </span>
                      </div>
                      <span id="hero-node-desc" className="text-[11px] text-neutral-300">
                        {selectedNode.desc}
                      </span>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* ======================================================================
             3. PROBLEM STATEMENT SECTION
             ====================================================================== */}
        <section className="bg-white py-16 lg:py-20 border-b border-borderLight">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
            <div className="max-w-3xl">
              <div className="text-xs font-bold uppercase tracking-[0.14em] text-neutral-500 mb-2">
                The Operational Challenge
              </div>
              <h2 className="font-display font-extrabold text-2xl sm:text-3xl lg:text-4xl tracking-tight text-pitch">
                When One System Fails, The Entire Operation Can Feel It.
              </h2>
              <p className="mt-4 text-sm sm:text-base text-neutral-600 leading-relaxed">
                Logistics ecosystems are built on interconnected technologies. A disruption in one system can create
                unexpected consequences across departments, workflows, and critical business operations. Yet organizations
                often lack a unified view of how these systems depend on one another.
              </p>
            </div>

            {/* Three Problem Cards */}
            <div className="mt-10 grid grid-cols-1 md:grid-cols-3 gap-6">
              <div className="bg-surface border border-borderLight rounded-lg p-6 border-t-4 border-t-pitch flex flex-col justify-between">
                <div>
                  <div className="w-10 h-10 rounded bg-pitch text-signal flex items-center justify-center mb-4">
                    <svg className="w-5 h-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                      <rect x="3" y="3" width="7" height="7"></rect>
                      <rect x="14" y="3" width="7" height="7"></rect>
                      <rect x="14" y="14" width="7" height="7"></rect>
                      <rect x="3" y="14" width="7" height="7"></rect>
                    </svg>
                  </div>
                  <h3 className="font-display font-bold text-lg text-pitch">Fragmented Operational Visibility</h3>
                  <p className="mt-2.5 text-sm text-neutral-600 leading-relaxed">
                    Critical operational information is distributed across multiple systems and teams, making it difficult
                    to understand the overall impact of a disruption.
                  </p>
                </div>
              </div>

              <div className="bg-surface border border-borderLight rounded-lg p-6 border-t-4 border-t-signal flex flex-col justify-between">
                <div>
                  <div className="w-10 h-10 rounded bg-signal text-pitch flex items-center justify-center mb-4">
                    <svg className="w-5 h-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
                      <circle cx="18" cy="5" r="3"></circle>
                      <circle cx="6" cy="12" r="3"></circle>
                      <circle cx="18" cy="19" r="3"></circle>
                      <line x1="8.59" y1="13.51" x2="15.42" y2="17.49"></line>
                      <line x1="15.41" y1="6.51" x2="8.59" y2="10.49"></line>
                    </svg>
                  </div>
                  <h3 className="font-display font-bold text-lg text-pitch">Hidden System Dependencies</h3>
                  <p className="mt-2.5 text-sm text-neutral-600 leading-relaxed">
                    A failure in one application or infrastructure component may affect several downstream systems and
                    business operations. Without dependency visibility, these relationships are difficult to identify.
                  </p>
                </div>
              </div>

              <div className="bg-surface border border-borderLight rounded-lg p-6 border-t-4 border-t-pitch flex flex-col justify-between">
                <div>
                  <div className="w-10 h-10 rounded bg-pitch text-signal flex items-center justify-center mb-4">
                    <svg className="w-5 h-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                      <path d="M10.29 3.86L1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z"></path>
                      <line x1="12" y1="9" x2="12" y2="13"></line>
                      <line x1="12" y1="17" x2="12.01" y2="17"></line>
                    </svg>
                  </div>
                  <h3 className="font-display font-bold text-lg text-pitch">Uncoordinated Incident Response</h3>
                  <p className="mt-2.5 text-sm text-neutral-600 leading-relaxed">
                    When disruptions occur, teams need to understand what is affected, prioritize their response, coordinate
                    actions, and track recovery without relying on fragmented information.
                  </p>
                </div>
              </div>
            </div>

            {/* Closing Statement Banner */}
            <div className="mt-10 p-5 sm:p-6 rounded-lg bg-pitch text-white border-l-4 border-signal flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <p className="font-display font-semibold text-base sm:text-lg text-white">
                Operational resilience requires more than knowing that something failed. It requires understanding what that failure means for the business.
              </p>
              <a
                href="#platform"
                className="px-4 py-2 rounded bg-signal hover:bg-signalHover text-pitch font-bold text-xs uppercase tracking-wider whitespace-nowrap self-start sm:self-center transition-colors"
              >
                See The Solution
              </a>
            </div>
          </div>
        </section>

        {/* ======================================================================
             4. SOLUTION SECTION (#platform)
             ====================================================================== */}
        <section id="platform" className="bg-surface py-16 lg:py-20 border-b border-borderLight">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
            <div className="max-w-3xl">
              <span className="inline-block px-2.5 py-0.5 rounded bg-signal text-pitch font-bold text-xs uppercase tracking-wider mb-3">
                The Platform
              </span>
              <h2 className="font-display font-extrabold text-2xl sm:text-3xl lg:text-4xl tracking-tight text-pitch">
                Introducing ResilienceX
              </h2>
              <p className="mt-2 font-display font-semibold text-lg text-neutral-800">
                From isolated disruptions to connected operational intelligence.
              </p>
              <p className="mt-3 text-sm sm:text-base text-neutral-600 leading-relaxed">
                ResilienceX provides a centralized operational resilience environment that connects technology dependencies
                with business operations. By combining dependency mapping, impact analysis, and incident management,
                ResilienceX helps teams move from simply detecting disruptions to understanding their consequences and
                coordinating an effective response.
              </p>
            </div>

            {/* Four Core Capabilities */}
            <div className="mt-10 grid grid-cols-1 md:grid-cols-2 gap-6">
              <div className="bg-white border border-borderLight rounded-lg p-6 shadow-sm">
                <div className="flex items-center gap-3 mb-3">
                  <span className="px-2.5 py-1 rounded bg-pitch text-signal font-mono font-bold text-xs">01</span>
                  <h3 className="font-display font-bold text-lg text-pitch">Operational System Visibility</h3>
                </div>
                <p className="text-sm text-neutral-600 leading-relaxed">
                  Maintain a structured view of critical logistics systems and their operational relationships.
                </p>
                <div className="mt-4 pt-4 border-t border-borderLight">
                  <div className="text-[11px] font-bold uppercase tracking-wider text-neutral-500 mb-2">Supported Logistics Systems</div>
                  <div className="flex flex-wrap gap-2">
                    <span className="px-2.5 py-1 rounded bg-surface border border-borderLight text-xs font-semibold text-pitch">
                      Transportation Management Systems (TMS)
                    </span>
                    <span className="px-2.5 py-1 rounded bg-surface border border-borderLight text-xs font-semibold text-pitch">
                      Warehouse Management Systems (WMS)
                    </span>
                    <span className="px-2.5 py-1 rounded bg-surface border border-borderLight text-xs font-semibold text-pitch">
                      Electronic Data Interchange (EDI)
                    </span>
                    <span className="px-2.5 py-1 rounded bg-surface border border-borderLight text-xs font-semibold text-pitch">
                      Telematics platforms
                    </span>
                    <span className="px-2.5 py-1 rounded bg-surface border border-borderLight text-xs font-semibold text-pitch">
                      Yard Management Systems (YMS)
                    </span>
                  </div>
                </div>
              </div>

              <div className="bg-white border border-borderLight rounded-lg p-6 shadow-sm">
                <div className="flex items-center gap-3 mb-3">
                  <span className="px-2.5 py-1 rounded bg-signal text-pitch font-mono font-bold text-xs">02</span>
                  <h3 className="font-display font-bold text-lg text-pitch">Dependency Mapping</h3>
                </div>
                <p className="text-sm text-neutral-600 leading-relaxed">
                  Visualize relationships between interconnected systems and understand which components depend on others.
                </p>
                <p className="mt-3 text-sm text-neutral-600 leading-relaxed">
                  Identify upstream and downstream dependencies to understand how disruptions can propagate across your logistics infrastructure.
                </p>
              </div>

              <div className="bg-white border border-borderLight rounded-lg p-6 shadow-sm">
                <div className="flex items-center gap-3 mb-3">
                  <span className="px-2.5 py-1 rounded bg-signal text-pitch font-mono font-bold text-xs">03</span>
                  <h3 className="font-display font-bold text-lg text-pitch">Business Impact Analysis</h3>
                </div>
                <p className="text-sm text-neutral-600 leading-relaxed">
                  Connect affected systems to the business operations that depend on them.
                </p>
                <p className="mt-3 text-sm text-neutral-600 leading-relaxed">
                  Understand the potential operational consequences of a system disruption and identify affected business activities with clarity.
                </p>
              </div>

              <div className="bg-white border border-borderLight rounded-lg p-6 shadow-sm">
                <div className="flex items-center gap-3 mb-3">
                  <span className="px-2.5 py-1 rounded bg-pitch text-signal font-mono font-bold text-xs">04</span>
                  <h3 className="font-display font-bold text-lg text-pitch">Incident Coordination & Recovery</h3>
                </div>
                <p className="text-sm text-neutral-600 leading-relaxed">
                  Manage operational incidents through a structured lifecycle.
                </p>
                <p className="mt-3 text-sm text-neutral-600 leading-relaxed">
                  Record disruptions, track investigation and mitigation, coordinate response activities, and maintain visibility into resolution and recovery.
                </p>
              </div>
            </div>
          </div>
        </section>

        {/* ======================================================================
             5. HOW RESILIENCEX WORKS (#how-it-works)
             ====================================================================== */}
        <section id="how-it-works" className="bg-white py-16 lg:py-20 border-b border-borderLight">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
            <div className="max-w-3xl">
              <div className="text-xs font-bold uppercase tracking-[0.14em] text-neutral-500 mb-2">
                Operational Resilience Workflow
              </div>
              <h2 className="font-display font-extrabold text-2xl sm:text-3xl lg:text-4xl tracking-tight text-pitch">
                Understand. Analyze. Respond. Recover.
              </h2>
              <p className="mt-3 text-sm sm:text-base text-neutral-600">
                ResilienceX brings the operational resilience workflow together through four connected stages.
              </p>
            </div>

            <div className="mt-10 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
              <div className="bg-surface border border-borderLight rounded-lg p-5 relative border-t-4 border-t-pitch">
                <div className="font-mono text-xs font-bold text-neutral-500 mb-2">STEP 01</div>
                <h3 className="font-display font-bold text-base text-pitch">Map Your Operational Ecosystem</h3>
                <p className="mt-2 text-sm text-neutral-600 leading-relaxed">
                  Register critical systems and define their dependencies and relationships with business operations.
                </p>
              </div>

              <div className="bg-surface border border-borderLight rounded-lg p-5 relative border-t-4 border-t-signal">
                <div className="font-mono text-xs font-bold text-neutral-500 mb-2">STEP 02</div>
                <h3 className="font-display font-bold text-base text-pitch">Understand the Impact</h3>
                <p className="mt-2 text-sm text-neutral-600 leading-relaxed">
                  When a disruption occurs, use dependency relationships to analyze affected systems and business operations.
                </p>
              </div>

              <div className="bg-surface border border-borderLight rounded-lg p-5 relative border-t-4 border-t-signal">
                <div className="font-mono text-xs font-bold text-neutral-500 mb-2">STEP 03</div>
                <h3 className="font-display font-bold text-base text-pitch">Coordinate the Response</h3>
                <p className="mt-2 text-sm text-neutral-600 leading-relaxed">
                  Create and manage incidents, track their status, and support coordinated investigation and mitigation.
                </p>
              </div>

              <div className="bg-surface border border-borderLight rounded-lg p-5 relative border-t-4 border-t-pitch">
                <div className="font-mono text-xs font-bold text-neutral-500 mb-2">STEP 04</div>
                <h3 className="font-display font-bold text-base text-pitch">Track Recovery</h3>
                <p className="mt-2 text-sm text-neutral-600 leading-relaxed">
                  Follow incidents through resolution and closure while maintaining visibility into incident history and operational changes.
                </p>
              </div>
            </div>

            <p className="mt-8 text-sm font-semibold text-pitch border-l-4 border-signal pl-4">
              One connected view of your operational environment. A more structured approach to resilience.
            </p>
          </div>
        </section>

        {/* ======================================================================
             6. PLATFORM CAPABILITIES SECTION (#capabilities)
             ====================================================================== */}
        <section id="capabilities" className="bg-surface py-16 lg:py-20 border-b border-borderLight">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
            <div className="max-w-3xl">
              <div className="text-xs font-bold uppercase tracking-[0.14em] text-neutral-500 mb-2">
                Platform Capabilities
              </div>
              <h2 className="font-display font-extrabold text-2xl sm:text-3xl lg:text-4xl tracking-tight text-pitch">
                Everything Connected. Everything Accountable.
              </h2>
            </div>

            <div className="mt-10 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
              <div className="bg-white border border-borderLight rounded-lg p-5 shadow-sm hover:border-pitch transition-colors">
                <div className="w-8 h-8 rounded bg-pitch text-signal flex items-center justify-center font-mono text-xs font-bold mb-3">SM</div>
                <h3 className="font-display font-bold text-base text-pitch">System Management</h3>
                <p className="mt-2 text-xs sm:text-sm text-neutral-600 leading-relaxed">
                  Centralized registration and management of critical operational systems.
                </p>
              </div>

              <div className="bg-white border border-borderLight rounded-lg p-5 shadow-sm hover:border-pitch transition-colors">
                <div className="w-8 h-8 rounded bg-signal text-pitch flex items-center justify-center font-mono text-xs font-bold mb-3">DI</div>
                <h3 className="font-display font-bold text-base text-pitch">Dependency Intelligence</h3>
                <p className="mt-2 text-xs sm:text-sm text-neutral-600 leading-relaxed">
                  Visual representation of relationships between systems and their downstream dependencies.
                </p>
              </div>

              <div className="bg-white border border-borderLight rounded-lg p-5 shadow-sm hover:border-pitch transition-colors">
                <div className="w-8 h-8 rounded bg-pitch text-signal flex items-center justify-center font-mono text-xs font-bold mb-3">BO</div>
                <h3 className="font-display font-bold text-base text-pitch">Business Operations Mapping</h3>
                <p className="mt-2 text-xs sm:text-sm text-neutral-600 leading-relaxed">
                  Connect technology infrastructure with the business activities it supports.
                </p>
              </div>

              <div className="bg-white border border-borderLight rounded-lg p-5 shadow-sm hover:border-pitch transition-colors">
                <div className="w-8 h-8 rounded bg-signal text-pitch flex items-center justify-center font-mono text-xs font-bold mb-3">IA</div>
                <h3 className="font-display font-bold text-base text-pitch">Impact Analysis</h3>
                <p className="mt-2 text-xs sm:text-sm text-neutral-600 leading-relaxed">
                  Understand the operational consequences of system disruptions through dependency-based analysis.
                </p>
              </div>

              <div className="bg-white border border-borderLight rounded-lg p-5 shadow-sm hover:border-pitch transition-colors">
                <div className="w-8 h-8 rounded bg-pitch text-signal flex items-center justify-center font-mono text-xs font-bold mb-3">IM</div>
                <h3 className="font-display font-bold text-base text-pitch">Incident Management</h3>
                <p className="mt-2 text-xs sm:text-sm text-neutral-600 leading-relaxed">
                  Track disruptions through investigation, mitigation, resolution, and closure.
                </p>
              </div>

              <div className="bg-white border border-borderLight rounded-lg p-5 shadow-sm hover:border-pitch transition-colors">
                <div className="w-8 h-8 rounded bg-signal text-pitch flex items-center justify-center font-mono text-xs font-bold mb-3">ID</div>
                <h3 className="font-display font-bold text-base text-pitch">Identity & Access Management</h3>
                <p className="mt-2 text-xs sm:text-sm text-neutral-600 leading-relaxed">
                  Manage organizational users and assign operational roles with controlled access to platform capabilities.
                </p>
              </div>

              <div className="bg-white border border-borderLight rounded-lg p-5 shadow-sm hover:border-pitch transition-colors">
                <div className="w-8 h-8 rounded bg-pitch text-signal flex items-center justify-center font-mono text-xs font-bold mb-3">AU</div>
                <h3 className="font-display font-bold text-base text-pitch">Auditability & Incident History</h3>
                <p className="mt-2 text-xs sm:text-sm text-neutral-600 leading-relaxed">
                  Maintain incident activity records and trace important operational changes.
                </p>
              </div>

              <div className="bg-white border border-borderLight rounded-lg p-5 shadow-sm hover:border-pitch transition-colors">
                <div className="w-8 h-8 rounded bg-signal text-pitch flex items-center justify-center font-mono text-xs font-bold mb-3">OD</div>
                <h3 className="font-display font-bold text-base text-pitch">Operational Dashboards</h3>
                <p className="mt-2 text-xs sm:text-sm text-neutral-600 leading-relaxed">
                  Bring operational information together to support situational awareness and decision-making.
                </p>
              </div>
            </div>
          </div>
        </section>

        {/* ======================================================================
             7. EXAMPLE USE CASE SECTION (INTERACTIVE INCIDENT SCENARIO)
             ====================================================================== */}
        <section className="bg-white py-16 lg:py-20 border-b border-borderLight">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
            <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4">
              <div className="max-w-3xl">
                <span className="inline-block px-2.5 py-0.5 rounded bg-pitch text-signal font-bold text-xs uppercase tracking-wider mb-2">
                  Illustrative Scenario
                </span>
                <h2 className="font-display font-extrabold text-2xl sm:text-3xl lg:text-4xl tracking-tight text-pitch">
                  See How a Single Disruption Can Affect an Entire Operation.
                </h2>
              </div>
              <span className="text-xs font-medium text-neutral-500 bg-surface border border-borderLight px-3 py-1.5 rounded self-start lg:self-end">
                Illustrative operational workflow example
              </span>
            </div>

            <div className="mt-8 grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
              {/* Left: 6-Step Incident Flow */}
              <div className="lg:col-span-7 bg-surface border border-borderLight rounded-lg p-6">
                <h3 className="font-display font-bold text-xl text-pitch">
                  When a Warehouse Management System Goes Offline.
                </h3>
                <p className="mt-2 text-sm text-neutral-600 leading-relaxed">
                  Imagine a warehouse management system experiences an unexpected disruption. The warehouse's operational
                  workflows may be affected, while connected systems and dependent business activities may experience downstream
                  consequences. ResilienceX helps teams understand the dependency relationships, identify affected business
                  operations, create an incident, coordinate the response, and track recovery.
                </p>

                <div className="mt-6 space-y-2.5">
                  {SCENARIO_STAGES.map((stg, idx) => {
                    const isActive = scenarioStep === idx
                    return (
                      <button
                        key={stg.title}
                        type="button"
                        onClick={() => setScenarioStep(idx)}
                        className={`w-full text-left p-3.5 rounded-md flex items-center gap-3 transition-colors ${
                          isActive
                            ? 'border border-pitch bg-pitch text-white'
                            : 'border border-borderLight bg-white text-pitch hover:border-pitch'
                        }`}
                      >
                        <span
                          className={`w-6 h-6 rounded font-mono font-bold text-xs flex items-center justify-center shrink-0 ${
                            isActive
                              ? 'bg-signal text-pitch'
                              : 'bg-surface border border-borderLight text-pitch'
                          }`}
                        >
                          {idx + 1}
                        </span>
                        <span className={`text-sm ${isActive ? 'font-semibold' : 'font-medium'}`}>{stg.title}</span>
                      </button>
                    )
                  })}
                </div>
              </div>

              {/* Right: Stage Context Card */}
              <div className="lg:col-span-5 bg-pitch text-white rounded-lg border border-pitch overflow-hidden shadow-sm">
                <div className="px-5 py-4 border-b border-neutral-800 flex items-center justify-between">
                  <span className="font-mono text-xs font-bold text-signal">
                    STAGE {scenarioStep + 1} OF {SCENARIO_STAGES.length}
                  </span>
                  <span className="px-2 py-0.5 rounded bg-neutral-800 text-neutral-200 text-[11px] font-semibold">
                    {currentStage.status}
                  </span>
                </div>

                <div className="p-6 space-y-5">
                  <div>
                    <h4 className="font-display font-bold text-lg text-white">{currentStage.title}</h4>
                    <p className="mt-2 text-sm text-neutral-300 leading-relaxed">{currentStage.detail}</p>
                  </div>

                  <div className="grid grid-cols-2 gap-3 pt-2">
                    <div className="p-3 rounded bg-carbon border border-neutral-800">
                      <div className="text-[10px] font-bold uppercase tracking-wider text-neutral-400">Primary System</div>
                      <div className="text-xs font-bold text-white mt-1">WMS (Warehouse)</div>
                    </div>
                    <div className="p-3 rounded bg-carbon border border-neutral-800">
                      <div className="text-[10px] font-bold uppercase tracking-wider text-neutral-400">Platform Focus</div>
                      <div className="text-xs font-bold text-signal mt-1">{currentStage.focus}</div>
                    </div>
                  </div>

                  <div className="p-4 rounded bg-carbon border border-neutral-800">
                    <div className="text-[10px] font-bold uppercase tracking-wider text-neutral-400 mb-2">
                      Affected Operational Scope
                    </div>
                    <div className="flex flex-wrap gap-1.5">
                      {currentStage.scope.map((tag) => (
                        <span key={tag.label} className={`px-2 py-0.5 rounded text-[11px] ${tag.style}`}>
                          {tag.label}
                        </span>
                      ))}
                    </div>
                  </div>

                  <div className="flex items-center justify-between pt-2 border-t border-neutral-800">
                    <button
                      type="button"
                      onClick={() =>
                        setScenarioStep((prev) => (prev - 1 + SCENARIO_STAGES.length) % SCENARIO_STAGES.length)
                      }
                      className="px-3 py-1.5 rounded bg-carbon hover:bg-neutral-800 border border-neutral-700 text-xs font-semibold text-white transition-colors"
                    >
                      ← Previous Stage
                    </button>
                    <button
                      type="button"
                      onClick={() => setScenarioStep((prev) => (prev + 1) % SCENARIO_STAGES.length)}
                      className="px-3 py-1.5 rounded bg-signal hover:bg-signalHover text-pitch text-xs font-bold transition-colors"
                    >
                      Next Stage →
                    </button>
                  </div>
                </div>
              </div>
            </div>

            <p className="mt-8 text-base font-display font-bold text-pitch text-center">
              Don't just know which system failed. Understand what the failure means for your operations.
            </p>
          </div>
        </section>

        {/* ======================================================================
             8. SECURITY & ACCESS MANAGEMENT SECTION (#about)
             ====================================================================== */}
        <section id="about" className="bg-surface py-16 lg:py-20 border-b border-borderLight">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
            <div className="max-w-3xl">
              <div className="text-xs font-bold uppercase tracking-[0.14em] text-neutral-500 mb-2">
                Security & Access Governance
              </div>
              <h2 className="font-display font-extrabold text-2xl sm:text-3xl lg:text-4xl tracking-tight text-pitch">
                Right Access. Clear Responsibility.
              </h2>
              <p className="mt-3 text-sm sm:text-base text-neutral-600 leading-relaxed">
                Operational resilience requires collaboration across teams without compromising accountability.
                ResilienceX provides tenant-scoped access management with distinct account ownership and operational
                permissions.
              </p>
            </div>

            {/* Account Ownership + Operational Roles */}
            <div className="mt-10 grid grid-cols-1 lg:grid-cols-12 gap-6">
              {/* Account Ownership: Root */}
              <div className="lg:col-span-4 bg-pitch text-white rounded-lg p-6 border-t-4 border-t-signal flex flex-col justify-between">
                <div>
                  <div className="inline-block px-2.5 py-0.5 rounded bg-signal text-pitch font-mono text-xs font-bold uppercase">
                    Account Ownership
                  </div>
                  <h3 className="mt-4 font-display font-extrabold text-2xl text-white">Root</h3>
                  <p className="mt-2 text-sm text-neutral-300 leading-relaxed">
                    The Root account manages the organization's IAM workforce and operational role assignments.
                  </p>
                </div>
                <div className="mt-6 pt-4 border-t border-neutral-800 text-xs text-neutral-400">
                  Tenant-scoped governance & workforce administration
                </div>
              </div>

              {/* Three Operational Roles */}
              <div className="lg:col-span-8 grid grid-cols-1 md:grid-cols-3 gap-5">
                <div className="bg-white border border-borderLight rounded-lg p-5 shadow-sm border-t-4 border-t-pitch">
                  <div className="text-[11px] font-bold uppercase tracking-wider text-neutral-500">Operational Role</div>
                  <h3 className="mt-2 font-display font-bold text-lg text-pitch">Admin</h3>
                  <p className="mt-2 text-sm text-neutral-600 leading-relaxed">
                    Manages operational systems, dependencies, business operations, and incidents.
                  </p>
                </div>

                <div className="bg-white border border-borderLight rounded-lg p-5 shadow-sm border-t-4 border-t-signal">
                  <div className="text-[11px] font-bold uppercase tracking-wider text-neutral-500">Operational Role</div>
                  <h3 className="mt-2 font-display font-bold text-lg text-pitch">Hub Operator</h3>
                  <p className="mt-2 text-sm text-neutral-600 leading-relaxed">
                    Monitors operational information and participates in frontline incident response.
                  </p>
                </div>

                <div className="bg-white border border-borderLight rounded-lg p-5 shadow-sm border-t-4 border-t-pitch">
                  <div className="text-[11px] font-bold uppercase tracking-wider text-neutral-500">Operational Role</div>
                  <h3 className="mt-2 font-display font-bold text-lg text-pitch">Security Manager</h3>
                  <p className="mt-2 text-sm text-neutral-600 leading-relaxed">
                    Supports incident investigation, monitoring, and investigation documentation.
                  </p>
                </div>
              </div>
            </div>

            {/* Security Statement */}
            <div className="mt-8 p-5 rounded-lg bg-white border border-borderLight flex items-start gap-3.5">
              <div className="w-8 h-8 rounded bg-pitch text-signal flex items-center justify-center shrink-0 mt-0.5">
                <svg className="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"></path>
                </svg>
              </div>
              <p className="text-sm text-neutral-700 leading-relaxed">
                <span className="font-bold text-pitch">Tenant Isolation & Role-Based Authorization:</span> Role-based
                authorization and tenant isolation help ensure users access only the resources and capabilities permitted to
                their organization and assigned responsibilities.
              </p>
            </div>
          </div>
        </section>

        {/* ======================================================================
             9. VALUE PROPOSITION SECTION
             ====================================================================== */}
        <section className="bg-white py-16 lg:py-20 border-b border-borderLight">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
            <div className="max-w-3xl">
              <div className="text-xs font-bold uppercase tracking-[0.14em] text-neutral-500 mb-2">
                Why ResilienceX
              </div>
              <h2 className="font-display font-extrabold text-2xl sm:text-3xl lg:text-4xl tracking-tight text-pitch">
                Move From Reactive Troubleshooting to Informed Operational Resilience.
              </h2>
            </div>

            <div className="mt-10 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
              <div className="p-6 rounded-lg bg-surface border border-borderLight">
                <div className="w-2.5 h-2.5 rounded-full bg-signal border border-pitch/30 mb-3"></div>
                <h3 className="font-display font-bold text-base text-pitch">Better Visibility</h3>
                <p className="mt-2 text-sm text-neutral-600 leading-relaxed">
                  Understand how your operational systems and business activities are connected.
                </p>
              </div>

              <div className="p-6 rounded-lg bg-surface border border-borderLight">
                <div className="w-2.5 h-2.5 rounded-full bg-pitch mb-3"></div>
                <h3 className="font-display font-bold text-base text-pitch">Faster Impact Understanding</h3>
                <p className="mt-2 text-sm text-neutral-600 leading-relaxed">
                  Identify affected systems and business operations when disruptions occur.
                </p>
              </div>

              <div className="p-6 rounded-lg bg-surface border border-borderLight">
                <div className="w-2.5 h-2.5 rounded-full bg-signal border border-pitch/30 mb-3"></div>
                <h3 className="font-display font-bold text-base text-pitch">Structured Coordination</h3>
                <p className="mt-2 text-sm text-neutral-600 leading-relaxed">
                  Bring incident information, response activities, and investigation history into one environment.
                </p>
              </div>

              <div className="p-6 rounded-lg bg-surface border border-borderLight">
                <div className="w-2.5 h-2.5 rounded-full bg-pitch mb-3"></div>
                <h3 className="font-display font-bold text-base text-pitch">Greater Accountability</h3>
                <p className="mt-2 text-sm text-neutral-600 leading-relaxed">
                  Maintain traceability through role-based access and incident audit records.
                </p>
              </div>
            </div>
          </div>
        </section>

        {/* ======================================================================
             10. FINAL CTA SECTION
             ====================================================================== */}
        <section className="bg-pitch text-white py-16 lg:py-20 border-t-4 border-signal">
          <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 text-center">
            <h2 className="font-display font-extrabold text-2xl sm:text-3xl lg:text-4xl tracking-tight text-white">
              Build a More Resilient Operational Ecosystem.
            </h2>
            <p className="mt-4 text-sm sm:text-base text-neutral-300 max-w-2xl mx-auto leading-relaxed">
              Your logistics operations depend on interconnected systems. Give your teams the visibility and structure they
              need to understand disruptions, coordinate responses, and manage recovery.
            </p>
            <div className="mt-8 flex flex-wrap items-center justify-center gap-3">
              <button
                type="button"
                onClick={onNavigateRegister}
                className="px-6 py-3 rounded-md bg-signal hover:bg-signalHover text-pitch font-bold text-sm transition-colors"
              >
                Get Started
              </button>
              <button
                type="button"
                onClick={onNavigateLogin}
                className="px-6 py-3 rounded-md bg-carbon hover:bg-neutral-800 text-white border border-neutral-700 font-semibold text-sm transition-colors"
              >
                Sign In
              </button>
            </div>
          </div>
        </section>
      </main>

      {/* ========================================================================
           11. FOOTER
           ======================================================================== */}
      <footer className="bg-carbon text-neutral-400 border-t border-neutral-800 py-10 px-4 sm:px-6 lg:px-8">
        <div className="max-w-7xl mx-auto">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-6 pb-8 border-b border-neutral-800">
            <div>
              <div className="flex items-center gap-2.5">
                <div className="w-7 h-7 rounded bg-signal text-pitch flex items-center justify-center font-display font-extrabold text-xs">
                  RX
                </div>
                <span className="font-display font-extrabold text-base text-white">
                  RESILIENCE<span className="text-signal">X</span>
                </span>
              </div>
              <p className="mt-2 text-xs text-neutral-400">
                Connecting systems. Understanding impact. Strengthening operational resilience.
              </p>
            </div>

            <nav className="flex flex-wrap items-center gap-5 text-xs font-medium text-neutral-300" aria-label="Footer Navigation">
              <a href="#platform" className="hover:text-signal transition-colors">Platform</a>
              <a href="#capabilities" className="hover:text-signal transition-colors">Capabilities</a>
              <a href="#how-it-works" className="hover:text-signal transition-colors">How It Works</a>
              <a href="#about" className="hover:text-signal transition-colors">About</a>
              <button type="button" onClick={onNavigateLogin} className="hover:text-signal transition-colors">
                Sign In
              </button>
            </nav>
          </div>

          <div className="pt-6 flex flex-col sm:flex-row items-center justify-between gap-2 text-xs text-neutral-500">
            <div>ResilienceX — Logistics Operational Resilience &amp; Intelligence.</div>
            <div>© 2026 ResilienceX. All rights reserved.</div>
          </div>
        </div>
      </footer>

      {/* ========================================================================
           12. QUICK AUTH MODAL
           ======================================================================== */}
      {authModalOpen && (
        <div
          id="auth-modal"
          onClick={(e) => {
            if ((e.target as HTMLElement).id === 'auth-modal') setAuthModalOpen(false)
          }}
          className="rx-modal-backdrop"
        >
          <div className="rx-modal-card">
            <div className="bg-pitch text-white p-6 border-b-4 border-signal flex items-start justify-between gap-4">
              <div>
                <div className="flex items-center gap-2.5 mb-2">
                  <div className="w-7 h-7 rounded bg-signal text-pitch flex items-center justify-center font-display font-extrabold text-xs">
                    RX
                  </div>
                  <span className="font-display font-extrabold text-base">
                    RESILIENCE<span className="text-signal">X</span>
                  </span>
                </div>
                <h3 className="font-display font-bold text-lg">
                  {authModalMode === 'register' ? 'Get Started with ResilienceX' : 'Sign In to ResilienceX'}
                </h3>
                <p className="text-xs text-neutral-400 mt-0.5">
                  {authModalMode === 'register'
                    ? 'Create your organization operational resilience workspace.'
                    : 'Access your organization operational resilience workspace.'}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setAuthModalOpen(false)}
                aria-label="Close modal"
                className="w-8 h-8 rounded bg-neutral-800 hover:bg-signal hover:text-pitch text-white font-bold flex items-center justify-center transition-colors"
              >
                &times;
              </button>
            </div>

            <div className="p-6">
              <div className="grid grid-cols-2 bg-surface p-1 rounded-md border border-borderLight mb-5">
                <button
                  type="button"
                  onClick={() => setAuthModalMode('signin')}
                  className={`py-2 text-xs font-bold rounded transition-colors ${
                    authModalMode === 'signin' ? 'bg-pitch text-signal' : 'text-neutral-600 hover:text-pitch'
                  }`}
                >
                  Sign In
                </button>
                <button
                  type="button"
                  onClick={() => setAuthModalMode('register')}
                  className={`py-2 text-xs font-bold rounded transition-colors ${
                    authModalMode === 'register' ? 'bg-pitch text-signal' : 'text-neutral-600 hover:text-pitch'
                  }`}
                >
                  Get Started
                </button>
              </div>

              <div className="space-y-4">
                <p className="text-xs text-neutral-600">
                  {authModalMode === 'register'
                    ? 'Register your Root account or set up your IAM operational role.'
                    : 'Sign in to access your operational systems, dependencies, and incidents.'}
                </p>
                <button
                  type="button"
                  onClick={() => {
                    setAuthModalOpen(false)
                    if (authModalMode === 'register') {
                      onNavigateRegister()
                    } else {
                      onNavigateLogin()
                    }
                  }}
                  className="w-full py-2.5 rounded-md bg-signal hover:bg-signalHover text-pitch font-bold text-sm border border-pitch/15 transition-colors"
                >
                  {authModalMode === 'register' ? 'Continue to Registration →' : 'Continue to Sign In →'}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ========================================================================
           13. TOAST NOTIFICATION
           ======================================================================== */}
      <div id="toast" className={`rx-toast ${toastVisible ? 'show' : ''}`}>
        <span className="w-2 h-2 rounded-full bg-signal shrink-0"></span>
        <span id="toast-message" className="text-xs font-semibold">{toastMessage}</span>
      </div>
    </div>
  )
}
