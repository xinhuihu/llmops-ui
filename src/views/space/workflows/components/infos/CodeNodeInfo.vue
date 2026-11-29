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

// 2. Define the input variable reference options
const inputRefOptions = computed(() => {
  return getReferencedVariables(cloneDeep(nodes.value), cloneDeep(edges.value), props.node.id)
})

// 2. Define the function for adding a form field
const addFormInputField = () => {
  form.value?.inputs.push({ name: '', type: 'string', content: '', ref: '' })
  Message.success('New input field added successfully')
}

// 3. Define the function for removing a form field
const removeFormInputField = (idx: number) => {
  form.value?.inputs?.splice(idx, 1)
}

// 4. Define the function for adding an output variable to the form
const addFormOutputField = () => {
  form.value?.outputs.push({
    name: '',
    description: '',
    required: true,
    type: 'string',
    value: {
      type: 'generated',
      content: '',
    },
    meta: {},
  })
  Message.success('New output field added successfully')
}

// 5. Define the function for removing an output variable from the form
const removeFormOutputField = (idx: number) => {
  form.value?.outputs.splice(idx, 1)
}

// 4. Define the form submission function
const onSubmit = async ({ errors }: { errors: Record<string, ValidatedError> | undefined }) => {
  // 4.1 Check whether the form has errors; if errors occur, end directly
  if (errors) return

  // 4.2 Deep-copy the form data content
  const cloneInputs = cloneDeep(form.value.inputs)

  // 4.3 Data validation passed; trigger the data update through an event
  emits('updateNode', {
    id: props.node.id,
    title: form.value.title,
    description: form.value.description,
    code: form.value.code,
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

// 5. Listen to the data and map it to the form model
watch(
  () => props.node,
  (newNode) => {
    const cloneInputs = cloneDeep(newNode.data.inputs)
    form.value = {
      id: newNode.id,
      type: newNode.type,
      title: newNode.data.title,
      description: newNode.data.description,
      code: newNode.data.code,
      inputs: cloneInputs.map((input: any) => {
        // 5.1 Calculate the referenced variable value information
        const ref =
          input.value.type === 'ref'
            ? `${input.value.content.ref_node_id}/${input.value.content.ref_var_name}`
            : ''
        // 5.2 Check whether the referenced variable value information exists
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
          type: input.value.type === 'literal' ? input.type : 'ref', // Data type (covering ref/string/int/float/boolean
          content: input.value.type === 'literal' ? input.value.content : '', // Variable value content
          ref: input.value.type === 'ref' && refExists ? ref : '', // Variable reference information, storing the referenced node id + referenced variable name
        }
      }),
      outputs: cloneDeep(newNode.data.outputs),
    }
  },
  { immediate: true },
)
</script>

<template>
  <div
    v-if="props.visible"
    id="code-node-info"
    class="absolute top-0 right-0 bottom-0 w-[450px] border-l z-50 bg-white overflow-scroll scrollbar-w-none p-3"
  >
    <!-- Top title information -->
    <div class="flex items-center justify-between gap-3 mb-2">
      <!-- Left title -->
      <div class="flex items-center gap-1 flex-1">
        <a-avatar :size="30" shape="square" class="bg-cyan-500 rounded-lg flex-shrink-0">
          <icon-code />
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
      <!-- Input parameters -->
      <div class="flex flex-col gap-2">
        <!-- Title & action buttons -->
        <div class="flex items-center justify-between">
          <!-- Left title -->
          <div class="flex items-center gap-2 text-gray-700 font-semibold">
            <div class="">Input Parameters</div>
            <a-tooltip content="Input variables for code execution. The code can directly reference the variables added here.">
              <icon-question-circle />
            </a-tooltip>
          </div>
          <!-- Right add field button -->
          <a-button
            type="text"
            size="mini"
            class="!text-gray-700"
            @click="() => addFormInputField()"
          >
            <template #icon>
              <icon-plus />
            </template>
          </a-button>
        </div>
        <!-- Field names -->
        <div class="flex items-center gap-1 text-xs text-gray-500 mb-2">
          <div class="w-[20%]">Parameter name</div>
          <div class="w-[25%]">Type</div>
          <div class="w-[47%]">Value</div>
          <div class="w-[8%]"></div>
        </div>
        <!-- Loop through the field list -->
        <div v-for="(input, idx) in form?.inputs" :key="idx" class="flex items-center gap-1">
          <div class="w-[20%] flex-shrink-0">
            <a-input v-model="input.name" size="mini" placeholder="Please input the parameter name" class="!px-2" />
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
          <div class="w-[47%] flex-shrink-0 flex items-center gap-1">
            <a-input
              v-if="input.type !== 'ref'"
              size="mini"
              v-model="input.content"
              placeholder="Please input the parameter value"
            />
            <a-select
              v-else
              placeholder="Please select the reference variable"
              size="mini"
              tag-nowrap
              v-model="input.ref"
              :options="inputRefOptions"
            />
          </div>
          <div class="w-[8%] text-right">
            <icon-minus-circle
              class="text-gray-500 hover:text-gray-700 cursor-pointer flex-shrink-0"
              @click="() => removeFormInputField(Number(idx))"
            />
          </div>
        </div>
        <!-- Empty data state -->
        <a-empty v-if="form?.inputs.length <= 0" class="my-4">No input data is available for this node.</a-empty>
      </div>
      <a-divider class="my-4" />
      <!-- Code -->
      <div class="flex flex-col gap-2">
        <!-- Title & action buttons -->
        <div class="flex items-center justify-between">
          <!-- Left title -->
          <div class="flex items-center gap-2 text-gray-700 font-semibold">
            <div class="">Code</div>
            <a-tooltip content="Source code to be executed on the backend. The function name is main, and the parameter is fixed to params.">
              <icon-question-circle />
            </a-tooltip>
          </div>
        </div>
        <a-form-item field="code" hide-label hide-asterisk required>
          <a-textarea
            :auto-size="{ minRows: 5, maxRows: 10 }"
            v-model="form.code"
            placeholder="Use the variables from the input parameters to build the function. Output the result by returning an object."
            class="!bg-gray-700 hover:!bg-gray-800 text-white rounded-lg"
          />
        </a-form-item>
      </div>
      <a-divider class="my-4" />
      <!-- Output parameters -->
      <div class="flex flex-col gap-2">
        <!-- Title & action buttons -->
        <div class="flex items-center justify-between">
          <!-- Left title -->
          <div class="flex items-center gap-2 text-gray-700 font-semibold">
            <div class="">Output Parameters</div>
            <a-tooltip
              content="Output variables after the code runs. The variable names and types here must match the result returned in the code."
            >
              <icon-question-circle />
            </a-tooltip>
          </div>
          <!-- Right add field button -->
          <a-button
            type="text"
            size="mini"
            class="!text-gray-700"
            @click="() => addFormOutputField()"
          >
            <template #icon>
              <icon-plus />
            </template>
          </a-button>
        </div>
        <!-- Field names -->
        <div class="flex items-center gap-1 text-xs text-gray-500 mb-2">
          <div class="w-[46%]">Parameter Name</div>
          <div class="w-[46%]">Type</div>
          <div class="w-[8%]"></div>
        </div>
        <!-- Loop through the field list -->
        <div v-for="(output, idx) in form?.outputs" :key="idx" class="flex items-center gap-1">
          <div class="w-[46%] flex-shrink-0">
            <a-input v-model="output.name" size="mini" placeholder="Please input the parameter name" class="!px-2" />
          </div>
          <div class="w-[46%] flex-shrink-0">
            <a-select
              size="mini"
              v-model="output.type"
              class="px-2"
              :options="[
                { label: 'STRING', value: 'string' },
                { label: 'INT', value: 'int' },
                { label: 'FLOAT', value: 'float' },
                { label: 'BOOLEAN', value: 'boolean' },
              ]"
            />
          </div>
          <div class="w-[8%] text-right">
            <icon-minus-circle
              class="text-gray-500 hover:text-gray-700 cursor-pointer flex-shrink-0"
              @click="() => removeFormOutputField(Number(idx))"
            />
          </div>
        </div>
        <!-- Empty data state -->
        <a-empty v-if="form?.outputs?.length <= 0" class="my-4">No output data is available for this node.</a-empty>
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
#code-node-info {
  .arco-select-option-content {
    font-size: 12px !important;
  }
}
</style>
