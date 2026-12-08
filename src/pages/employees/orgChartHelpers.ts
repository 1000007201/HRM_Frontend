import type { OrgChartNode } from '../../features/employees/types'
import type { EmployeeRole } from '../../features/employees/types'

export interface FlatNode {
  id: string
  parentId: string | null
  fullName: string
  role: EmployeeRole
  designation: string | null
  hasPortalAccess: boolean
  departmentName: string | null
  childIds: string[]
  depth: number
}

export function flattenTree(roots: OrgChartNode[]): Map<string, FlatNode> {
  const map = new Map<string, FlatNode>()
  function walk(node: OrgChartNode, parentId: string | null, depth: number) {
    map.set(node.id, {
      id: node.id,
      parentId,
      fullName: node.fullName,
      role: node.role,
      designation: node.designation,
      hasPortalAccess: node.hasPortalAccess,
      departmentName: node.departmentName ?? null,
      childIds: node.reports.map((r) => r.id),
      depth,
    })
    for (const report of node.reports) walk(report, node.id, depth + 1)
  }
  for (const root of roots) walk(root, null, 0)
  return map
}

export function getVisibleNodeIds(flatNodes: Map<string, FlatNode>, collapsedIds: Set<string>): Set<string> {
  const visible = new Set<string>()
  function walk(id: string) {
    visible.add(id)
    if (collapsedIds.has(id)) return
    const node = flatNodes.get(id)
    if (!node) return
    for (const childId of node.childIds) walk(childId)
  }
  for (const [id, node] of flatNodes) {
    if (node.parentId === null) walk(id)
  }
  return visible
}

export function getHierarchy(
  flatNodes: Map<string, FlatNode>,
  selectedId: string,
): { ancestors: Set<string>; descendants: Set<string> } {
  const ancestors = new Set<string>()
  const descendants = new Set<string>()

  let cur = flatNodes.get(selectedId)
  while (cur?.parentId) {
    ancestors.add(cur.parentId)
    cur = flatNodes.get(cur.parentId)
  }

  function walkDown(id: string) {
    const node = flatNodes.get(id)
    if (!node) return
    for (const childId of node.childIds) {
      descendants.add(childId)
      walkDown(childId)
    }
  }
  walkDown(selectedId)

  return { ancestors, descendants }
}

export function countDescendants(flatNodes: Map<string, FlatNode>, nodeId: string): number {
  let count = 0
  function walk(id: string) {
    const node = flatNodes.get(id)
    if (!node) return
    for (const childId of node.childIds) {
      count++
      walk(childId)
    }
  }
  walk(nodeId)
  return count
}

export function computeInitialCollapsed(flatNodes: Map<string, FlatNode>): Set<string> {
  if (flatNodes.size <= 40) return new Set()
  const collapsed = new Set<string>()
  for (const [id, node] of flatNodes) {
    if (node.depth >= 2 && node.childIds.length > 0) collapsed.add(id)
  }
  return collapsed
}

export function expandPathFor(
  flatNodes: Map<string, FlatNode>,
  selectedId: string,
  collapsedIds: Set<string>,
): Set<string> {
  const { ancestors, descendants } = getHierarchy(flatNodes, selectedId)
  const toExpand = new Set([...ancestors, selectedId, ...descendants])
  const next = new Set(collapsedIds)
  for (const id of toExpand) next.delete(id)
  return next
}

const DEPT_COLORS = [
  { bg: '#F6E7DD', text: '#8A5D3B' },
  { bg: '#E8F2EA', text: '#3F8F5B' },
  { bg: '#F7ECD6', text: '#9A7B2F' },
  { bg: '#EFE7DF', text: '#8A6F57' },
  { bg: '#F6E1DA', text: '#B4472E' },
  { bg: '#E8E0F0', text: '#6B5B8D' },
  { bg: '#DFF0EE', text: '#3D7A73' },
  { bg: '#F0E8DF', text: '#7A6548' },
] as const

export function getDeptColor(name: string): { bg: string; text: string } {
  let hash = 0
  for (let i = 0; i < name.length; i++) hash = ((hash << 5) - hash + name.charCodeAt(i)) | 0
  return DEPT_COLORS[Math.abs(hash) % DEPT_COLORS.length]
}

export function getInitials(name: string): string {
  return name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? '')
    .join('')
}
