import { useEffect, useRef, useState } from 'react'
import type { FormEvent } from 'react'
import type { UserRole } from '../auth/session'
import { roleLabels } from '../auth/session'
import { pagesByRole } from '../data/mockData'
import type { Page } from '../types'
import './WebsiteChatbot.css'

interface Message {
  id: number
  author: 'assistant' | 'user'
  text: string
}

const pageDetails: Record<Page, { label: string; description: string; keywords: string[] }> = {
  Overview: {
    label: 'Overview',
    description: 'monitor system health, active incidents, business operations, and continuity at a glance',
    keywords: ['overview', 'dashboard', 'home', 'summary'],
  },
  Shipments: {
    label: 'Shipments',
    description: 'review shipment status, destinations, and estimated arrival information',
    keywords: ['shipment', 'shipments', 'delivery', 'tracking', 'eta'],
  },
  Systems: {
    label: 'Systems',
    description: 'review logistics systems and their health; system management actions depend on your role',
    keywords: ['system', 'systems', 'tms', 'wms', 'edi', 'telematics'],
  },
  Dependencies: {
    label: 'Dependencies',
    description: 'understand relationships and dependencies between logistics systems',
    keywords: ['dependency', 'dependencies', 'relationship', 'relationships'],
  },
  Operations: {
    label: 'Operations',
    description: 'review business operations and the systems that support them',
    keywords: ['business operation', 'business operations'],
  },
  Incidents: {
    label: 'Incidents',
    description: 'review active incidents or report a disruption',
    keywords: ['incident', 'incidents', 'disruption', 'alert'],
  },
  ImpactAnalysis: {
    label: 'Impact analysis',
    description: 'assess which systems and business operations may be affected by a system disruption',
    keywords: ['impact', 'affected', 'analysis'],
  },
  Continuity: {
    label: 'Continuity',
    description: 'review continuity status and the actions available to your role',
    keywords: ['continuity', 'continue', 'approve', 'approval', 'continuity plan'],
  },
  Recovery: {
    label: 'Recovery',
    description: 'review system recovery progress and role-authorized recovery actions',
    keywords: ['recovery', 'restore', 'restoration', 'reconcile'],
  },
  IamManagement: {
    label: 'IAM management',
    description: 'manage identity and access settings',
    keywords: ['iam', 'identity', 'access management', 'users'],
  },
}

const suggestionsByRole: Record<UserRole, string[]> = {
  'operations-manager': ['What can I access?', 'How do I approve continuity?', 'Where can I see shipments?'],
  'security-admin': ['What can I access?', 'How do I manage recovery?', 'Where can I review dependencies?'],
  'hub-operator': ['What can I access?', 'Can I update a shipment?', 'How do I view continuity status?'],
}

function getRoleAnswer(question: string, role: UserRole): string {
  const text = question.toLowerCase()
  const availablePages = pagesByRole[role]
  const pageNames = availablePages.map((page) => pageDetails[page].label).join(', ')

  if (/\bwhat can i access\b|\bwhat can i do\b|\bwhat (pages|sections|features|tools).*(available|access)\b|\bwhat is available to me\b|\bmy role\b|\bpermissions?\b/.test(text)) {
    return `Your ${roleLabels[role]} workspace includes: ${pageNames}. The navigation only shows sections enabled for your role.`
  }

  if (/\b(shipment|shipments|delivery|deliveries|tracking|track|eta)\b/.test(text)) {
    if (!availablePages.includes('Shipments')) {
      return 'Shipments is not available to your role. I can only help with sections enabled for your account.'
    }
    if (role === 'hub-operator') {
      return 'Open Shipments to review your assigned shipments. You can record an update when continuity is active; shipment actions are limited to your assigned loads.'
    }
    return role === 'operations-manager'
      ? 'Open Shipments to review the full shipment list, status, destinations, and estimated arrivals. Shipment update actions are not enabled for your role.'
      : 'Open Shipments to review shipment status, destinations, and estimated arrivals.'
  }

  if (/\b(approve|approval|decline)\b/.test(text) || /\bcontinuity\b/.test(text)) {
    if (role === 'operations-manager') {
      return 'Open Continuity to review the request and approve or decline activation. The Operations Manager role controls that decision.'
    }
    if (role === 'hub-operator') {
      return 'Open Continuity to review continuity status. Approval and decline controls are not enabled for your role; shipment updates are enabled only while continuity is active.'
    }
    return 'Open Continuity to review its status. Approval and decline controls are not enabled for your role.'
  }

  if (/\b(recovery|restore|restoration|reconcile)\b/.test(text)) {
    if (!availablePages.includes('Recovery')) {
      return 'Recovery is not available to your role. I can only help with sections enabled for your account.'
    }
    return role === 'security-admin'
      ? 'Open Recovery to manage restoration, validate permanent systems, and reconcile data.'
      : 'Open Recovery to review recovery progress. Restoration and reconciliation controls are not enabled for your role.'
  }

  if (/\b(dependency|dependencies|relationship|relationships)\b/.test(text)) {
    if (!availablePages.includes('Dependencies')) {
      return 'Dependencies is not available to your role. I can only help with sections enabled for your account.'
    }
    return 'Open Dependencies to review how logistics systems rely on one another.'
  }

  if (/\b(impact|affected|impact analysis)\b/.test(text)) {
    return 'Open Impact analysis to assess the systems and business operations that may be affected by a disruption.'
  }

  if (/\b(incident|incidents|disruption|alert)\b/.test(text)) {
    return 'Open Incidents to review incidents or report a disruption. Impact analysis can help assess affected systems and operations.'
  }

  if (/\b(system|systems|tms|wms|edi|telematics)\b/.test(text)) {
    return role === 'hub-operator'
      ? 'Open Systems to review logistics systems and their health. System configuration and management actions are not enabled for your role.'
      : 'Open Systems to review logistics system health and configuration. Your available management actions are shown in that section.'
  }

  if (/\b(operation|operations)\b/.test(text) && !/\b(login|sign in|log in)\b/.test(text)) {
    if (!availablePages.includes('Operations')) {
      return 'Business Operations is not available to your role. I can only help with sections enabled for your account.'
    }
    return 'Open Operations to review business operations and their supporting systems.'
  }

  if (/^(hi|hello|hey|good morning|good afternoon)\b/.test(text)) {
    return `Hello! I can help you navigate ResilienceX as a ${roleLabels[role]}. Ask about one of your available sections or actions.`
  }

  const matchingPage = availablePages.find((page) =>
    pageDetails[page].keywords.some((keyword) => text.includes(keyword)),
  )
  if (matchingPage) {
    return `Open ${pageDetails[matchingPage].label} to ${pageDetails[matchingPage].description}.`
  }

  return `I can help with navigation and feature guidance for your ${roleLabels[role]} workspace. Your available sections are ${pageNames}. I don't have access to live operational values or other roles' tools.`
}

export default function WebsiteChatbot({ role }: { role: UserRole }) {
  const [isOpen, setIsOpen] = useState(false)
  const [question, setQuestion] = useState('')
  const [messages, setMessages] = useState<Message[]>([{
    id: 0,
    author: 'assistant',
    text: `Hi! I'm your ResilienceX help assistant. I can answer questions about features available to your ${roleLabels[role]} role.`,
  }])
  const messageListRef = useRef<HTMLDivElement>(null)
  const nextMessageId = useRef(1)

  useEffect(() => {
    messageListRef.current?.scrollTo({ top: messageListRef.current.scrollHeight, behavior: 'smooth' })
  }, [messages, isOpen])

  function submitQuestion(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const submittedQuestion = question.trim()
    if (!submittedQuestion) return

    const nextId = nextMessageId.current
    nextMessageId.current += 2
    setMessages((current) => [
      ...current,
      { id: nextId, author: 'user', text: submittedQuestion },
      { id: nextId + 1, author: 'assistant', text: getRoleAnswer(submittedQuestion, role) },
    ])
    setQuestion('')
  }

  return (
    <div className="rx-chatbot">
      {isOpen && (
        <section className="rx-chat-panel" aria-label="ResilienceX website help">
          <header className="rx-chat-header">
            <span className="rx-chat-avatar" aria-hidden="true">
              <img src="/remove-bg-preview.png" alt="" />
            </span>
            <span className="rx-chat-title">
              <strong>Workspace assistant</strong>
              <small>{roleLabels[role]} · role-specific help</small>
            </span>
            <button type="button" className="rx-chat-close" onClick={() => setIsOpen(false)} aria-label="Close assistant">
              ×
            </button>
          </header>
          <div className="rx-chat-messages" ref={messageListRef} aria-live="polite">
            {messages.map((message) => (
              <p className={`rx-chat-message is-${message.author}`} key={message.id}>{message.text}</p>
            ))}
          </div>
          <div className="rx-chat-suggestions" aria-label="Suggested questions">
            {suggestionsByRole[role].map((suggestion) => (
              <button type="button" key={suggestion} onClick={() => {
                setQuestion(suggestion)
              }}>
                {suggestion}
              </button>
            ))}
          </div>
          <form className="rx-chat-form" onSubmit={submitQuestion}>
            <label className="rx-chat-sr-only" htmlFor="rx-chat-question">Ask about this website</label>
            <input
              id="rx-chat-question"
              value={question}
              onChange={(event) => setQuestion(event.target.value)}
              placeholder="Ask about your workspace..."
              maxLength={500}
            />
            <button type="submit" disabled={!question.trim()} aria-label="Send question">
              <svg aria-hidden="true" viewBox="0 0 20 20" fill="none">
                <path d="M3 10h13m-5-5 5 5-5 5" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
              </svg>
            </button>
          </form>
        </section>
      )}
      <button
        type="button"
        className={`rx-chat-launcher${isOpen ? ' is-open' : ''}`}
        onClick={() => setIsOpen((open) => !open)}
        aria-expanded={isOpen}
        aria-label={isOpen ? 'Close website assistant' : 'Open website assistant'}
      >
        {isOpen ? '×' : <><span className="rx-chat-launcher-icon" aria-hidden="true">?</span><span>Ask ResilienceX</span></>}
      </button>
    </div>
  )
}
