import { ref, shallowRef } from 'vue'
import type { Edge, Node } from '@vue-flow/core'
import type {
  CreateWorkflowRequest,
  GetWorkflowsWithPageResponse,
  UpdateDraftGraphRequest,
  UpdateWorkflowRequest,
} from '@/models/workflow'
import {
  cancelPublishWorkflow,
  createWorkflow,
  debugWorkflow,
  deleteWorkflow,
  getDraftGraph,
  getWorkflow,
  getWorkflowsWithPage,
  publishWorkflow,
  updateDraftGraph,
  updateWorkflow,
} from '@/services/workflow'
import { useRouter } from 'vue-router'
import { Message, Modal } from '@arco-design/web-vue'

export const useGetWorkflowsWithPage = () => {
  const loading = ref(false)
  const workflows = ref<GetWorkflowsWithPageResponse['data']['list']>([])
  const defaultPaginator = {
    current_page: 1,
    page_size: 20,
    total_page: 0,
    total_record: 0,
  }
  const paginator = ref({ ...defaultPaginator })

  // Define the data loading function
  const loadWorkflows = async (
    search_word: string = '',
    status: string = '',
    init: boolean = false,
  ) => {
    // Determine whether initialization is performed and check the paginator
    if (init) {
      paginator.value = defaultPaginator
    } else if (paginator.value.current_page > paginator.value.total_page) {
      return
    }

    try {
      // Call the interface to get response data
      loading.value = true
      const resp = await getWorkflowsWithPage({
        current_page: paginator.value.current_page,
        page_size: paginator.value.page_size,
        search_word,
        status,
      })
      const data = resp.data

      // Update the paginator
      paginator.value = data.paginator

      // Determine whether more data exists
      if (paginator.value.current_page <= paginator.value.total_page) {
        paginator.value.current_page += 1
      }

      //Determine whether to append or overwrite data
      if (init) {
        workflows.value = data.list
      } else {
        workflows.value.push(...data.list)
      }
    } finally {
      loading.value = false
    }
  }

  return { loading, workflows, paginator, loadWorkflows }
}

export const useCreateWorkflow = () => {
  // Define the data required for hooks
  const loading = ref(false)
  const router = useRouter()

  // Define creating workflow processors
  const handleCreateWorkflow = async (req: CreateWorkflowRequest) => {
    try {
      //Call the API to create a workflow
      loading.value = true
      const resp = await createWorkflow(req)

      // Prompt for successful creation and page redirection
      Message.success('Workflow is created successfully')
      await router.push({
        name: 'space-workflows-detail',
        params: {
          workflow_id: resp.data.id,
        },
      })
    } finally {
      loading.value = false
    }
  }

  return { loading, handleCreateWorkflow }
}

export const useUpdateWorkflow = () => {
  // Define the data required by hooks
  const loading = ref(false)

  // Define the workflow processor for definition updates
  const handleUpdateWorkflow = async (workflow_id: string, req: UpdateWorkflowRequest) => {
    try {
      // Call the API to update the workflow
      loading.value = true
      const resp = await updateWorkflow(workflow_id, req)
      Message.success(resp.message)
    } finally {
      loading.value = false
    }
  }

  return { loading, handleUpdateWorkflow }
}

export const useGetWorkflow = () => {
  // Define the data required for hooks
  const loading = ref(false)
  const workflow = ref<Record<string, any>>({})

  // Definition or interval data function
  const loadWorkflow = async (workflow_id: string) => {
    try {
      // Call the API interface to obtain basic workflow information
      loading.value = true
      const resp = await getWorkflow(workflow_id)
      workflow.value = resp.data
    } finally {
      loading.value = false
    }
  }

  return { loading, workflow, loadWorkflow }
}

export const useDeleteWorkflow = () => {
  const handleDeleteWorkflow = (workflow_id: string, callback?: () => void) => {
    Modal.warning({
      title: 'Do you want to delete this workflow??',
      content:
        'Deleting the workflow will disable associated WebApps, Open APIs and social channels. Use unpublish to suspend it temporarily',
      hideCancel: false,
      onOk: async () => {
        try {
          // Send a request to the API interface after clicking OK
          const resp = await deleteWorkflow(workflow_id)
          Message.success(resp.message)
        } finally {
          // Call the callback function to specify the callback function
          callback && callback()
        }
      },
    })
  }

  return { handleDeleteWorkflow }
}

export const useGetDraftGraph = () => {
  //Define the data required for hooks
  const loading = ref(false)
  const nodes = shallowRef<Node[]>([])
  const edges = shallowRef<Edge[]>([])
  // Define the data loading function
  const loadDraftGraph = async (workflow_id: string) => {
    try {
      // Call the API to obtain data
      loading.value = true
      const resp = await getDraftGraph(workflow_id)
      const data = resp.data

      // Process node data and assign values
      nodes.value = data.nodes.map((node) => {
        const { id, node_type: type, position, ...data } = node
        return { id, type, position, data }
      }) as Node[]

      // Process edge data
      edges.value = data.edges.map((edge) => {
        return { ...edge, animated: true, style: { strokeWidth: 2, stroke: '#9ca3af' } }
      }) as Edge[]
    } finally {
      loading.value = false
    }
  }

  return { loading, nodes, edges, loadDraftGraph }
}

export const useUpdateDraftGraph = () => {
  // Define the data required for hooks
  const loading = ref(false)

  //Define the draft configuration processor for definition updates
  const handleUpdateDraftGraph = async (
    workflow_id: string,
    req: UpdateDraftGraphRequest,
    is_notify: boolean = true,
  ) => {
    try {
      // Call the API interface to update the draft image configuration
      loading.value = true
      const resp = await updateDraftGraph(workflow_id, req)
      is_notify && Message.success(resp.message)
    } finally {
      loading.value = false
    }
  }

  // Define the function for converting graph configuration data to request data
  const convertGraphToReq = (
    nodes: Record<string, any>[],
    edges: Record<string, any>[],
  ): UpdateDraftGraphRequest => {
    return {
      nodes: nodes.map((node) => {
        return {
          id: node.id,
          node_type: node.type,
          position: node.position,
          ...node.data,
        }
      }),
      edges: edges.map((edge) => {
        return {
          id: edge.id,
          source: edge.source,
          source_type: edge.source_type,
          target: edge.target,
          target_type: edge.target_type,
        }
      }),
    }
  }

  return { loading, convertGraphToReq, handleUpdateDraftGraph }
}

export const usePublishWorkflow = () => {
  // Define the data required for hooks
  const loading = ref(false)

  // Define the release workflow processor
  const handlePublishWorkflow = async (workflow_id: string) => {
    try {
      //Call the API to publish the workflow
      loading.value = true
      const resp = await publishWorkflow(workflow_id)
      Message.success(resp.message)
    } finally {
      loading.value = false
    }
  }

  return { loading, handlePublishWorkflow }
}

export const useCancelPublishWorkflow = () => {
  // Define the data required for hooks
  const loading = ref(false)

  // Define the unpublish processor
  const handleCancelPublish = async (workflow_id: string) => {
    try {
      //Call the API to cancel the release of the workflow
      loading.value = true
      const resp = await cancelPublishWorkflow(workflow_id)
      Message.success(resp.message)
    } finally {
      loading.value = false
    }
  }
  return { loading, handleCancelPublish }
}

export const useDebugWorkflow = () => {
  // Define the data required for hooks
  const loading = ref(false)
  const error = ref('')

  // Define debug session handler
  const handleDebugWorkflow = async (
    workflow_id: string,
    inputs: Record<string, any>,
    onData: (event_response: Record<string, any>) => void,
  ) => {
    try {
      loading.value = true
      const resp = await debugWorkflow(workflow_id, inputs, onData)

      // Determine whether the response content exists.
      // If it exists, the interface uses non-streaming output, which means the interface has an error.
      if (resp !== undefined) {
        error.value = resp['message']
      }
    } finally {
      loading.value = false
    }
  }
  return { loading, error, handleDebugWorkflow }
}
