<script setup lang="ts">
import { useVueFlow } from '@vue-flow/core'
import { useDebugWorkflow } from '@/hooks/use-workflow'
import { computed, ref, watch } from 'vue'
import type { ValidatedError } from '@arco-design/web-vue'
// 1. define the required data for custom component
const props = defineProps({
  visible: { type: Boolean, required: true, default: false },
  workflow_id: { type: String, required: true, default: '' },
})

const emits = defineEmits(['update:visible'])
const { nodes } = useVueFlow()
const form = ref<Record<string, any>>({})
const nodeResults = ref<Record<string, any>[]>([])
const activatedTab = ref('input')
const {
  error: debugWorkflowError,
  loading: debugWorkflowLoading,
  handleDebugWorkflow,
} = useDebugWorkflow()

// 2.dynamic calculation  function for input variables list
const inputs = computed(() => {
  // 2.1 Retrieve related data for the start node from node data.
  const startNode = nodes.value.find((item) => item.type === 'start')

  // 2.2 check the start node data and return
  return startNode?.data?.inputs ?? []
})
// 3.dynamic calculation  function for output results
const outputs = computed(() => {
  // 3.1 Retrieve related data for the end node from node data.
  const endNodeResult = nodeResults.value.find((item) => item.node_data.node_type === 'end')

  // 3.2 if the endNodeResult contains data, the debugging passed
  if (endNodeResult) return endNodeResult.outputs

  return null
})
// 4.Calculate the total latency of the workflow
const latency = computed(() => {
  return nodeResults.value.reduce((total, item) => total + item.latency, 0)
})
// 5. Calculate the tool/plugin latency in the workflow
const toolLatency = computed(() => {
  return nodeResults.value.reduce((total, item) => {
    if (item.node_data.type === 'tool') {
      total += item.latency
    }
    return total
  }, 0)
})

// 6.function for form submitting
const onSubmit = async ({ errors }: { errors: Record<string, ValidatedError> | undefined }) => {
  // 6.1 Clear the history results before execution.
  nodeResults.value = []
  debugWorkflowError.value = ''

  // 6.2 Check for errors in form submission. Return immediately if any exist.
  if (errors) return

  // 6.3 Switch the tab to output tab
  activatedTab.value = 'output'

  // 6.4 Call the hooks and send the request
  await handleDebugWorkflow(props.workflow_id, form.value, (event_response) => {
    nodeResults.value.push(event_response?.data)
  })
}
// 7.Monitor debug modal visibility
watch(
  () => props.visible,
  (newValue) => {
    if (newValue) {
      debugWorkflowError.value = ''
      nodeResults.value = []
      activatedTab.value = 'input'
      form.value = {}
    }
  },
)
</script>

<template>
  <div
    v-if="props.visible"
    class="absolute right-0 top-0 bottom-0 w-[400px] bg-white z-50 border-l overflow-scroll scrollbar-w-none p-4"
  >
    <!-- Debug panel title -->
    <div class="flex items-center justify-between mb-2">
      <!-- Left title -->
      <div class="text-base font-bold text-gray-700">Workflow Debug</div>
      <!-- Right close button -->
      <a-button
        size="mini"
        type="text"
        class="!text-gray-700"
        @click="() => emits('update:visible', false)"
      >
        <template #icon>
          <icon-close />
        </template>
      </a-button>
    </div>
    <!-- Tab panel -->
    <a-tabs v-model:active-key="activatedTab">
      <a-tab-pane key="input" title="Input">
        <!-- No input data style -->
        <a-empty v-if="inputs.length <= 0" class="my-4">
          No input data is available for this workflow.</a-empty
        >
        <!-- UI with data -->
        <a-form :model="form" layout="vertical" @submit="onSubmit">
          <!-- Input data form list -->
          <a-form-item
            v-for="(input, idx) in inputs"
            :key="idx"
            :field="input.name"
            :required="input.required"
            hide-asterisk
          >
            <template #label>
              <div class="flex items-center gap-2">
                <div class="">{{ input.name }}</div>
                <div v-if="input.required" class="text-red-700">*</div>
                <div class="text-xs text-gray-500 bg-gray-200 px-1 py-0.5 rounded flex-shrink-0">
                  {{ input.type }}
                </div>
              </div>
            </template>
            <a-input
              v-if="input.type === 'string'"
              v-model="form[input.name]"
              placeholder="Enter the reference value"
              class="!rounded-lg"
            />
            <a-input-number
              v-else-if="['int', 'float'].includes(input.type)"
              v-model="form[input.name]"
              placeholder="Enter the reference value"
              class="!rounded-lg"
            />
            <a-radio-group v-else-if="input.type === 'boolean'" v-model="form[input.name]">
              <a-radio :value="true">Yes</a-radio>
              <a-radio :value="false">No</a-radio>
            </a-radio-group>
          </a-form-item>
          <a-button
            :loading="debugWorkflowLoading"
            type="primary"
            html-type="submit"
            long
            class="rounded-lg"
          >
            <template #icon>
              <icon-play-arrow />
            </template>
            Start running
          </a-button>
        </a-form>
      </a-tab-pane>
      <a-tab-pane key="output" title="Output">
        <!-- Running state -->
        <div
          v-if="debugWorkflowLoading"
          class="flex flex-col gap-2 bg-green-100 rounded-lg border border-green-500 p-3 mb-2"
        >
          <!-- Loading state -->
          <div class="flex items-center gap-2">
            <icon-loading class="text-green-500" />
            <div class="text-green-500">Workflow running</div>
          </div>
          <!-- Node currently finished executing -->
          <div class="text-gray-500 text-xs">
            Node {{ nodeResults.slice(-1)[0]?.node_data?.title ?? '-' }} has run successfully
          </div>
        </div>
        <!-- Non-running state -->
        <div v-else class="flex flex-col gap-2">
          <!-- Run failure UI -->
          <div
            v-if="debugWorkflowError"
            class="flex flex-col gap-2 bg-red-100 p-3 rounded-lg border border-red-700"
          >
            <div class="flex items-center gap-2 text-red-500">
              <icon-exclamation-circle-fill />
              <div>Workflow execution failed</div>
            </div>
            <div class="text-xs text-gray-500">{{ debugWorkflowError }}</div>
          </div>
          <!-- Run success UI -->
          <div
            v-if="outputs"
            class="flex flex-col gap-2 bg-green-100 p-3 rounded-lg border border-green-500"
          >
            <!-- Status statistics -->
            <div class="flex items-center gap-2 text-green-500">
              <icon-check-circle-fill />
              <div class="">Run successfully</div>
            </div>
            <!-- Data statistics -->
            <div class="flex items-center gap-2 text-xs">
              <div class="flex-1 flex flex-col gap-2">
                <div class="text-gray-500">Total Consumption</div>
                <div class="text-gray-700">500 Tokens</div>
              </div>
              <div class="flex-1 flex flex-col gap-2">
                <div class="text-gray-500">Total Latency</div>
                <div class="text-gray-700">{{ latency.toFixed(2) }}s</div>
              </div>
              <div class="flex-1 flex flex-col gap-2">
                <div class="text-gray-500">Tool Latency</div>
                <div class="text-gray-700">{{ toolLatency.toFixed(2) }}s</div>
              </div>
            </div>
          </div>
          <!-- Run results -->
          <div v-if="outputs" class="bg-gray-700 rounded-lg p-3 text-white">{{ outputs }}</div>
        </div>
        <!-- Empty data state -->
        <a-empty v-if="!debugWorkflowLoading && !outputs && !debugWorkflowError" class="my-4">
          No running and debugging results are available for this workflow.
        </a-empty>
      </a-tab-pane>
    </a-tabs>
  </div>
</template>

<style scoped></style>
