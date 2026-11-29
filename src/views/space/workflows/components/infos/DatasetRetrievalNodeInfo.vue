<script setup lang="ts">
import { computed, ref, watch, type PropType } from 'vue'
import { type GraphNode, useVueFlow } from '@vue-flow/core'
import { cloneDeep } from 'lodash'
import { getReferencedVariables } from '@/utils/helper'
import { useGetDatasetsWithPage } from '@/hooks/use-dataset'
import { Message, type ValidatedError } from '@arco-design/web-vue'

// 1. Define the data required for the custom component
const props = defineProps({
  visible: { type: Boolean, required: true, default: false },
  node: { type: Object as PropType<GraphNode>, required: true },
  loading: { type: Boolean, required: true, default: false },
})
const emits = defineEmits(['update:visible', 'updateNode'])
const datasetsModalVisible = ref(false)
const form = ref<Record<string, any>>({})
const { nodes, edges } = useVueFlow()
const {
  loading: getDatasetsWithPageLoading,
  paginator,
  datasets,
  loadDatasets,
} = useGetDatasetsWithPage()

// 2. Define the variable options the node can reference
const inputRefOptions = computed(() => {
  return getReferencedVariables(cloneDeep(nodes.value), cloneDeep(edges.value), props.node.id)
})

// 3. Define the scroll data pagination handler
const handleScroll = async (event: UIEvent) => {
  // 3.1 Get the scroll distance, the maximum scrollable distance, and the height of the client/browser window
  const { scrollTop, scrollHeight, clientHeight } = event.target as HTMLElement

  // 3.2 Determine whether scrolled to the bottom
  if (scrollTop + clientHeight >= scrollHeight - 10) {
    if (getDatasetsWithPageLoading.value) return
    await loadDatasets()
  }
}

// 4. Define the function to unbind a knowledge base
const removeDataset = (idx: number) => {
  form.value.datasets.splice(idx, 1)
}

// 5. Knowledge base selection handler
const handleSelectDataset = (idx: number) => {
  // 5.1 Extract the corresponding knowledge base id
  const dataset = datasets[idx]

  // 5.2 Check whether the id is selected; if it is, remove it
  if (form.value.datasets.some((activateDataset: any) => activateDataset.id === dataset.id)) {
    form.value.datasets = form.value.datasets.filter(
      (activateDataset: any) => activateDataset.id !== dataset.id,
    )
  } else {
    // 5.3 Check the number of already-bound knowledge bases
    if (form.value.datasets.length >= 5) {
      Message.warning('More than 5 knowledge bases are already bound; cannot bind more')
      return
    }
    // 5.4 Add data to the active knowledge base list
    form.value.datasets.push({
      id: dataset.id,
      name: dataset.name,
      icon: dataset.icon,
      description: dataset.description,
    })
  }
}

// 6. Define the form submit function
const onSubmit = async ({ errors }: { errors: Record<string, ValidatedError> | undefined }) => {
  // 6.1 Check whether the form has errors; if so, return directly
  if (errors) return

  // 6.2 Deep-copy the form data
  const cloneInputs = cloneDeep(form.value.inputs)
  const cloneDatasets = cloneDeep(form.value.datasets)

  // 6.3 Validation passed; trigger data update via event
  emits('updateNode', {
    id: props.node.id,
    title: form.value.title,
    description: form.value.description,
    dataset_ids: cloneDatasets.map((dataset: any) => {
      return dataset.id
    }),
    meta: { datasets: cloneDatasets },
    retrieval_config: cloneDeep(form.value.retrieval_config),
    inputs: cloneInputs.map((input: any) => {
      return {
        name: input.name,
        description: '',
        required: true,
        type: input.type === 'ref' ? 'string' : input.type,
        value: {
          type: input.type === 'ref' ? 'ref' : 'literal',
          content:
            input.type === 'ref'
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

// 7. Watch the data and map it onto the form model
watch(
  () => props.node,
  (newNode) => {
    const cloneInputs = cloneDeep(newNode.data.inputs)
    form.value = {
      id: newNode.id,
      type: newNode.type,
      title: newNode.data.title,
      description: newNode.data.description,
      datasets: cloneDeep(newNode.data.meta.datasets) ?? [],
      retrieval_config: cloneDeep(newNode.data.retrieval_config) ?? {
        k: 4,
        retrieval_strategy: 'semantic',
        score: 0,
      },
      inputs: cloneInputs.map((input: any) => {
        // 7.1 Compute the referenced variable value info
        const ref =
          input.value.type === 'ref'
            ? `${input.value.content.ref_node_id}/${input.value.content.ref_var_name}`
            : ''

        // 7.2 Determine whether the referenced variable value info exists; if not, set it to empty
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
          name: input.name, // variable name
          type: input.value.type === 'literal' ? input.type : 'ref', // data type (covers ref/string/int/float/boolean
          content: input.value.type === 'literal' ? input.value.content : '', // variable value content
          ref: input.value.type === 'ref' && refExists ? ref : '', // variable reference info; stores the referenced node id + referenced variable name
        }
      }),
      outputs: [
        { name: 'combine_documents', type: 'string', value: { type: 'generated', content: '' } },
      ],
    }
  },
  { immediate: true },
)
</script>

<template>
  <div
    v-if="props.visible"
    id="dataset-retrieval-node-info"
    class="absolute top-0 right-0 bottom-0 w-[450px] border-l z-50 bg-white overflow-scroll scrollbar-w-none p-3"
  >
    <!-- Top title info -->
    <div class="flex items-center justify-between gap-3 mb-2">
      <!-- Left title -->
      <div class="flex items-center gap-1 flex-1">
        <a-avatar :size="30" shape="square" class="bg-violet-500 rounded-lg flex-shrink-0">
          <icon-storage />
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
      placeholder="Enter a description..."
    />
    <!-- Divider -->
    <a-divider class="my-2" />
    <!-- Form info -->
    <a-form size="mini" :model="form" layout="vertical" @submit="onSubmit">
      <!-- Input parameters -->
      <div class="flex flex-col gap-2">
        <!-- Title & action button -->
        <div class="flex items-center justify-between">
          <!-- Left title -->
          <div class="flex items-center gap-2 text-gray-700 font-semibold">
            <div class="">Input data</div>
            <a-tooltip
              content="Parameters passed to the model; they can be referenced in the prompt below. All input parameters are converted to string input."
            >
              <icon-question-circle />
            </a-tooltip>
          </div>
        </div>
        <!-- Field name -->
        <div class="flex items-center gap-1 text-xs text-gray-500 mb-2">
          <div class="w-[20%]">Parameter name</div>
          <div class="w-[25%]">Type</div>
          <div class="w-[55%]">Value</div>
        </div>
        <!-- Loop through the field list -->
        <div v-for="(input, idx) in form?.inputs" :key="idx" class="flex items-center gap-1">
          <div class="w-[20%] flex-shrink-0">
            <div class="text-xs text-gray-500">{{ input.name }}</div>
          </div>
          <div class="w-[25%] flex-shrink-0">
            <a-select
              size="mini"
              v-model="input.type"
              class="px-2"
              :options="[
                { label: 'Reference', value: 'ref' },
                { label: 'STRING', value: 'string' },
                { label: 'INT', value: 'int' },
                { label: 'FLOAT', value: 'float' },
                { label: 'BOOLEAN', value: 'boolean' },
              ]"
            />
          </div>
          <div class="w-[55%] flex-shrink-0 flex items-center gap-1">
            <a-input
              v-if="input.type !== 'ref'"
              size="mini"
              v-model="input.content"
              placeholder="Enter a parameter value"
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
      </div>
      <a-divider class="my-4" />
      <!-- Retrieval strategy -->
      <div class="flex flex-col gap-2">
        <!-- Title & action button -->
        <div class="flex items-center justify-between">
          <!-- Left title -->
          <div class="flex items-center gap-2 text-gray-700 font-semibold">
            <div class="">Retrieval settings</div>
            <a-tooltip content="Configure the knowledge base retrieval rules; supports semantic retrieval, hybrid retrieval, and full-text retrieval.">
              <icon-question-circle />
            </a-tooltip>
          </div>
        </div>
        <a-radio-group
          v-model="form.retrieval_config.retrieval_strategy"
          default-value="semantic"
          class="flex flex-nowrap whitespace-nowrap"
          :options="[
            { label: 'Hybrid', value: 'hybrid' },
            { label: 'Full-text retrieval', value: 'full_text' },
            { label: 'Semantic retrieval', value: 'semantic' },
          ]"
        />
      </div>
      <a-divider class="my-4" />
      <!-- Max recall count -->
      <div class="flex flex-col gap-2">
        <!-- Title & action button -->
        <div class="flex items-center justify-between">
          <!-- Left title -->
          <div class="flex items-center gap-2 text-gray-700 font-semibold">
            <div class="">Max recall count</div>
            <a-tooltip content="Configure the maximum recall count of the knowledge base, ranging from 0 to 10.">
              <icon-question-circle />
            </a-tooltip>
          </div>
        </div>
        <div class="flex items-center gap-4 w-full pl-3">
          <a-slider v-model="form.retrieval_config.k" :step="1" :min="1" :max="10" />
          <a-input-number
            size="mini"
            v-model="form.retrieval_config.k"
            class="w-[80px]"
            :default-value="4"
          />
        </div>
      </div>
      <a-divider class="my-4" />
      <!-- Min match score -->
      <div class="flex flex-col gap-2">
        <!-- Title & action button -->
        <div class="flex items-center justify-between">
          <!-- Left title -->
          <div class="flex items-center gap-2 text-gray-700 font-semibold">
            <div class="">Min match score</div>
            <a-tooltip content="Configure the minimum match score of the knowledge base, ranging from 0 to 1.">
              <icon-question-circle />
            </a-tooltip>
          </div>
        </div>
        <div class="flex items-center gap-4 w-full pl-3">
          <a-slider v-model="form.retrieval_config.score" :step="0.01" :min="0" :max="0.99" />
          <a-input-number
            size="mini"
            v-model="form.retrieval_config.score"
            class="w-[80px]"
            :min="0"
            :max="0.99"
            :step="0.01"
            :precision="2"
            :default-value="0.5"
          />
        </div>
      </div>
      <a-divider class="my-4" />
      <!-- Bound knowledge bases -->
      <div class="flex flex-col gap-2">
        <!-- Title & action button -->
        <div class="flex items-center justify-between">
          <!-- Left title -->
          <div class="flex items-center gap-2 text-gray-700 font-semibold">
            <div class="">Bound knowledge bases</div>
            <a-tooltip content="Bind the knowledge bases this retrieval node needs to search; up to 5 knowledge bases can be bound.">
              <icon-question-circle />
            </a-tooltip>
          </div>
          <!-- Right bind-knowledge-base button -->
          <a-button
            size="mini"
            type="text"
            class="!text-gray-700"
            @click="() => (datasetsModalVisible = true)"
          >
            <template #icon>
              <icon-plus />
            </template>
          </a-button>
        </div>
        <div v-if="form.datasets?.length > 0" class="flex flex-col gap-1">
          <div
            v-for="(dataset, idx) in form.datasets"
            :key="dataset.id"
            class="flex items-center justify-between bg-white p-3 rounded-lg cursor-pointer hover:shadow-sm group border"
          >
            <!-- Left knowledge base info -->
            <div class="flex items-center gap-2">
              <!-- Icon -->
              <a-avatar
                :size="36"
                shape="square"
                class="rounded flex-shrink-0"
                :image-url="dataset.icon"
              />
              <!-- Name and description -->
              <div class="flex flex-col flex-1 gap-1 h-9">
                <div class="text-gray-700 font-bold leading-[18px] line-clamp-1 break-all">
                  {{ dataset.name }}
                </div>
                <div class="text-gray-500 text-xs line-clamp-1 break-all">
                  {{ dataset.description }}
                </div>
              </div>
            </div>
            <!-- Right delete button -->
            <a-button
              size="mini"
              type="text"
              class="hidden group-hover:block flex-shrink-0 ml-2 !text-red-700 rounded"
              @click="() => removeDataset(Number(idx))"
            >
              <template #icon>
                <icon-delete />
              </template>
            </a-button>
          </div>
        </div>
        <div v-else class="text-xs text-gray-500 leading-[22px]">
          Reference text-type data to enable knowledge Q&A. A workflow supports binding up to 5 knowledge bases.
        </div>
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
            <div class="text-gray-500 bg-gray-200 px-1 py-0.5 rounded">{{ output.type }}</div>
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
    <!-- Bound knowledge bases -->
    <a-modal
      :visible="datasetsModalVisible"
      hide-title
      :footer="false"
      :width="400"
      modal-class="h-[calc(100vh-32px)]"
      @cancel="() => (datasetsModalVisible = false)"
    >
      <!-- Top title -->
      <div class="flex items-center justify-between mb-6">
        <div class="text-lg font-bold text-gray-700">Select knowledge bases to reference</div>
        <a-button
          type="text"
          class="!text-gray-700"
          size="small"
          @click="() => (datasetsModalVisible = false)"
        >
          <template #icon>
            <icon-close />
          </template>
        </a-button>
      </div>
      <!-- Middle knowledge base container -->
      <div class="h-[calc(100vh-180px)] mb-4 overflow-scroll scrollbar-w-none">
        <a-spin
          :loading="getDatasetsWithPageLoading"
          class="block h-full w-full scrollbar-w-none overflow-scroll"
          @scroll="handleScroll"
        >
          <!-- Knowledge base list -->
          <div class="flex flex-col gap-2">
            <!-- State with data -->
            <div
              v-for="(dataset, idx) in datasets"
              :key="dataset.id"
              :class="`flex items-center gap-2 border px-3 py-2 rounded-lg cursor-pointer hover:bg-blue-50 hover:border-blue-700 ${form.datasets.some((activateDataset: any) => activateDataset.id === dataset.id) ? 'bg-blue-50 border-blue-700' : ''}`"
              @click="() => handleSelectDataset(idx)"
            >
              <a-avatar
                :size="24"
                shape="square"
                class="flex-shrink-0 rounded"
                :image-url="dataset.icon"
              />
              <div class="line-clamp-1 text-gray-500 flex-1">{{ dataset.name }}</div>
            </div>
            <!-- Empty state -->
            <a-empty
              v-if="datasets.length === 0"
              description="No available knowledge base"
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
      <!-- Bottom selected knowledge bases and button -->
      <div class="flex items-center justify-between">
        <!-- Left hint text -->
        <div class="">{{ form.datasets.length }} knowledge bases selected</div>
        <!-- Button group -->
        <a-space :size="12">
          <a-button type="primary" class="rounded-lg" @click="() => (datasetsModalVisible = false)">
            OK
          </a-button>
        </a-space>
      </div>
    </a-modal>
  </div>
</template>

<style scoped></style>
