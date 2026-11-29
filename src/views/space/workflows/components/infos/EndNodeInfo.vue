<script setup lang="ts">
import { computed, ref, watch, type PropType } from 'vue'
import { type GraphNode, useVueFlow } from '@vue-flow/core'
import { cloneDeep } from 'lodash'
import { getReferencedVariables } from '@/utils/helper'
import { Message, type ValidatedError } from '@arco-design/web-vue'

// 1. Define the required data for the custom component
const props = defineProps({
  visible: { type: Boolean, required: true, default: false },
  node: { type: Object as PropType<GraphNode>, required: true },
  loading: { type: Boolean, required: true, default: false },
})
const emits = defineEmits(['update:visible', 'updateNode'])
const { nodes, edges } = useVueFlow()
const form = ref<Record<string, any>>({})
const variableTypes = [
  { label: 'Reference', value: 'ref' },
  { label: 'STRING', value: 'string' },
  { label: 'INT', value: 'int' },
  { label: 'FLOAT', value: 'float' },
  { label: 'BOOLEAN', value: 'boolean' },
]

// 2. Define the output variable reference options
const outputRefOptions = computed(() => {
  return getReferencedVariables(cloneDeep(nodes.value), cloneDeep(edges.value), props.node.id)
})

// 3. Define the function for adding a form field
const addFormField = () => {
  form.value?.outputs.push({ name: '', type: 'string', content: '', ref: '' })
  Message.success('New output field added successfully')
}

// 4. Define the function for removing a form field
const removeFormField = (idx: number) => {
  form.value?.outputs?.splice(idx, 1)
}

// 5. Define the form submission function
const onSubmit = async ({ errors }: { errors: Record<string, ValidatedError> | undefined }) => {
  // 5.1 Check whether the form has errors; if errors occur, end directly
  if (errors) return

  // 5.2 Deep-copy the form data content
  const cloneOutputs = cloneDeep(form.value.outputs)

  emits('updateNode', {
    id: props.node.id,
    title: form.value.title,
    description: form.value.description,
    outputs: cloneOutputs.map((output: any) => {
      return {
        name: output.name,
        description: '',
        required: true,
        type: output.type === 'ref' ? 'string' : output.type,
        value: {
          type: output.type === 'ref' ? 'ref' : 'literal',
          content:
            output.type === 'ref'
              ? {
                  ref_node_id: output.ref.split('/', 2)[0] || '',
                  ref_var_name: output.ref.split('/', 2)[1] || '',
                }
              : output.content,
        },
        meta: {},
      }
    }),
  })
}

// 6. Listen to the data and map it to the form model
watch(
  () => props.node,
  (newNode) => {
    const cloneOutputs = cloneDeep(newNode.data.outputs)
    form.value = {
      id: newNode.id,
      type: newNode.type,
      title: newNode.data.title,
      description: newNode.data.description,
      outputs: cloneOutputs.map((output: any) => {
        // 6.1 Calculate the referenced variable value information
        const ref =
          output.value.type === 'ref'
            ? `${output.value.content.ref_node_id}/${output.value.content.ref_var_name}`
            : ''
        // 6.2 Check whether the referenced variable value information exists
        let refExists = false
        if (output.value.type === 'ref') {
          for (const outputRefOption of outputRefOptions.value) {
            for (const option of outputRefOption.options) {
              if (option.value === ref) {
                refExists = true
                break
              }
            }
          }
        }
        return {
          name: output.name, // Variable name
          type: output.value.type === 'literal' ? output.type : 'ref', // Data type (covering ref/string/int/float/boolean
          content: output.value.type === 'literal' ? output.value.content : '', // Variable value content
          ref: output.value.type === 'ref' && refExists ? ref : '', // Variable reference information, storing the referenced node id + referenced variable name
        }
      }),
    }
  },
  { immediate: true },
)
</script>

<template>
  <div
    v-if="props.visible"
    id="end-node-info"
    class="absolute top-0 right-0 bottom-0 w-[450px] border-l z-50 bg-white overflow-scroll scrollbar-w-none p-3"
  >
    <!-- Top title information -->
    <div class="flex items-center justify-between gap-3 mb-2">
      <!-- Left title -->
      <div class="flex items-center gap-1 flex-1">
        <a-avatar :size="30" shape="square" class="bg-red-700 rounded-lg flex-shrink-0">
          <icon-filter />
        </a-avatar>
        <a-input
          v-model:model-value="form.title"
          placeholder="Please input the title"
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
    <!-- Description information -->
    <a-textarea
      :auto-size="{ minRows: 3, maxRows: 5 }"
      v-model="form.description"
      class="rounded-lg text-gray-700 !text-xs"
      placeholder="Input description..."
    />
    <!-- Divider -->
    <a-divider class="my-2" />
    <!-- Form information -->
    <a-form size="mini" :model="form" layout="vertical" @submit="onSubmit">
      <!-- Output parameters -->
      <div class="flex flex-col gap-2">
        <!-- Title & action buttons -->
        <div class="flex items-center justify-between">
          <!-- Left title -->
          <div class="flex items-center gap-2 text-gray-700 font-semibold">
            <div class="">Output Parameters</div>
            <a-tooltip content="The final output after the component finishes running.">
              <icon-question-circle />
            </a-tooltip>
          </div>
          <!-- Right add field button -->
          <a-button type="text" size="mini" class="!text-gray-700" @click="() => addFormField()">
            <template #icon>
              <icon-plus />
            </template>
          </a-button>
        </div>
        <!-- Field names -->
        <div class="flex items-center gap-1 text-xs text-gray-500 mb-2">
          <div class="w-[20%]">Parameter Name</div>
          <div class="w-[25%]">Type</div>
          <div class="w-[47%]">Value</div>
          <div class="w-[8%]"></div>
        </div>
        <!-- Loop through the field list -->
        <div v-for="(output, idx) in form?.outputs" :key="idx" class="flex items-center gap-1">
          <div class="w-[20%] flex-shrink-0">
            <a-input v-model="output.name" size="mini" placeholder="Please input the parameter name" class="!px-2" />
          </div>
          <div class="w-[25%] flex-shrink-0">
            <a-select size="mini" v-model="output.type" class="px-2" :options="variableTypes" />
          </div>
          <div class="w-[47%] flex-shrink-0 flex items-center gap-1">
            <a-input
              v-if="output.type !== 'ref'"
              size="mini"
              v-model="output.content"
              placeholder="Please input the parameter value"
            />
            <a-select
              v-else
              placeholder="Please select the reference variable"
              size="mini"
              tag-nowrap
              v-model="output.ref"
              :options="outputRefOptions"
            />
          </div>
          <div class="w-[8%] text-right">
            <icon-minus-circle
              class="text-gray-500 hover:text-gray-700 cursor-pointer flex-shrink-0"
              @click="() => removeFormField(Number(idx))"
            />
          </div>
        </div>
        <!-- Empty data state -->
        <a-empty v-if="form?.outputs.length <= 0" class="my-4">No output data is available for this node.</a-empty>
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
  </div>
</template>

<style>
#end-node-info {
  .arco-select-option-content {
    font-size: 12px !important;
  }
}
</style>
