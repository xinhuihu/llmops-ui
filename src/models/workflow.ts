import type { BasePaginatorRequest, BasePaginatorResponse, BaseResponse } from '@/models/base'

// Request struct for getting workflow paginated list
export type GetWorkflowsWithPageRequest = BasePaginatorRequest & {
  search_word?: string
  status?: string
}
//Response struct for getting workflow paginated list
export type GetWorkflowsWithPageResponse = BasePaginatorResponse<{
  id: string
  name: string
  tool_call_name: string
  icon: string
  description: string
  status: string
  is_debug_passed: boolean
  node_count: number
  published_at: number
  updated_at: number
  created_at: number
}>
// Request struct for creating a new workflow
export type CreateWorkflowRequest = {
  name: string
  tool_call_name: string
  icon: string
  description: string
}
// Update struct for updating the specified workflow
export type UpdateWorkflowRequest = {
  name: string
  tool_call_name: string
  icon: string
  description: string
}
//Response struct for getting the specified workflow
export type GetWorkflowResponse = BaseResponse<{
  id: string
  name: string
  tool_call_name: string
  icon: string
  description: string
  status: string
  is_debug_passed: boolean
  node_count: number
  published_at: number
  updated_at: number
  created_at: number
}>
//Response struct for getting the draft configuration of the specified workflow
export type GetDraftGraphResponse = BaseResponse<{
  nodes: Record<string, any>[]
  edges: Record<string, any>[]
}>
//Request struct for updating the draft configuration of the specified workflow
export type UpdateDraftGraphRequest = {
  nodes: Record<string, any>[]
  edges: Record<string, any>[]
}
