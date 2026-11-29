import { useEffect, useState } from 'react'
import type { Page } from '../types'

export type AppView = 'landing' | 'login' | 'register' | 'dashboard'

export interface RouteState {
  view: AppView
  dashboardPage?: Page
  param?: string
}

const DEFAULT_ROUTE: RouteState = { view: 'landing' }

const PAGE_MAP: Record<string, Page> = {
  overview: 'Overview',
  systems: 'Systems',
  dependencies: 'Dependencies',
  operations: 'Operations',
  incidents: 'Incidents',
  'impact-analysis': 'ImpactAnalysis',
  shipments: 'Shipments',
  continuity: 'Continuity',
  recovery: 'Recovery',
  iam: 'IamManagement',
}

const REVERSE_PAGE_MAP: Record<Page, string> = {
  Overview: 'overview',
  Systems: 'systems',
  Dependencies: 'dependencies',
  Operations: 'operations',
  Incidents: 'incidents',
  ImpactAnalysis: 'impact-analysis',
  Shipments: 'shipments',
  Continuity: 'continuity',
  Recovery: 'recovery',
  IamManagement: 'iam',
}

export function parseHash(hash: string): RouteState {
  const clean = hash.replace(/^#\/?/, '').trim()
  if (!clean || clean === 'landing') {
    return { view: 'landing' }
  }
  if (clean === 'login' || clean === 'signin') {
    return { view: 'login' }
  }
  if (clean === 'register' || clean === 'get-started' || clean === 'signup') {
    return { view: 'register' }
  }

  if (clean.startsWith('dashboard')) {
    const parts = clean.split('/')
    const pageSegment = parts[1]?.toLowerCase() || 'overview'
    const page = PAGE_MAP[pageSegment] || 'Overview'
    const urlParams = new URLSearchParams(parts[2] || window.location.search)
    const param = urlParams.get('id') || (parts[2] && !parts[2].includes('=') ? parts[2] : undefined)
    return {
      view: 'dashboard',
      dashboardPage: page,
      param,
    }
  }

  return DEFAULT_ROUTE
}

export function formatRoute(route: RouteState): string {
  if (route.view === 'landing') return '#/'
  if (route.view === 'login') return '#/login'
  if (route.view === 'register') return '#/register'
  if (route.view === 'dashboard') {
    const pageSlug = route.dashboardPage ? REVERSE_PAGE_MAP[route.dashboardPage] : 'overview'
    const query = route.param ? `?id=${encodeURIComponent(route.param)}` : ''
    return `#/dashboard/${pageSlug}${query}`
  }
  return '#/'
}

export function navigateTo(route: RouteState, replace = false): void {
  const targetHash = formatRoute(route)
  if (window.location.hash === targetHash) return

  if (replace) {
    const url = new URL(window.location.href)
    url.hash = targetHash
    window.history.replaceState(null, '', url.toString())
    window.dispatchEvent(new HashChangeEvent('hashchange'))
  } else {
    window.location.hash = targetHash
  }
}

export function useAppRouter(): [RouteState, (route: RouteState, replace?: boolean) => void] {
  const [currentRoute, setCurrentRoute] = useState<RouteState>(() => parseHash(window.location.hash))

  useEffect(() => {
    const handleRouteChange = () => {
      setCurrentRoute(parseHash(window.location.hash))
    }

    window.addEventListener('hashchange', handleRouteChange)
    window.addEventListener('popstate', handleRouteChange)

    return () => {
      window.removeEventListener('hashchange', handleRouteChange)
      window.removeEventListener('popstate', handleRouteChange)
    }
  }, [])

  const navigate = (route: RouteState, replace = false) => {
    navigateTo(route, replace)
    setCurrentRoute(route)
  }

  return [currentRoute, navigate]
}
