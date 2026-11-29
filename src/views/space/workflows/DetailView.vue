<script setup lang="ts">
import moment from 'moment'
import { useRoute } from 'vue-router'
import { markRaw, onMounted, ref } from 'vue'
import '@vue-flow/core/dist/style.css'
import '@vue-flow/core/dist/theme-default.css'
import '@vue-flow/minimap/dist/style.css'
import { Background } from '@vue-flow/background'
import { MiniMap } from '@vue-flow/minimap'
import dagre from 'dagre'
import { cloneDeep } from 'lodash'
import {
  useCancelPublishWorkflow,
  useGetDraftGraph,
  useGetWorkflow,
  usePublishWorkflow,
  useUpdateDraftGraph,
} from '@/hooks/use-workflow'
import { generateRandomString } from '@/utils/helper'
import { ConnectionMode, Panel, useVueFlow, VueFlow, type Edge } from '@vue-flow/core'
import CodeNode from './components/nodes/CodeNode.vue'
import DatasetRetrievalNode from './components/nodes/DatasetRetrievalNode.vue'
import EndNode from './components/nodes/EndNode.vue'
import HttpRequestNode from './components/nodes/HttpRequestNode.vue'
import LLMNode from './components/nodes/LLMNode.vue'
import StartNode from './components/nodes/StartNode.vue'
import TemplateTransformNode from './components/nodes/TemplateTransformNode.vue'
import ToolNode from './components/nodes/ToolNode.vue'
import DebugModal from './components/DebugModal.vue'
import StartNodeInfo from './components/infos/StartNodeInfo.vue'
import LlmNodeInfo from './components/infos/LLMNodeInfo.vue'
import { Message } from '@arco-design/web-vue'
import TemplateTransformNodeInfo from './components/infos/TemplateTransformNodeInfo.vue'
import CodeNodeInfo from './components/infos/CodeNodeInfo.vue'
import ToolNodeInfo from './components/infos/ToolNodeInfo.vue'
import DatasetRetrievalNodeInfo from './components/infos/DatasetRetrievalNodeInfo.vue'
import HttpRequestNodeInfo from './components/infos/HttpRequestNodeInfo.vue'
import EndNodeInfo from './components/infos/EndNodeInfo.vue'

// Basic page data
const route = useRoute()
const instance = ref<any>(null)
const zoomLevel = ref<number>(1)
const zoomOptions = [
  { label: '200%', value: 2 },
  { label: '100%', value: 1 },
  { label: '75%', value: 0.75 },
  { label: '50%', value: 0.5 },
  { label: '25%', value: 0.25 },
]

const NOTE_TYPES = {
  start: markRaw(StartNode),
  llm: markRaw(LLMNode),
  tool: markRaw(ToolNode),
  dataset_retrieval: markRaw(DatasetRetrievalNode),
  template_transform: markRaw(TemplateTransformNode),
  http_request: markRaw(HttpRequestNode),
  code: markRaw(CodeNode),
  end: markRaw(EndNode),
}

const NODE_DATA_MAP: Record<string, any> = {
  start: {
    title: 'Start_node',
    description:
      'The start node of the workflow, which supports defining information such as the starting input of the workflow',
    inputs: [],
  },
  llm: {
    title: 'LLM_node',
    description:
      'Invoke the large language model to generate responses based on input parameters and prompts.',
    prompt: '',
    model_config: {
      provider: 'openai',
      model: 'gpt-5.5',
      parameters: {
        max_tokens: 8192,
        temperature: 0.5,
        top_p: 0.85,
      },
    },
    inputs: [],
    outputs: [{ name: 'output', type: 'string', value: { type: 'generated', content: '' } }],
  },
  tool: {
    title: 'Tool_node',
    description:
      'Add built-in tools or custom API tools (compliant with the OpenAPI 3.0 specification) to support capability extension and reuse.',
    tool_type: '',
    provider_id: '',
    tool_id: '',
    params: {},
    inputs: [],
    outputs: [{ name: 'text', type: 'string', value: { type: 'generated', content: '' } }],
    meta: {
      type: 'api_tool',
      provider: { id: '', name: '', label: '', icon: '', description: '' },
      tool: { id: '', name: '', label: '', description: '', params: {} },
    },
  },
  dataset_retrieval: {
    title: 'Knowledge_base_retrieval',
    description:
      'Retrieve relevant chunks from the selected knowledge base based on the input parameters and return a list of slices',
    dataset_ids: [],
    retrieval_config: {
      retrieval_strategy: 'semantic',
      k: 4,
      score: 0,
    },
    inputs: [
      {
        name: 'query',
        type: 'string',
        value: { type: 'ref', content: { ref_node_id: '', ref_var_name: '' } },
      },
    ],
    outputs: [
      { name: 'combine_documents', type: 'string', value: { type: 'generated', content: '' } },
    ],
    meta: { datasets: [] },
  },
  template_transform: {
    title: 'Template_transform_node',
    description: 'Process the formatting of multiple string variables',
    template: '',
    inputs: [],
    outputs: [{ name: 'output', type: 'string', value: { type: 'generated', content: '' } }],
  },
  http_request: {
    title: 'Http_request_node',
    description: 'Configure the external API service and send requests.',
    url: '',
    method: 'get',
    inputs: [],
    outputs: [
      { name: 'status_code', type: 'int', value: { type: 'generated', content: 0 } },
      { name: 'text', type: 'string', value: { type: 'generated', content: '' } },
    ],
  },
  code: {
    title: 'Python_code_execution_node',
    description: 'Write code to process input and output variables to generate return values',
    code: 'def main(params):\n    return params\n',
    inputs: [],
    outputs: [],
  },
  end: {
    title: 'End_node',
    description:
      'The end node of the workflow supports defining information such as the final output variables of the workflow.',
    outputs: [],
  },
}
const isDebug = ref(false)
const selectedNode = ref<any>(null)
const isInitializing = ref(true)
const nodeInfoVisible = ref(false)
const {
  onPaneReady, // Panel loaded event
  onViewportChange, // Viewport change callback function
  onConnect, // Edge connection callback function
  onPaneClick, // Workflow panel click event
  onNodeClick, // Node click event
  onEdgeClick, // Edge click event
  onNodeDragStop, // Node drag stop callback function
  findNode, // Find node by id
  addEdges, // Utility function to add edges
  addNodes, // Utility function to add nodes
  nodes: allNodes, // All nodes
} = useVueFlow()

const { loading: getWorkflowLoading, workflow, loadWorkflow } = useGetWorkflow()
const { nodes: draftNodes, edges: draftEdges, loadDraftGraph } = useGetDraftGraph()
const { loading: publishWorkflowLoading, handlePublishWorkflow } = usePublishWorkflow()
const { handleCancelPublish } = useCancelPublishWorkflow()
const {
  loading: updateDraftGraphLoading,
  handleUpdateDraftGraph,
  convertGraphToReq,
} = useUpdateDraftGraph()

// Define the adaptive layout processor
const autoLayout = () => {
  //Create dagre Graph instance
  const dagreGraph = new dagre.graphlib.Graph()

  //Set the layout parameters
  dagreGraph.setDefaultEdgeLabel(() => ({}))
  dagreGraph.setGraph({
    rankdir: 'LR', // Vertical layout
    align: 'UL', // Align top-left
    nodesep: 80, // Distance of nodes
    ranksep: 60, // Distance of layers
    edgesep: 10, // Distance of edges
  })

  //  Deep copy the corresponding data of nodes and edges
  const cloneNodes = cloneDeep(draftNodes.value)
  const cloneEdges = cloneDeep(draftEdges.value)

  // Add the nodes to the graph
  cloneNodes.forEach((node: any) => {
    dagreGraph.setNode(node.id, { width: node.dimensions.width, height: node.dimensions.height })
  })

  // Add the edges to the graph
  cloneEdges.forEach((edge: any) => {
    dagreGraph.setEdge(edge.source, edge.target)
  })

  // Run the layout of algorithm
  dagre.layout(dagreGraph)

  // Update the workflow graph layout based on the result of layout
  draftNodes.value = cloneNodes.map((node: any) => {
    const { x, y } = dagreGraph.node(node.id)
    return {
      ...node,
      position: { x, y },
    }
  })
}

// Function for add node to workflow
const addNode = (node_type: string) => {
  // Check whether the type of node is start or end. There is only one start or end node in one workflow
  if (node_type === 'start') {
    if (allNodes.value.some((node) => node.type === 'start')) {
      Message.error('Only one star node exists in one workflow ')
      return
    }
  } else if (node_type === 'end') {
    if (allNodes.value.some((node) => node.type === 'end')) {
      Message.error('Only one end node exists in one workflow')
      return
    }
  }

  //calculate the average position of all the nodes
  const node_count = allNodes.value.length
  const total = allNodes.value.reduce(
    (acc, item) => {
      acc.xSum += item.position.x
      acc.ySum += item.position.y
      return acc
    },
    { xSum: 0, ySum: 0 },
  )
  const xAverage = node_count > 0 ? total.xSum / node_count : 0
  const yAverage = node_count > 0 ? total.ySum / node_count : 0

  //Extract the default data of nodes
  const node_data = NODE_DATA_MAP[node_type]

  //Add the node data
  addNodes([
    {
      id: crypto.randomUUID(),
      type: node_type,
      position: { x: xAverage, y: yAverage },
      data: {
        ...node_data,
        title: `${node_data.title}_${generateRandomString(5)}`,
      },
    },
  ])
}

// Define function to monitor event of workflow change,including nodes and edges
const onChange = () => {
  // Check whether initialization is completed; if yes, terminate the program directly.
  if (isInitializing.value) return

  //  update the graph draft configuration
  handleUpdateDraftGraph(
    String(route.params?.workflow_id ?? ''),
    convertGraphToReq(draftNodes.value, draftEdges.value),
  )
}

// Callback function after the workflow panel finishes loading
onPaneReady((vueFlowInstance) => {
  vueFlowInstance.fitView()
  instance.value = vueFlowInstance
})

// Define the callback function of the edge connection event
onConnect((connection) => {
  // Obtain the id of the source node and target node
  const { source, target } = connection

  //  check whether the source node and target node are the same
  if (source === target) {
    Message.error('Cannot connect the node to itself')
    return
  }

  // check whether the source node and target node are already connected
  const isAlreadyConnected = draftEdges.value.some((edge: any) => {
    return (
      (edge.source === source && edge.target === target) ||
      (edge.source === target && edge.target === source)
    )
  })

  //  if the source node and target node are already connected, prompt the user and prevent the connection
  if (isAlreadyConnected) {
    Message.error('These nodes are already connected, no need to add again')
    return
  }

  // Get the source and target node types
  const source_node = findNode(source)
  const target_node = findNode(target)

  // add the data to edges
  addEdges([
    {
      ...connection,
      id: crypto.randomUUID(),
      source_type: source_node?.type,
      target_type: target_node?.type,
      animated: true,
      style: { strokeWidth: 2, stroke: '#9ca3af' },
    } as Edge,
  ])
})

//hook for workflow panel
onPaneClick(() => {
  isDebug.value = false
  selectedNode.value = null
})

// hook for workflow edge node
onEdgeClick(() => {
  isDebug.value = false
  selectedNode.value = null
})

// hook for workflow node
onNodeClick((nodeMouseEvent) => {
  //  Assign the value to selectedNode when the node is clicked. One node can only click onetime
  if (!selectedNode.value || selectedNode.value?.id !== nodeMouseEvent.node.id) {
    selectedNode.value = nodeMouseEvent.node
    nodeInfoVisible.value = true
  }
  isDebug.value = false
})

//  hooks when workflow node is stopped drag
onNodeDragStop(() => {
  handleUpdateDraftGraph(
    String(route.params?.workflow_id ?? ''),
    convertGraphToReq(draftNodes.value, draftEdges.value),
    false,
  )
})

// hooks when workflow node is updated
const onUpdateNode = (node_data: Record<string, any>) => {
  // Retrieval node corresponding index
  const idx = draftNodes.value.findIndex((item) => item.id === node_data.id)

  //  Check whether data exists; update it if it does.
  if (idx !== -1) {
    draftNodes.value[idx].data = {
      ...draftNodes.value[idx].data,
      ...node_data,
    }
  }

  // Call the API to send an update request. Due to the deep nesting of the dictionary,
  // @update may not be able to listen actively.
  handleUpdateDraftGraph(
    String(route.params?.workflow_id ?? ''),
    convertGraphToReq(draftNodes.value, draftEdges.value),
    true,
  )
}

// Define viewport change callback function
onViewportChange((viewportTransform) => {
  zoomLevel.value = viewportTransform.zoom
})

onMounted(async () => {
  const workflow_id = String(route.params?.workflow_id ?? '')
  await loadWorkflow(workflow_id)
  await loadDraftGraph(workflow_id)
  isInitializing.value = false
})
</script>

<template>
  <div class="min-h-screen flex flex-col h-full overflow-hidden relative">
    <!-- Top bar -->
    <div
      class="h-[77px] flex-shrink-0 bg-white p-4 flex items-center justify-between relative border-b"
    >
      <!-- Left workflow information -->
      <div class="flex items-center gap-2">
        <!-- Back button -->
        <router-link :to="{ name: 'space-workflows-list' }">
          <a-button size="mini">
            <template #icon>
              <icon-left />
            </template>
          </a-button>
        </router-link>
        <!-- Workflow info -->
        <div class="flex items-center gap-3">
          <a-avatar :size="40" shape="square" class="rounded-lg" :image-url="workflow.icon" />
          <div class="flex flex-col justify-between h-[40px]">
            <a-skeleton-line v-if="getWorkflowLoading" :widths="[120]" />
            <div v-else class="text-gray-700 font-bold">{{ workflow.name }}</div>
            <div v-if="getWorkflowLoading" class="flex items-center gap-2">
              <a-skeleton-line :widths="[60]" :line-height="18" />
              <a-skeleton-line :widths="[60]" :line-height="18" />
            </div>
            <div v-else class="flex items-center gap-2">
              <div class="flex items-center h-[18px] text-xs text-gray-500">
                <icon-user />
                Personal-space
              </div>
              <a-tag size="small" class="rounded h-[18px] leading-[18px] bg-gray-200 text-gray-500">
                {{ workflow.status === 'published' ? 'Published' : 'Draft' }}
              </a-tag>
              <a-tag size="small" class="rounded h-[18px] leading-[18px] bg-gray-200 text-gray-500">
                {{ workflow.node_count }} nodes
              </a-tag>
              <div class="flex items-center h-[18px] text-xs text-gray-500">
                <icon-schedule />
                Automatically Save {{ moment(workflow.updated_at * 1000).format('MM-DD HH:mm') }}
              </div>
            </div>
          </div>
        </div>
      </div>
      <!--Operation buttons on the right  -->
      <div class="">
        <a-space :size="12">
          <a-button-group>
            <a-button
              :disabled="!workflow.is_debug_passed"
              :loading="publishWorkflowLoading"
              type="primary"
              class="!rounded-tl-lg !rounded-bl-lg"
              @click="() => handlePublishWorkflow(String(workflow.id))"
            >
              Update Publish
            </a-button>
            <a-dropdown position="br">
              <a-button
                :disabled="workflow.status !== 'published'"
                type="primary"
                class="!rounded-tr-lg !rounded-br-lg !w-5"
              >
                <template #icon>
                  <icon-down />
                </template>
              </a-button>
              <template #content>
                <a-doption
                  :disabled="workflow.status !== 'published'"
                  class="!text-red-700"
                  @click="() => handleCancelPublish(String(workflow.id))"
                >
                  Cancel Publish
                </a-doption>
              </template>
            </a-dropdown>
          </a-button-group>
        </a-space>
      </div>
    </div>
    <!-- Arrange canvas in the middle -->
    <div class="flex-1 min-h-0 bg-white">
      <vue-flow
        :min-zoom="0.25"
        :max-zoom="2"
        :nodes-connectable="true"
        :connection-mode="ConnectionMode.Strict"
        :connection-line-options="{ style: { strokeWidth: 2, stroke: '#9ca3af' } }"
        v-model:nodes="draftNodes"
        v-model:edges="draftEdges"
        :node-types="NOTE_TYPES"
        @update:nodes="onChange"
        @update:edges="onChange"
      >
        <!-- Background of workflow -->
        <background />
        <!-- Mini map -->
        <mini-map
          class="rounded-xl border border-grap-300 overflow-hidden !left-3 !bottom-3 !right-auto"
          :width="160"
          :height="96"
          pannable
          zoomable
        />
        <!-- Add the tool menu using the default slot -->
        <Panel position="bottom-center">
          <div class="p-[5px] bg-white rounded-xl border z-50">
            <a-space :size="8">
              <template #split>
                <a-divider direction="vertical" class="m-0" />
              </template>
              <!-- Add node -->
              <a-trigger position="top" :popup-translate="[0, -16]">
                <a-button type="primary" size="small" class="rounded-lg px-2">
                  <template #icon>
                    <icon-plus-circle-fill />
                  </template>
                  Workflow Node
                </a-button>
                <template #content>
                  <div
                    class="bg-white borer border-gray-200 w-[240px] shadow rounded-xl overflow-y-auto max-h-[calc(100vh-120px)] py-2"
                  >
                    <!-- Start node -->
                    <div
                      class="flex flex-col px-3 py-2 gap-2 cursor-pointer hover:bg-gray-50"
                      @click="() => addNode('start')"
                    >
                      <!-- Node name -->
                      <div class="flex items-center gap-2">
                        <a-avatar shape="square" :size="24" class="bg-blue-700 rounded-lg">
                          <icon-home />
                        </a-avatar>
                        <div class="text-gray-700 font-semibold">Start</div>
                      </div>
                      <!-- Node description -->
                      <div class="text-gray-500 text-xs">
                        The start node of the workflow, which supports defining information such as
                        the starting input of the workflow.
                      </div>
                    </div>
                    <!-- Large language model node -->
                    <div
                      class="flex flex-col px-3 py-2 gap-2 cursor-pointer hover:bg-gray-50"
                      @click="() => addNode('llm')"
                    >
                      <!-- Node name -->
                      <div class="flex items-center gap-2">
                        <a-avatar shape="square" :size="24" class="bg-sky-500 rounded-lg">
                          <icon-language />
                        </a-avatar>
                        <div class="text-gray-700 font-semibold">LLM</div>
                      </div>
                      <!-- Node description -->
                      <div class="text-gray-500 text-xs">
                        Call the large language model to generate responses based on input
                        parameters and prompts
                      </div>
                    </div>
                    <!-- Extension plugin -->
                    <div
                      class="flex flex-col px-3 py-2 gap-2 cursor-pointer hover:bg-gray-50"
                      @click="() => addNode('tool')"
                    >
                      <!-- Node name -->
                      <div class="flex items-center gap-2">
                        <a-avatar shape="square" :size="24" class="bg-orange-500 rounded-lg">
                          <icon-tool />
                        </a-avatar>
                        <div class="text-gray-700 font-semibold">Custom Tool</div>
                      </div>
                      <!-- Node description -->
                      <div class="text-gray-500 text-xs">
                        Add built-in tools or custom API tools (compliant with the OpenAPI 3.0
                        specification) to support capability extension and reuse.
                      </div>
                    </div>
                    <!-- Knowledge base retrieval -->
                    <div
                      class="flex flex-col px-3 py-2 gap-2 cursor-pointer hover:bg-gray-50"
                      @click="() => addNode('dataset_retrieval')"
                    >
                      <!-- Node name -->
                      <div class="flex items-center gap-2">
                        <a-avatar shape="square" :size="24" class="bg-violet-500 rounded-lg">
                          <icon-storage />
                        </a-avatar>
                        <div class="text-gray-700 font-semibold">Knowledge base retrieval</div>
                      </div>
                      <!-- Node description -->
                      <div class="text-gray-500 text-xs">
                        Retrieve relevant segments from the selected knowledge base based on the
                        input parameters and return a list of slices
                      </div>
                    </div>
                    <!-- Template transform -->
                    <div
                      class="flex flex-col px-3 py-2 gap-2 cursor-pointer hover:bg-gray-50"
                      @click="() => addNode('template_transform')"
                    >
                      <!-- Node name -->
                      <div class="flex items-center gap-2">
                        <a-avatar shape="square" :size="24" class="bg-emerald-400 rounded-lg">
                          <icon-branch />
                        </a-avatar>
                        <div class="text-gray-700 font-semibold">Template conversion</div>
                      </div>
                      <!-- Node description -->
                      <div class="text-gray-500 text-xs">
                        Process the formatting of multiple string variables.
                      </div>
                    </div>
                    <!-- HTTP request -->
                    <div
                      class="flex flex-col px-3 py-2 gap-2 cursor-pointer hover:bg-gray-50"
                      @click="() => addNode('http_request')"
                    >
                      <!-- Node name -->
                      <div class="flex items-center gap-2">
                        <a-avatar shape="square" :size="24" class="bg-rose-500 rounded-lg">
                          <icon-link />
                        </a-avatar>
                        <div class="text-gray-700 font-semibold">HTTP request</div>
                      </div>
                      <!-- Node description -->
                      <div class="text-gray-500 text-xs">
                        Configure the external API service and send requests.
                      </div>
                    </div>
                    <!-- Python code execution -->
                    <div
                      class="flex flex-col px-3 py-2 gap-2 cursor-pointer hover:bg-gray-50"
                      @click="() => addNode('code')"
                    >
                      <!-- Node name -->
                      <div class="flex items-center gap-2">
                        <a-avatar shape="square" :size="24" class="bg-cyan-500 rounded-lg">
                          <icon-code />
                        </a-avatar>
                        <div class="text-gray-700 font-semibold">Python Code Execution</div>
                      </div>
                      <!-- Node description -->
                      <div class="text-gray-500 text-xs">
                        Write code to process input and output variables to generate return values.
                      </div>
                    </div>
                    <!-- End node -->
                    <div
                      class="flex flex-col px-3 py-2 gap-2 cursor-pointer hover:bg-gray-50"
                      @click="() => addNode('end')"
                    >
                      <!-- Node name -->
                      <div class="flex items-center gap-2">
                        <a-avatar shape="square" :size="24" class="bg-red-500 rounded-lg">
                          <icon-filter />
                        </a-avatar>
                        <div class="text-gray-700 font-semibold">End Node</div>
                      </div>
                      <!-- Node description -->
                      <div class="text-gray-500 text-xs">
                        The end node of the workflow supports defining information such as variables
                        for the final output of the workflow
                      </div>
                    </div>
                  </div>
                </template>
              </a-trigger>
              <!-- Adaptive layout & viewport size -->
              <div class="flex items-center gap-3">
                <a-tooltip content="Adaptive Layout">
                  <a-button
                    size="small"
                    type="text"
                    class="!text-gray-700 rounded-lg"
                    @click="() => autoLayout()"
                  >
                    <template #icon>
                      <icon-apps />
                    </template>
                  </a-button>
                </a-tooltip>
                <a-dropdown
                  trigger="hover"
                  @select="
                    (value) => {
                      // Adjust the viewport size and update the viewport level
                      zoomLevel = Number(value)
                      instance.zoomTo(value)
                    }
                  "
                >
                  <a-button size="small" class="!text-gray-700 px-2 rounded-lg gap-1 w-[80px]">
                    {{ (zoomLevel * 100).toFixed(0) }}%
                    <icon-down />
                  </a-button>
                  <template #content>
                    <a-doption v-for="zoom in zoomOptions" :key="zoom.value" :value="zoom.value">
                      {{ zoom.label }}
                    </a-doption>
                  </template>
                </a-dropdown>
              </div>
              <!-- Debug & preview -->
              <a-button type="text" size="small" class="px-2 rounded-lg" @click="isDebug = true">
                <template #icon>
                  <icon-play-arrow />
                </template>
                Debug
              </a-button>
            </a-space>
          </div>
        </Panel>
        <!-- Debug & preview window -->
        <debug-modal
          :workflow_id="String(route.params?.workflow_id ?? '')"
          v-model:visible="isDebug"
        />
        <!-- Node info container -->
        <start-node-info
          v-if="selectedNode && selectedNode?.type === 'start'"
          :loading="updateDraftGraphLoading"
          :node="selectedNode"
          v-model:visible="nodeInfoVisible"
          @update-node="onUpdateNode"
        />
        <llm-node-info
          v-if="selectedNode && selectedNode?.type === 'llm'"
          :loading="updateDraftGraphLoading"
          :node="selectedNode"
          v-model:visible="nodeInfoVisible"
          @update-node="onUpdateNode"
        />
        <template-transform-node-info
          v-if="selectedNode && selectedNode?.type === 'template_transform'"
          :loading="updateDraftGraphLoading"
          :node="selectedNode"
          v-model:visible="nodeInfoVisible"
          @update-node="onUpdateNode"
        />
        <code-node-info
          v-if="selectedNode && selectedNode?.type === 'code'"
          :loading="updateDraftGraphLoading"
          :node="selectedNode"
          v-model:visible="nodeInfoVisible"
          @update-node="onUpdateNode"
        />
        <tool-node-info
          v-if="selectedNode && selectedNode?.type === 'tool'"
          :loading="updateDraftGraphLoading"
          :node="selectedNode"
          v-model:visible="nodeInfoVisible"
          @update-node="onUpdateNode"
        />
        <dataset-retrieval-node-info
          v-if="selectedNode && selectedNode?.type === 'dataset_retrieval'"
          :loading="updateDraftGraphLoading"
          :node="selectedNode"
          v-model:visible="nodeInfoVisible"
          @update-node="onUpdateNode"
        />
        <http-request-node-info
          v-if="selectedNode && selectedNode?.type === 'http_request'"
          :loading="updateDraftGraphLoading"
          :node="selectedNode"
          v-model:visible="nodeInfoVisible"
          @update-node="onUpdateNode"
        />
        <end-node-info
          v-if="selectedNode && selectedNode?.type === 'end'"
          :loading="updateDraftGraphLoading"
          :node="selectedNode"
          v-model:visible="nodeInfoVisible"
          @update-node="onUpdateNode"
        />
      </vue-flow>
    </div>
  </div>
</template>

<style>
.selected {
  .vue-flow__edge-path {
    @apply !stroke-blue-700;
  }
}
</style>
