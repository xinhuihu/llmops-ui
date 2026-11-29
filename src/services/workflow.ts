import type {
  CreateWorkflowRequest,
  GetDraftGraphResponse,
  GetWorkflowResponse,
  GetWorkflowsWithPageRequest,
  GetWorkflowsWithPageResponse,
  UpdateDraftGraphRequest,
  UpdateWorkflowRequest,
} from '@/models/workflow'
import { get, post, ssePost } from '@/utils/request'
import type { BaseResponse } from '@/models/base'

//Call backend API to get paginated workflow list
export const getWorkflowsWithPage = (req: GetWorkflowsWithPageRequest) => {
  return get<GetWorkflowsWithPageResponse>(`/workflows`, { params: req })
}
//Call backend API to create a workflow
export const createWorkflow = (req: CreateWorkflowRequest) => {
  return post<BaseResponse<{ id: string }>>(`/workflows`, { body: req })
}
//Call backend API to update a workflow
export const updateWorkflow = (workflow_id: string, req: UpdateWorkflowRequest) => {
  return post<BaseResponse<any>>(`/workflows/${workflow_id}`, { body: req })
}
//Call backend API to get the specified workflow with workflow id
export const getWorkflow = (workflow_id: string) => {
  return get<GetWorkflowResponse>(`/workflows/${workflow_id}`)
}
//Call backend API to delete the specified workflow with workflow id
export const deleteWorkflow = (workflow_id: string) => {
  return post<BaseResponse<any>>(`/workflows/${workflow_id}/delete`)
}

//Call backend API to obtain the graph draft configuration of the specified workflow
export const getDraftGraph = (workflow_id: string) => {
  return get<GetDraftGraphResponse>(`/workflows/${workflow_id}/draft-graph`)
}
//Call backend API to update the graph draft configuration of the specified workflow
export const updateDraftGraph = (workflow_id: string, req: UpdateDraftGraphRequest) => {
  return post<BaseResponse<any>>(`/workflows/${workflow_id}/draft-graph`, { body: req })
}
//Call backend API to publish the workflow
export const publishWorkflow = (workflow_id: string) => {
  return post<BaseResponse<any>>(`/workflows/${workflow_id}/publish`)
}
//Call backend API to cancel the already published workflow
export const cancelPublishWorkflow = (workflow_id: string) => {
  return post<BaseResponse<any>>(`/workflows/${workflow_id}/cancel-publish`)
}
//Call backend API to debug the workflow
export const debugWorkflow = (
  workflow_id: string,
  inputs: Record<string, any>,
  onData: (event_response: Record<string, any>) => void,
) => {
  return ssePost(`/workflows/${workflow_id}/debug`, { body: inputs }, onData)
}