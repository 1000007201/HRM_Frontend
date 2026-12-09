import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { ReactFlow, Controls, MiniMap, Background, BackgroundVariant, ReactFlowProvider, useReactFlow } from '@xyflow/react'
import type { Edge } from '@xyflow/react'
import Dagre from '@dagrejs/dagre'
import { ChevronDown, Maximize2, Search, X } from 'lucide-react'
import '@xyflow/react/dist/style.css'

import { ApiError } from '../../lib/apiClient'
import { useTheme } from '../../lib/theme'
import { useOrgChart } from '../../features/employees/hooks'
import type { OrgChartNode } from '../../features/employees/types'
import { LoadingState } from '../../components/ui/Spinner'
import {
  type FlatNode,
  computeInitialCollapsed,
  countDescendants,
  expandPathFor,
  flattenTree,
  getDeptColor,
  getHierarchy,
  getInitials,
  getVisibleNodeIds,
} from './orgChartHelpers'
import { OrgChartContext, orgNodeTypes, type OrgNode, type OrgNodeData } from './OrgChartNodeCard'
import { OrgChartSidePanel } from './OrgChartSidePanel'

const NODE_W = 220
const NODE_H = 100

function buildGraph(
  visibleIds: Set<string>,
  flatNodes: Map<string, FlatNode>,
  highlightedIds: Set<string> | null,
  selectedId: string | null,
  collapsedIds: Set<string>,
  deptFilter: string | null,
  isDark: boolean,
): { nodes: OrgNode[]; edges: Edge[] } {
  const g = new Dagre.graphlib.Graph().setDefaultEdgeLabel(() => ({}))
  g.setGraph({ rankdir: 'TB', nodesep: 40, ranksep: 80 })

  const edges: Edge[] = []

  for (const id of visibleIds) {
    g.setNode(id, { width: NODE_W, height: NODE_H })
    const node = flatNodes.get(id)!
    if (node.parentId && visibleIds.has(node.parentId)) {
      g.setEdge(node.parentId, id)

      const bothHighlighted = highlightedIds
        ? highlightedIds.has(node.parentId) && highlightedIds.has(id)
        : false
      const srcDimmed = deptFilter ? flatNodes.get(node.parentId)!.departmentName !== deptFilter : false
      const tgtDimmed = deptFilter ? node.departmentName !== deptFilter : false
      const dimEdge = (highlightedIds ? !bothHighlighted : false) || srcDimmed || tgtDimmed

      edges.push({
        id: `${node.parentId}-${id}`,
        source: node.parentId,
        target: id,
        type: 'smoothstep',
        style: {
          stroke: bothHighlighted ? (isDark ? '#C8925F' : '#8A5D3B') : (isDark ? '#3A312A' : '#D9CFC4'),
          strokeWidth: bothHighlighted ? 2.5 : 1.5,
          opacity: dimEdge ? 0.2 : 1,
        },
      })
    }
  }

  Dagre.layout(g)

  const nodes: OrgNode[] = []
  for (const id of visibleIds) {
    const node = flatNodes.get(id)!
    const pos = g.node(id)
    const isSel = id === selectedId
    const isHl = highlightedIds ? highlightedIds.has(id) : false
    const isDim =
      (highlightedIds ? !isHl : false) || (deptFilter ? node.departmentName !== deptFilter : false)

    const data: OrgNodeData = {
      fullName: node.fullName,
      initials: getInitials(node.fullName),
      designation: node.designation,
      role: node.role,
      hasPortalAccess: node.hasPortalAccess,
      departmentName: node.departmentName,
      deptColor: node.departmentName ? getDeptColor(node.departmentName) : null,
      reportCount: node.childIds.length,
      isCollapsed: collapsedIds.has(id),
      hiddenCount: collapsedIds.has(id) ? countDescendants(flatNodes, id) : 0,
      isSelected: isSel,
      isHighlighted: isHl && !isSel,
      isDimmed: isDim,
    }

    nodes.push({
      id,
      type: 'orgNode',
      position: { x: pos.x - NODE_W / 2, y: pos.y - NODE_H / 2 },
      data,
    })
  }

  return { nodes, edges }
}

// ── Inner component (needs ReactFlowProvider above it) ──────────────

function OrgChartInner({ tree }: { tree: OrgChartNode[] }) {
  const [searchParams, setSearchParams] = useSearchParams()
  const { fitView } = useReactFlow()
  const { resolvedTheme } = useTheme()
  const isDark = resolvedTheme === 'dark'

  const flatNodes = useMemo(() => flattenTree(tree), [tree])

  // Initial focus from URL — computed once, before state init
  const initFocus = useMemo(() => {
    const id = searchParams.get('focus')
    return id && flatNodes.has(id) ? id : null
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []) // intentionally empty: only read the URL on mount

  const [collapsedIds, setCollapsedIds] = useState<Set<string>>(() => {
    const base = computeInitialCollapsed(flatNodes)
    return initFocus ? expandPathFor(flatNodes, initFocus, base) : base
  })
  const [selectedId, setSelectedId] = useState<string | null>(initFocus)
  const [searchQuery, setSearchQuery] = useState('')
  const [searchOpen, setSearchOpen] = useState(false)
  const [deptFilter, setDeptFilter] = useState<string | null>(null)
  const searchRef = useRef<HTMLDivElement>(null)

  // Departments for filter
  const departments = useMemo(() => {
    const s = new Set<string>()
    for (const n of flatNodes.values()) if (n.departmentName) s.add(n.departmentName)
    return [...s].sort()
  }, [flatNodes])

  // Hierarchy for selected node
  const hierarchy = useMemo(
    () => (selectedId ? getHierarchy(flatNodes, selectedId) : null),
    [flatNodes, selectedId],
  )
  const highlightedIds = useMemo(() => {
    if (!selectedId || !hierarchy) return null
    return new Set([selectedId, ...hierarchy.ancestors, ...hierarchy.descendants])
  }, [selectedId, hierarchy])

  // Auto-expand when selecting
  useEffect(() => {
    if (!selectedId || !hierarchy) return
    setCollapsedIds((prev) => {
      const toExpand = new Set([...hierarchy.ancestors, selectedId, ...hierarchy.descendants])
      let any = false
      for (const id of toExpand) if (prev.has(id)) { any = true; break }
      if (!any) return prev
      const next = new Set(prev)
      for (const id of toExpand) next.delete(id)
      return next
    })
  }, [selectedId, hierarchy])

  // Visible + layout
  const visibleIds = useMemo(() => getVisibleNodeIds(flatNodes, collapsedIds), [flatNodes, collapsedIds])
  const { nodes, edges } = useMemo(
    () => buildGraph(visibleIds, flatNodes, highlightedIds, selectedId, collapsedIds, deptFilter, isDark),
    [visibleIds, flatNodes, highlightedIds, selectedId, collapsedIds, deptFilter, isDark],
  )

  // fitView after layout or selection change
  const prevNodeCount = useRef(nodes.length)
  useEffect(() => {
    const timer = setTimeout(() => {
      if (selectedId && highlightedIds) {
        fitView({ nodes: [...highlightedIds].map((id) => ({ id })), padding: 0.15, minZoom: 0.4, duration: 300 })
      } else if (nodes.length !== prevNodeCount.current) {
        fitView({ padding: 0.15, minZoom: 0.4, duration: 300 })
      }
      prevNodeCount.current = nodes.length
    }, 60)
    return () => clearTimeout(timer)
  }, [selectedId, highlightedIds, nodes.length, fitView])

  // URL sync
  useEffect(() => {
    const current = searchParams.get('focus')
    if (selectedId && current !== selectedId) {
      setSearchParams({ focus: selectedId }, { replace: true })
    } else if (!selectedId && current) {
      setSearchParams({}, { replace: true })
    }
  }, [selectedId, searchParams, setSearchParams])

  // Keyboard: Esc clears
  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      if (e.key === 'Escape') {
        setSelectedId(null)
        setSearchOpen(false)
        setSearchQuery('')
      }
    }
    document.addEventListener('keydown', onKey)
    return () => document.removeEventListener('keydown', onKey)
  }, [])

  // Close search dropdown on outside click
  useEffect(() => {
    function onClick(e: MouseEvent) {
      if (searchRef.current && !searchRef.current.contains(e.target as Node)) setSearchOpen(false)
    }
    document.addEventListener('mousedown', onClick)
    return () => document.removeEventListener('mousedown', onClick)
  }, [])

  const handleNodeClick = useCallback((_: React.MouseEvent, node: { id: string }) => setSelectedId(node.id), [])
  const handlePaneClick = useCallback(() => setSelectedId(null), [])
  const handleToggleCollapse = useCallback((nodeId: string) => {
    setCollapsedIds((prev) => {
      const next = new Set(prev)
      if (!next.delete(nodeId)) next.add(nodeId)
      return next
    })
  }, [])

  const selectFromSearch = useCallback((id: string) => {
    setSelectedId(id)
    setSearchOpen(false)
    setSearchQuery('')
  }, [])

  const expandAll = useCallback(() => setCollapsedIds(new Set()), [])
  const collapseAll = useCallback(() => {
    const all = new Set<string>()
    for (const [id, n] of flatNodes) if (n.childIds.length > 0) all.add(id)
    setCollapsedIds(all)
  }, [flatNodes])

  // Search results
  const searchResults = useMemo(() => {
    if (!searchQuery.trim()) return []
    const q = searchQuery.toLowerCase()
    const out: FlatNode[] = []
    for (const n of flatNodes.values()) {
      if (n.fullName.toLowerCase().includes(q)) {
        out.push(n)
        if (out.length >= 8) break
      }
    }
    return out
  }, [flatNodes, searchQuery])

  const selectedNode = selectedId ? flatNodes.get(selectedId) ?? null : null

  return (
    <div className="-m-4 flex flex-col sm:-m-6" style={{ height: 'calc(100vh - 7rem)' }}>
      {/* Focus bar */}
      {selectedNode && hierarchy && (
        <div className="flex items-center gap-2 border-b border-border bg-canvas px-4 py-2 text-sm">
          <span className="font-medium text-ink">Showing {selectedNode.fullName}&rsquo;s hierarchy</span>
          <span className="text-muted">
            &middot; {hierarchy.ancestors.size} level{hierarchy.ancestors.size !== 1 ? 's' : ''} up &middot;{' '}
            {hierarchy.descendants.size} report{hierarchy.descendants.size !== 1 ? 's' : ''}
          </span>
          <button
            type="button"
            onClick={() => setSelectedId(null)}
            className="ml-auto flex items-center gap-1 rounded-md px-2 py-0.5 text-xs font-medium text-muted hover:bg-row-hover hover:text-ink-2"
          >
            Clear <X className="h-3 w-3" />
          </button>
        </div>
      )}

      {/* Toolbar */}
      <div className="flex flex-wrap items-center gap-2 border-b border-border bg-panel px-4 py-2">
        {/* Search */}
        <div className="relative" ref={searchRef}>
          <div className="flex items-center gap-1.5 rounded-lg border border-border bg-panel px-2.5 py-1.5">
            <Search className="h-3.5 w-3.5 text-muted" />
            <input
              type="text"
              placeholder="Search people…"
              value={searchQuery}
              onChange={(e) => { setSearchQuery(e.target.value); setSearchOpen(true) }}
              onFocus={() => setSearchOpen(true)}
              className="w-full bg-transparent text-sm text-ink placeholder:text-muted focus:outline-none sm:w-40"
            />
          </div>
          {searchOpen && searchResults.length > 0 && (
            <div className="absolute left-0 top-full z-30 mt-1 w-64 rounded-xl border border-border bg-panel py-1 shadow-lg">
              {searchResults.map((r) => (
                <button
                  key={r.id}
                  type="button"
                  onClick={() => selectFromSearch(r.id)}
                  className="flex w-full items-center gap-2 px-3 py-2 text-left text-sm hover:bg-row-hover"
                >
                  <div className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-accent/60 text-[10px] font-semibold text-ink">
                    {getInitials(r.fullName)}
                  </div>
                  <div className="min-w-0">
                    <p className="truncate font-medium text-ink">{r.fullName}</p>
                    {r.designation && <p className="truncate text-xs text-muted">{r.designation}</p>}
                  </div>
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Department filter */}
        {departments.length > 0 && (
          <div className="relative">
            <select
              value={deptFilter ?? ''}
              onChange={(e) => setDeptFilter(e.target.value || null)}
              className="appearance-none rounded-lg border border-border bg-panel py-1.5 pl-2.5 pr-7 text-sm text-ink focus:outline-none focus:ring-1 focus:ring-accent"
            >
              <option value="">All departments</option>
              {departments.map((d) => (
                <option key={d} value={d}>{d}</option>
              ))}
            </select>
            <ChevronDown className="pointer-events-none absolute right-2 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-muted" />
          </div>
        )}

        <button type="button" onClick={expandAll} className="rounded-lg border border-border bg-panel px-2.5 py-1.5 text-xs font-medium text-ink-2 hover:bg-row-hover">
          Expand all
        </button>
        <button type="button" onClick={collapseAll} className="rounded-lg border border-border bg-panel px-2.5 py-1.5 text-xs font-medium text-ink-2 hover:bg-row-hover">
          Collapse all
        </button>
        <button
          type="button"
          onClick={() => fitView({ padding: 0.15, minZoom: 0.4, duration: 300 })}
          className="rounded-lg border border-border bg-panel p-1.5 text-ink-2 hover:bg-row-hover"
          title="Fit to screen"
        >
          <Maximize2 className="h-3.5 w-3.5" />
        </button>
      </div>

      {/* Canvas */}
      <div className="min-h-0 flex-1 overflow-hidden rounded-xl border border-border">
        <OrgChartContext.Provider value={{ onToggleCollapse: handleToggleCollapse }}>
          <ReactFlow
            nodes={nodes}
            edges={edges}
            nodeTypes={orgNodeTypes}
            onNodeClick={handleNodeClick}
            onPaneClick={handlePaneClick}
            nodesDraggable={false}
            nodesConnectable={false}
            elementsSelectable={false}
            fitView
            fitViewOptions={{ padding: 0.15, minZoom: 0.4 }}
            minZoom={0.3}
            maxZoom={2}
          >
            <Background variant={BackgroundVariant.Dots} gap={20} color={isDark ? '#2A231E' : '#E4DCD3'} size={1} />
            <Controls showInteractive={false} />
            <MiniMap className="hidden sm:block"
              nodeColor={(node) => {
                const d = node.data as Record<string, unknown>
                return d.isSelected || d.isHighlighted
                  ? (isDark ? '#C8925F' : '#8A5D3B')
                  : (isDark ? '#E8B184' : '#E0A878')
              }}
              maskColor={isDark ? 'rgba(23,18,15,0.7)' : 'rgba(251,250,248,0.7)'}
            />
          </ReactFlow>
        </OrgChartContext.Provider>
      </div>

      {/* Side panel */}
      {selectedNode && (
        <OrgChartSidePanel
          node={selectedNode}
          flatNodes={flatNodes}
          onSelectNode={setSelectedId}
          onClose={() => setSelectedId(null)}
        />
      )}
    </div>
  )
}

// ── Page wrapper ────────────────────────────────────────────────────

export function OrgChartPage() {
  const { data, isPending, isError, error } = useOrgChart()

  if (isPending) return <LoadingState />

  if (isError) {
    if (error instanceof ApiError && error.status === 403)
      return <p className="text-sm text-muted">You don&rsquo;t have access to the org chart.</p>
    return <p className="text-sm text-error">Could not load the org chart. Please try again.</p>
  }

  if (data.tree.length === 0) {
    return (
      <div>
        <h1 className="mb-6 text-lg font-semibold text-ink">Org chart</h1>
        <p className="text-sm text-muted">No employees yet.</p>
      </div>
    )
  }

  return (
    <ReactFlowProvider>
      <OrgChartInner tree={data.tree} />
    </ReactFlowProvider>
  )
}
