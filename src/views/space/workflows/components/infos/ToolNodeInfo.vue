<script setup lang="ts">
import { computed, ref, watch, type PropType } from 'vue'
import { type GraphNode, useVueFlow } from '@vue-flow/core'
import { cloneDeep } from 'lodash'
import { getReferencedVariables } from '@/utils/helper'
import { apiPrefix } from '@/config'
import { useGetBuiltinTool, useGetBuiltinTools, useGetCategories } from '@/hooks/use-builtin-tool'
import { useGetApiTool, useGetApiToolProvidersWithPage } from '@/hooks/use-tool'
import { type ValidatedError } from '@arco-design/web-vue'

// 1. Define the data required by the custom component
const props = defineProps({
  visible: { type: Boolean, required: true, default: false },
  node: { type: Object as PropType<GraphNode>, required: true },
  loading: { type: Boolean, required: true, default: false },
})
const emits = defineEmits(['update:visible', 'updateNode'])
const { nodes, edges } = useVueFlow()
const {
  loading: getApiToolProvidersLoading,
  paginator,
  api_tool_providers,
  loadApiToolProviders,
} = useGetApiToolProvidersWithPage()
const { builtin_tool, loadBuiltinTool } = useGetBuiltinTool()
const { api_tool, loadApiTool } = useGetApiTool()
const { builtin_tools, loadBuiltinTools } = useGetBuiltinTools()
const { categories } = useGetCategories()
const form = ref<Record<string, any>>({})
const toolsModalVisible = ref(false)
const toolsActivateType = ref('api_tool')
const toolsActivateCategory = ref('all')
const computedBuiltinTools = computed(() => {
  if (toolsActivateCategory.value === 'all') return builtin_tools
  return builtin_tools.filter((item) => item.category === toolsActivateCategory.value)
})
const pythonTypeMap: Record<string, string> = {
  str: 'string',
  int: 'int',
  float: 'float',
  bool: 'boolean',
}
const defaultToolMeta = {
  type: 'api_tool',
  provider: { id: '', name: '', label: '', icon: '', description: '' },
  tool: { id: '', name: '', label: '', description: '', params: {} },
}

// 2. Define the variable options the node can reference
const inputRefOptions = computed(() => {
  return getReferencedVariables(cloneDeep(nodes.value), cloneDeep(edges.value), props.node.id)
})

// 3. Define the tool list modal window
const handleShowToolsModal = async () => {
  // 3.1 Show the modal window
  toolsModalVisible.value = true

  // 3.2 Call the API to get the response
  await loadApiToolProviders(true)
  await loadBuiltinTools()
}

// 4. Define the function to remove the bound tool
const removeBindTool = () => {
  form.value.tool = defaultToolMeta
  form.value.params = []
  form.value.inputs = []
}

// 5. Define the function to check whether a tool is selected
const isToolSelected = (provider: any, tool: any) => {
  return (
    form.value.tool?.provider?.name === provider.name && form.value.tool?.tool.name === tool.name
  )
}

// 6. Define the tool selection handler
const handleSelectTool = async (provider_idx: number, tool_idx: number) => {
  // 6.1 Perform different operations based on the tool type
  let selectTool: Record<string, any> = {}
  if (toolsActivateType.value === 'api_tool') {
    // 6.2 Get the API tool provider plus the tool itself, and update selectTool
    const apiToolProvider = api_tool_providers[provider_idx]
    const apiTool = apiToolProvider['tools'][tool_idx]
    selectTool = {
      type: 'api_tool',
      provider: {
        id: apiToolProvider.id,
        name: apiToolProvider.name,
        label: apiToolProvider.name,
        icon: apiToolProvider.icon,
        description: apiToolProvider.description,
      },
      tool: {
        id: apiTool.name,
        name: apiTool.name,
        label: apiTool.name,
        description: apiTool.description,
        params: {},
      },
    }
  } else {
    // 6.3 Get the built-in tool provider plus the built-in tool, and extract the selected tool
    const builtinToolProvider = computedBuiltinTools.value[provider_idx]
    const builtinTool = builtinToolProvider['tools'][tool_idx]
    const params = builtinTool['params']
    selectTool = {
      type: 'builtin_tool',
      provider: {
        id: builtinToolProvider.name,
        name: builtinToolProvider.name,
        label: builtinToolProvider.label,
        icon: `${apiPrefix}/builtin-tools/${builtinToolProvider.name}/icon`,
        description: builtinToolProvider.description,
      },
      tool: {
        id: builtinTool.name,
        name: builtinTool.name,
        label: builtinTool.label,
        description: builtinTool.description,
        params: params.reduce((newObj: any, item: any) => {
          newObj[item.name] = item.default
          return newObj
        }, {}),
      },
    }
  }

  // 6.4 Check whether to remove or add
  if (
    form.value?.tool?.provider?.id === selectTool.provider.id &&
    form.value?.tool?.tool?.name === selectTool.tool.name
  ) {
    // 6.5 Remove the associated tool
    form.value.tool = defaultToolMeta
    form.value.inputs = []
    form.value.params = []
  } else {
    // 6.6 Add data, and call the API to get tool details
    form.value.tool = selectTool

    // 6.7 Call the API to get the tool's inputs based on the tool type
    if (selectTool.type === 'builtin_tool') {
      // 6.8 Call hooks to get the built-in tool info, and extract inputs and params
      await loadBuiltinTool(selectTool.provider.name, selectTool.tool.name)
      const inputs = builtin_tool.inputs
      const params = builtin_tool.params

      // 6.9 Update inputs and params
      form.value.inputs = inputs.map((item: any) => {
        return {
          name: item.name,
          type: pythonTypeMap[item.type], // todo: need to build a mapping
          value_type: 'ref', // Tool call parameters default to reference
          content: '',
          ref: '',
        }
      })
      form.value.params = params.map((param: any) => {
        return { key: param.name, value: param.default }
      })
    } else {
      await loadApiTool(selectTool.provider.id, selectTool.tool.name)
      const inputs = api_tool.inputs

      // 6.10 Update inputs and params
      form.value.inputs = inputs.map((item: any) => {
        return {
          name: item.name,
          type: pythonTypeMap[item.type],
          value_type: 'ref', // Tool call parameters default to reference
          content: '',
          ref: '',
        }
      })
      form.value.params = []
    }
  }
}

// 7. Scroll to load the API tool list
const handleScroll = async (event: UIEvent) => {
  // 7.1 Get the scroll distance, the max scrollable distance, and the client/browser window height
  const { scrollTop, scrollHeight, clientHeight } = event.target as HTMLElement

  // 7.2 Check whether the list has scrolled to the bottom
  if (scrollTop + clientHeight >= scrollHeight - 10) {
    if (getApiToolProvidersLoading.value) {
      return
    }
    await loadApiToolProviders()
  }
}

// 7.3 Define the form submit function
const onSubmit = async ({ errors }: { errors: Record<string, ValidatedError> | undefined }) => {
  // 7.4 Check the form for errors; if any, return immediately
  if (errors) return

  // 7.5 Deep-copy the form data
  const cloneInputs = cloneDeep(form.value.inputs)
  const cloneParams = cloneDeep(form.value.params)
  let params: Record<string, any> = {}
  cloneParams.forEach((param: any) => {
    params[param.key] = param.value
  })

  // 7.6 Validation passed; trigger the data update via event
  emits('updateNode', {
    id: props.node.id,
    title: form.value.title,
    description: form.value.description,
    tool_type: form.value.tool?.type,
    provider_id: form.value.tool?.provider.id,
    tool_id: form.value.tool?.tool.name,
    meta: cloneDeep(form.value.tool),
    params: params, // Convert the list into a dictionary
    inputs: cloneInputs.map((input: any) => {
      return {
        name: input.name,
        description: '',
        required: true,
        type: input.value_type === 'ref' ? 'string' : input.type,
        value: {
          type: input.value_type === 'ref' ? 'ref' : 'literal',
          content:
            input.value_type === 'ref'
              ? {
                  ref_node_id: input.ref.split('/')[0] || '',
                  ref_var_name: input.ref.split('/')[1] || '',
                }
              : input.content,
        },
        meta: {},
      }
    }),
    outputs: cloneDeep(form.value.outputs),
  })
}

// 8. Watch the data and map it onto the form model
watch(
  () => props.node,
  (newNode) => {
    const cloneInputs = cloneDeep(newNode.data.inputs)
    const cloneParams = cloneDeep(newNode.data.params)
    form.value = {
      id: newNode.id,
      type: newNode.type,
      title: newNode.data.title,
      description: newNode.data.description,
      tool: cloneDeep(newNode.data.meta) ?? defaultToolMeta,
      params: Object.entries(cloneParams).map(([key, value]) => ({
        key: key,
        value: value,
      })), // Convert the dictionary into a list
      inputs: cloneInputs.map((input: any) => {
        // 8.1 Compute the referenced variable value info
        const ref =
          input.value.type === 'ref'
            ? `${input.value.content.ref_node_id}/${input.value.content.ref_var_name}`
            : ''

        // 8.2 Check whether the referenced variable value info exists; if not, set it to empty
        let refExists = false
        if (input.value.type === 'ref') {
          for (const inputRefOption of inputRefOptions.value) {
            for (const option of inputRefOption.options) {
              if (option.value === ref) {
                refExists = true
                break
              }
            }
          }
        }
        return {
          name: input.name, // Variable name
          type: input.type,
          value_type: input.value.type === 'literal' ? input.type : 'ref', // Data type (covering ref/string/int/float/boolean
          content: input.value.type === 'literal' ? input.value.content : '', // Variable value content
          ref: input.value.type === 'ref' && refExists ? ref : '', // Variable reference info, storing the referenced node id plus referenced variable name
        }
      }),
      outputs: [{ name: 'text', type: 'string', value: { type: 'generated', content: '' } }],
    }
  },
  { immediate: true },
)
</script>

<template>
  <div
    v-if="props.visible"
    id="tool-node-info"
    class="absolute top-0 right-0 bottom-0 w-[450px] border-l z-50 bg-white overflow-scroll scrollbar-w-none p-3"
  >
    <!-- Top title info -->
    <div class="flex items-center justify-between gap-3 mb-2">
      <!-- Left title -->
      <div class="flex items-center gap-1 flex-1">
        <a-avatar :size="30" shape="square" class="bg-orange-500 rounded-lg flex-shrink-0">
          <icon-tool />
        </a-avatar>
        <a-input
          v-model:model-value="form.title"
          placeholder="Enter a title"
          class="!bg-white text-gray-700 font-semibold px-2"
        />
      </div>
      <!-- Right close button -->
      <a-button
        type="text"
        size="mini"
        class="!text-gray700 flex-shrink-0"
        @click="() => emits('update:visible', false)"
      >
        <template #icon>
          <icon-close />
        </template>
      </a-button>
    </div>
    <!-- Description -->
    <a-textarea
      :auto-size="{ minRows: 3, maxRows: 5 }"
      v-model="form.description"
      class="rounded-lg text-gray-700 !text-xs"
      placeholder="Enter description..."
    />
    <!-- Divider -->
    <a-divider class="my-2" />
    <!-- Form info -->
    <a-form size="mini" :model="form" layout="vertical" @submit="onSubmit">
      <!-- Bind plugin -->
      <div class="flex flex-col gap-2">
        <!-- Title & action buttons -->
        <div class="flex items-center justify-between">
          <!-- Left title -->
          <div class="flex items-center gap-2 text-gray-700 font-semibold">
            <div class="">Bind plugin</div>
            <a-tooltip content="Bind a specified extension plugin to the tool node, supporting the plugin marketplace and custom API plugins.">
              <icon-question-circle />
            </a-tooltip>
          </div>
          <!-- Right bind-tool button -->
          <a-button type="text" size="mini" class="!text-gray-700" @click="handleShowToolsModal">
            <template #icon>
              <icon-plus />
            </template>
          </a-button>
        </div>
        <div v-if="form.tool?.provider?.id && form.tool?.tool?.name" class="flex flex-col gap-1">
          <div
            class="flex items-center justify-between bg-white p-3 rounded-lg cursor-pointer hover:shadow-sm group border"
          >
            <!-- Left tool info -->
            <div class="flex items-center gap-2">
              <!-- Icon -->
              <a-avatar
                :size="36"
                shape="square"
                class="rounded flex-shrink-0"
                :image-url="form?.tool?.provider?.icon"
              />
              <!-- Name and description -->
              <div class="flex flex-col flex-1 gap-1 h-9">
                <div class="text-gray-700 font-bold leading-[18px] line-clamp-1 break-all">
                  {{ form?.tool?.provider?.label }}/{{ form?.tool?.tool?.name }}
                </div>
                <div class="text-gray-500 text-xs line-clamp-1 break-all">
                  {{ form?.tool?.tool?.description }}
                </div>
              </div>
            </div>
            <!-- Right delete button -->
            <a-button
              size="mini"
              type="text"
              class="hidden group-hover:block flex-shrink-0 ml-2 !text-red-700 rounded"
              @click="() => removeBindTool()"
            >
              <template #icon>
                <icon-delete />
              </template>
            </a-button>
          </div>
        </div>
        <div v-else class="text-xs text-gray-500 leading-[22px]">
          Plugins let workflows call external APIs, such as searching for information, browsing the web, generating images, and more, extending the workflow's capabilities and use cases.
        </div>
      </div>
      <a-divider class="my-4" />
      <!-- Input parameters -->
      <div class="flex flex-col gap-2">
        <!-- Title & action buttons -->
        <div class="flex items-center justify-between">
          <!-- Left title -->
          <div class="flex items-center gap-2 text-gray-700 font-semibold">
            <div class="">Input data</div>
            <a-tooltip
              content="Parameters passed to the model, which can be referenced in the prompt below. All input parameters are converted to string inputs."
            >
              <icon-question-circle />
            </a-tooltip>
          </div>
        </div>
        <!-- Field names -->
        <div class="flex items-center gap-1 text-xs text-gray-500 mb-2">
          <div class="w-[30%]">Parameter name</div>
          <div class="w-[25%]">Type</div>
          <div class="w-[45%]">Value</div>
        </div>
        <!-- Loop through the field list -->
        <div v-for="(input, idx) in form?.inputs" :key="idx" class="flex items-center gap-1">
          <div class="w-[30%] flex-shrink-0">
            <div class="flex items-center gap-1 text-xs text-gray-500">
              <div class="">{{ input.name }}</div>
              <div class="text-gray-500 bg-gray-200 px-1 py-0.5 rounded">{{ input.type }}</div>
            </div>
          </div>
          <div class="w-[25%] flex-shrink-0">
            <a-select
              size="mini"
              v-model="input.value_type"
              class="px-2"
              :options="[
                { label: 'Reference', value: 'ref' },
                { label: 'Direct input', value: 'literal' },
              ]"
            />
          </div>
          <div class="w-[45%] flex-shrink-0 flex items-center gap-1">
            <a-input
              v-if="input.value_type !== 'ref'"
              size="mini"
              v-model="input.content"
              placeholder="Enter parameter value"
            />
            <a-select
              v-else
              placeholder="Select a referenced variable"
              size="mini"
              tag-nowrap
              v-model="input.ref"
              :options="inputRefOptions"
            />
          </div>
        </div>
        <!-- Empty data state -->
        <a-empty v-if="form?.inputs.length <= 0" class="my-4">This node has no input data yet</a-empty>
      </div>
      <a-divider class="my-4" />
      <!-- PARAMS parameters -->
      <div class="flex flex-col gap-2">
        <!-- Title & action buttons -->
        <div class="flex items-center justify-between">
          <!-- Left title -->
          <div class="flex items-center gap-2 text-gray-700 font-semibold">
            <div class="">PARAMS parameters</div>
            <a-tooltip content="PARAMS parameters used by built-in tools to initialize them.">
              <icon-question-circle />
            </a-tooltip>
          </div>
        </div>
        <!-- Field names -->
        <div
          v-if="form?.params?.length > 0"
          class="flex items-center gap-1 text-xs text-gray-500 mb-2"
        >
          <div class="w-[20%]">Parameter name</div>
          <div class="w-[80%]">Value</div>
        </div>
        <!-- Loop through the field list -->
        <div v-for="(param, idx) in form?.params" :key="idx" class="flex items-center gap-1">
          <div class="w-[20%] flex-shrink-0">
            <div class="flex items-center gap-1 text-xs text-gray-500">
              <div class="">{{ param.key }}</div>
            </div>
          </div>
          <div class="w-[80%] flex-shrink-0">
            <a-input size="mini" v-model="param.value" placeholder="Enter parameter value" />
          </div>
        </div>
        <!-- Empty data state -->
        <a-empty v-if="form?.params.length <= 0" class="my-4">This tool has no PARAMS data yet</a-empty>
      </div>
      <a-divider class="my-4" />
      <!-- Output parameters -->
      <div class="flex flex-col gap-2">
        <!-- Output title -->
        <div class="font-semibold text-gray-700">Output data</div>
        <!-- Field title -->
        <div class="text-gray-500 text-xs">Parameter name</div>
        <!-- Output parameter list -->
        <div v-for="(output, idx) in form?.outputs" :key="idx" class="flex flex-col gap-2">
          <div class="flex items-center gap-2">
            <div class="text-gray-700">{{ output.name }}</div>
            <div class="text-gray-500 text-xs bg-gray-200 px-1 py-0.5 rounded">
              {{ output.type }}
            </div>
          </div>
        </div>
      </div>
      <a-divider class="my-4" />
      <!-- Save button -->
      <a-button
        :loading="props.loading"
        type="primary"
        size="small"
        html-type="submit"
        long
        class="rounded-lg"
      >
        Save
      </a-button>
    </a-form>
    <!-- Select tool modal -->
    <a-modal
      v-model:visible="toolsModalVisible"
      hide-title
      :footer="false"
      class="tools-modal"
      modal-class="right-4 h-[calc(100vh-32px)]"
    >
      <div class="flex w-full h-full">
        <!-- Left navigation menu -->
        <div
          class="flex flex-col flex-shrink-0 bg-gray-50 w-[200px] h-full px-3 py-4 overflow-scroll scrollbar-w-none"
        >
          <!-- Title -->
          <div class="text-gray-900 font-bold text-lg mb-4">Associated plugin</div>
          <!-- Add plugin button -->
          <router-link :to="{ name: 'space-tools-list' }">
            <a-button long type="primary" class="rounded-lg mb-5">Create custom plugin</a-button>
          </router-link>
          <!-- Tool category navigation -->
          <div class="flex flex-col gap-1 mb-4">
            <div
              :class="`rounded-lg h-8 leading-8 px-3 flex items-center gap-2 cursor-pointer hover:bg-white hover:text-blue-700 ${toolsActivateType === 'api_tool' ? 'text-blue-700 bg-white' : 'text-gray-700'}`"
              @click="toolsActivateType = 'api_tool'"
            >
              <icon-code />
              Custom plugin
            </div>
            <div
              :class="`rounded-lg h-8 leading-8 px-3 flex items-center gap-2 cursor-pointer hover:bg-white hover:text-blue-700 ${toolsActivateType === 'builtin_tool' ? 'text-blue-700 bg-white' : 'text-gray-700'}`"
              @click="toolsActivateType = 'builtin_tool'"
            >
              <icon-translate />
              Built-in plugin
            </div>
          </div>
          <!-- Built-in tool categories -->
          <div v-if="toolsActivateType === 'builtin_tool'" class="">
            <!-- Category title -->
            <div class="text-xs text-gray-500 mb-3">Category</div>
            <!-- Category list -->
            <div class="flex flex-col gap-1">
              <!-- All categories -->
              <div
                :class="`rounded-lg h-8 leading-8 px-3 flex items-center gap-2 cursor-pointer hover:bg-white hover:text-blue-700 ${toolsActivateCategory === 'all' ? 'text-blue-700 bg-white' : 'text-gray-700'}`"
                @click="toolsActivateCategory = 'all'"
              >
                <icon-apps />
                All
              </div>
              <div
                v-for="category in categories"
                :key="category.name"
                :class="`rounded-lg h-8 leading-8 px-3 flex items-center gap-2 cursor-pointer hover:bg-white hover:text-blue-700 ${toolsActivateCategory === category.category ? 'text-blue-700 bg-white' : ' text-gray-700'}`"
                @click="toolsActivateCategory = category.category"
              >
                <span v-html="category.icon"></span>
                {{ category.name }}
              </div>
            </div>
          </div>
        </div>
        <!-- Right tool list -->
        <div class="flex-1 p-4">
          <!-- Title and close button -->
          <div class="w-full flex items-center justify-between gap-2 mb-7">
            <div class="text-lg font-bold text-gray-700">
              {{ toolsActivateType === 'api_tool' ? 'Custom plugin' : 'Built-in plugin' }}
            </div>
            <a-button
              size="mini"
              type="text"
              class="!text-gray-700 ml-6"
              @click="() => (toolsModalVisible = false)"
            >
              <template #icon>
                <icon-close />
              </template>
            </a-button>
          </div>
          <!-- Built-in tool list -->
          <div
            v-if="toolsActivateType === 'builtin_tool'"
            class="h-[calc(100vh-130px)] overflow-scroll scrollbar-w-none"
          >
            <div
              v-for="(builtin_tool, builtin_tool_idx) in computedBuiltinTools"
              :key="builtin_tool.name"
              class="flex flex-col gap-3 mb-3"
            >
              <!-- Provider info -->
              <div class="text-gray-900">{{ builtin_tool.label }}</div>
              <!-- Tool list -->
              <div class="flex flex-col gap-1">
                <div
                  v-for="(tool, tool_idx) in builtin_tool.tools"
                  :key="tool.name"
                  :class="`flex items-center justify-between px-2 h-8 rounded-lg cursor-pointer hover:bg-gray-50 group ${isToolSelected(builtin_tool, tool) ? 'bg-blue-50 border border-blue-700' : ''}`"
                >
                  <!-- Tool info -->
                  <div class="flex items-center gap-2">
                    <a-avatar
                      :size="20"
                      shape="circle"
                      :image-url="`${apiPrefix}/builtin-tools/${builtin_tool.name}/icon`"
                    />
                    <div class="text-gray-900">{{ tool.label }}</div>
                  </div>
                  <!-- Add button -->
                  <a-button
                    size="mini"
                    class="hidden group-hover:block rounded px-1.5 flex-shrink-0"
                    @click="() => handleSelectTool(builtin_tool_idx, tool_idx)"
                  >
                    <template #icon>
                      <icon-plus />
                    </template>
                    {{ isToolSelected(builtin_tool, tool) ? 'Delete' : 'Add' }}
                  </a-button>
                </div>
              </div>
            </div>
            <div v-if="computedBuiltinTools.length === 0" class="">
              <a-empty
                description="No built-in plugins available"
                class="h-[400px] flex flex-col items-center justify-center"
              />
            </div>
          </div>
          <!-- Custom plugin list -->
          <div v-if="toolsActivateType === 'api_tool'">
            <a-spin
              :loading="getApiToolProvidersLoading"
              class="block h-[calc(100vh-130px)] overflow-scroll scrollbar-w-none"
              @scroll="handleScroll"
            >
              <div
                v-for="(api_tool_provider, api_tool_provider_idx) in api_tool_providers"
                :key="api_tool_provider.id"
                class="flex flex-col gap-3 mb-3"
              >
                <!-- Provider info -->
                <div class="text-gray-900">{{ api_tool_provider.name }}</div>
                <!-- Tool list -->
                <div class="flex flex-col gap-1">
                  <div
                    v-for="(tool, tool_idx) in api_tool_provider.tools"
                    :key="tool.name"
                    :class="`flex items-center justify-between px-2 h-8 rounded-lg cursor-pointer hover:bg-gray-50 group ${isToolSelected(api_tool_provider, tool) ? 'bg-blue-50 border border-blue-700' : ''}`"
                  >
                    <!-- Tool info -->
                    <div class="flex items-center gap-2">
                      <a-avatar :size="20" shape="circle" :image-url="api_tool_provider.icon" />
                      <div class="text-gray-900">{{ tool.name }}</div>
                    </div>
                    <!-- Add button -->
                    <a-button
                      size="mini"
                      class="hidden group-hover:block rounded px-1.5 flex-shrink-0"
                      @click="() => handleSelectTool(api_tool_provider_idx, tool_idx)"
                    >
                      <template #icon>
                        <icon-plus />
                      </template>
                      {{ isToolSelected(api_tool_provider, tool) ? 'Delete' : 'Add' }}
                    </a-button>
                  </div>
                </div>
              </div>
              <div v-if="api_tool_providers.length === 0" class="">
                <a-empty
                  description="No API plugins available"
                  class="h-[400px] flex flex-col items-center justify-center"
                />
              </div>
              <!-- Loader -->
              <a-row v-if="paginator.total_page >= 2">
                <!-- Loading data -->
                <a-col
                  v-if="paginator.current_page <= paginator.total_page"
                  :span="24"
                  class="!text-center"
                >
                  <a-space class="my-4">
                    <a-spin />
                    <div class="text-gray-400">Loading</div>
                  </a-space>
                </a-col>
                <!-- Data loaded -->
                <a-col v-else :span="24" class="!text-center">
                  <div class="text-gray-400 my-4">All data loaded</div>
                </a-col>
              </a-row>
            </a-spin>
          </div>
        </div>
      </div>
    </a-modal>
  </div>
</template>

<style>
.tool-setting-modal {
  .arco-modal-wrapper {
    text-align: right;
  }
}

.tools-modal {
  .arco-modal-wrapper {
    text-align: right;
  }

  .arco-modal-body {
    padding: 0;
    height: 100%;
    width: 100%;
    border-radius: 8px;
  }
}
</style>
