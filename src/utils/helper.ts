import type { GraphEdge } from '@vue-flow/core'
// Modify the escaped characters back to their original representation
export const unescapeString = (str: string): string => {
  return str
    .replace(/\\n/g, '\n')
    .replace(/\\t/g, '\t')
    .replace(/\\r/g, '\r')
    .replace(/\\'/g, "'")
    .replace(/\\"/g, '"')
    .replace(/\\\\/g, '\\')
}

// Generate a random string of the specified length
export const generateRandomString = (length: number): string => {
  const characters = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789' // 可选字符集
  let result = ''

  for (let i = 0; i < length; i++) {
    const randomIndex = Math.floor(Math.random() * characters.length)
    result += characters[randomIndex]
  }

  return result
}

// Minimal structural types used to traverse a workflow graph without depending on @vue-flow/core.
interface ReferencedNode {
  id: string
  type?: string
  data?: { title?: string; inputs?: any[]; outputs?: any[] }
}
interface ReferencedEdge {
  source: string
  target: string
}

export interface ReferencedVariableOption {
  label: string
  value: string
}
export interface ReferencedVariableGroup {
  isGroup: true
  label: string
  options: ReferencedVariableOption[]
}

// Collect the variables a workflow node can reference: every variable exposed by the nodes
// located upstream of the given node (following edges backwards from target to source).
// A start node exposes its `inputs` as the workflow entry variables; all other nodes expose
// their `outputs`. Options are grouped by node and return a `{label, options}` shape that
// Arco's a-select accepts directly. Each option's value is `${nodeId}/${variableName}`.
export const getReferencedVariables = (
  nodes: ReferencedNode[],
  edges: ReferencedEdge[],
  nodeId: string,
): ReferencedVariableGroup[] => {
  // 1. Walk the graph backwards to find every upstream node reachable from nodeId.
  const referencedNodeIds = new Set<string>()
  const queue: string[] = [nodeId]
  while (queue.length > 0) {
    const currentId = queue.shift() as string
    for (const edge of edges) {
      if (edge.target === currentId && !referencedNodeIds.has(edge.source)) {
        referencedNodeIds.add(edge.source)
        queue.push(edge.source)
      }
    }
  }

  // 2. Build one select group per upstream node.
  const groups: ReferencedVariableGroup[] = []
  for (const node of nodes) {
    if (!referencedNodeIds.has(node.id)) continue
    const variables = node.type === 'start' ? node.data?.inputs : node.data?.outputs
    const options = (variables ?? [])
      .filter((variable) => variable?.name)
      .map((variable) => ({ label: variable.name, value: `${node.id}/${variable.name}` }))
    groups.push({ isGroup: true, label: node.data?.title ?? node.id, options })
  }
  return groups
}

// Construct an adjacency list where the key is the node ID and the values are all the direct child nodes.
export const buildAdjList = (edges: GraphEdge[]): Map<string, string[]> => {
  // Construct an adjacency list with map type
  const adjList = new Map<string, string[]>()

  // 2.loop through all the edges information
  edges.forEach((edge) => {
    // If the source node exists, append the target node to its child node list.
    if (!adjList.has(edge.source)) {
      adjList.set(edge.source, [])
    }
    adjList.get(edge.source)?.push(edge.target)
  })

  return adjList
}

// Construct a reverse adjacency list, where the key is the node ID and the values are all the direct child nodes
export const buildReverseAdjList = (edges: GraphEdge[]): Map<string, string[]> => {
  // 1.构建逆邻接表，类型为映射
  const reverseAdjList = new Map<string, string[]>()

  // 2.循环遍历所有边信息
  edges.forEach((edge) => {
    // 3.如果节点的目标节点已存在，则将其源节点添加到该目标节点的父节点列表中
    if (!reverseAdjList.has(edge.target)) {
      reverseAdjList.set(edge.target, [])
    }
    reverseAdjList.get(edge.target)?.push(edge.source)
  })

  return reverseAdjList
}

// 根据传递的逆邻接表+目标节点id，获取该节点的所有前置节点
export const getPredecessorsByNodeId = (
  reverseAdjList: Map<string, string[]>,
  targetNodeId: string,
): string[] => {
  // 1.用来标记已访问的所有节点
  const visited = new Set<string>()

  // 2.存储所有前置节点
  const predecessors: string[] = []

  // 3.定义dfs搜索函数
  const dfs = (nodeId: string): void => {
    // 3.1 如果该节点没有被访问过则执行以下逻辑
    if (!visited.has(nodeId)) {
      visited.add(nodeId)

      // 3.2 节点id不等于目标节点id则添加记录
      if (nodeId !== targetNodeId) predecessors.push(nodeId)

      // 3.3 遍历当前节点的所有邻居节点
      const neighbors = reverseAdjList.get(nodeId) || []
      neighbors.forEach((neighbor) => {
        dfs(neighbor)
      })
    }
  }

  // 4.启动深度优先搜索，查找目标节点所在的前置节点
  dfs(targetNodeId)

  return predecessors
}