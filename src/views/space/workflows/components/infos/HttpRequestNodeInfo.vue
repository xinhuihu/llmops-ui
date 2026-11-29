<script setup lang="ts">
import { computed, ref, watch, type PropType } from 'vue'
import { type GraphNode, useVueFlow } from '@vue-flow/core'
import { cloneDeep } from 'lodash'
import { getReferencedVariables } from '@/utils/helper'
import { Message, type ValidatedError } from '@arco-design/web-vue'

// 1. Define the data required for the custom component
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

// 2. Define the input variable reference options
const inputRefOptions = computed(() => {
  return getReferencedVariables(cloneDeep(nodes.value), cloneDeep(edges.value), props.node.id)
})

// 2. Define the function to add a form field
const addFormInputField = (meta_type: string) => {
  if (meta_type === 'query') {
    form.value?.paramsInputs.push({ name: '', type: 'string', content: '', ref: '', meta_type })
  } else if (meta_type === 'header') {
    form.value?.headersInputs.push({ name: '', type: 'string', content: '', ref: '', meta_type })
  } else if (meta_type === 'request_body') {
    form.value?.bodyInputs.push({ name: '', type: 'string', content: '', ref: '', meta_type })
  }
  Message.success('Input field added successfully')
}

// 3. Define the function to remove a form field
const removeFormInputField = (meta_type: string, idx: number) => {
  if (meta_type === 'query') {
    form.value?.paramsInputs.splice(idx, 1)
  } else if (meta_type === 'header') {
    form.value?.headersInputs.splice(idx, 1)
  } else if (meta_type === 'request_body') {
    form.value?.bodyInputs.splice(idx, 1)
  }
}

// 4. Define the form submit function
const onSubmit = async ({ errors }: { errors: Record<string, ValidatedError> | undefined }) => {
  // 4.1 Check whether the form has errors; if so, return directly
  if (errors) return

  // 4.2 Deep-copy the form data
  const cloneInputs = [
    ...cloneDeep(form.value.headersInputs),
    ...cloneDeep(form.value.paramsInputs),
    ...cloneDeep(form.value.bodyInputs),
  ]

  // 4.3 Validation passed; trigger data update via event
  emits('updateNode', {
    id: props.node.id,
    title: form.value.title,
    description: form.value.description,
    method: form.value.method,
    url: form.value.url,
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
        meta: {
          type: input.meta_type,
        },
      }
    }),
    outputs: cloneDeep(form.value.outputs),
  })
}

// 5. Watch the data and map it onto the form model
watch(
  () => props.node,
  (newNode) => {
    const cloneInputs = cloneDeep(newNode.data.inputs).map((input: any) => {
      // 5.1 Compute the referenced variable value info
      const ref =
        input.value.type === 'ref'
          ? `${input.value.content.ref_node_id}/${input.value.content.ref_var_name}`
          : ''
      // 5.2 Determine whether the referenced variable value info exists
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
        meta_type: input.meta.type,
      }
    })

    form.value = {
      id: newNode.id,
      type: newNode.type,
      title: newNode.data.title,
      description: newNode.data.description,
      method: newNode.data.method,
      url: newNode.data.url,
      paramsInputs: cloneInputs.filter((input: any) => input.meta_type === 'query'),
      headersInputs: cloneInputs.filter((input: any) => input.meta_type === 'header'),
      bodyInputs: cloneInputs.filter((input: any) => input.meta_type === 'request_body'),
      outputs: [
        { name: 'status_code', type: 'int', value: { type: 'generated', content: 0 } },
        { name: 'text', type: 'string', value: { type: 'generated', content: '' } },
      ],
    }
  },
  { immediate: true },
)
</script>

<template>
  <div
    v-if="props.visible"
    id="http-request-node-info"
    class="absolute top-0 right-0 bottom-0 w-[450px] border-l z-50 bg-white overflow-scroll scrollbar-w-none p-3"
  >
    <!-- Top title info -->
    <div class="flex items-center justify-between gap-3 mb-2">
      <!-- Left title -->
      <div class="flex items-center gap-1 flex-1">
        <a-avatar :size="30" shape="square" class="bg-rose-500 rounded-lg flex-shrink-0">
          <icon-link />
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
      <!-- Basic request info -->
      <div class="flex flex-col gap-2">
        <!-- Title & action button -->
        <div class="flex items-center justify-between">
          <!-- Title -->
          <div class="flex items-center gap-2 text-gray-700 font-semibold">
            <div class="">Basic info</div>
            <a-tooltip content="Configure the request method and base URL">
              <icon-question-circle />
            </a-tooltip>
          </div>
        </div>
        <!-- Field info -->
        <div class="flex items-center gap-2">
          <div class="w-[25%] flex-shrink-0">
            <a-select
              v-model="form.method"
              size="mini"
              default-value="get"
              :options="[
                { label: 'GET', value: 'get' },
                { label: 'POST', value: 'post' },
                { label: 'PUT', value: 'put' },
                { label: 'PATCH', value: 'patch' },
                { label: 'DELETE', value: 'delete' },
                { label: 'HEAD', value: 'head' },
                { label: 'OPTIONS', value: 'options' },
              ]"
              placeholder="Select request method"
              class="px-2"
            />
          </div>
          <div class="w-[75%] flex-shrink-0">
            <a-input v-model="form.url" size="mini" placeholder="Enter request URL" />
          </div>
        </div>
      </div>
      <a-divider class="my-4" />
      <!-- HEADERS parameters -->
      <div class="flex flex-col gap-2">
        <!-- Title & action button -->
        <div class="flex items-center justify-between">
          <!-- Left title -->
          <div class="flex items-center gap-2 text-gray-700 font-semibold">
            <div class="">HEADERS parameters</div>
            <a-tooltip content="Parameters added to the request headers">
              <icon-question-circle />
            </a-tooltip>
          </div>
          <!-- Right add-field button -->
          <a-button
            type="text"
            size="mini"
            class="!text-gray-700"
            @click="() => addFormInputField('header')"
          >
            <template #icon>
              <icon-plus />
            </template>
          </a-button>
        </div>
        <!-- Field name -->
        <div class="flex items-center gap-1 text-xs text-gray-500 mb-2">
          <div class="w-[20%]">Parameter name</div>
          <div class="w-[25%]">Type</div>
          <div class="w-[47%]">Value</div>
          <div class="w-[8%]"></div>
        </div>
        <div v-for="(input, idx) in form?.headersInputs" :key="idx" class="flex items-center gap-1">
          <div class="w-[20%] flex-shrink-0">
            <a-input v-model="input.name" size="mini" placeholder="Enter parameter name" class="!px-2" />
          </div>
          <div class="w-[25%] flex-shrink-0">
            <a-select size="mini" v-model="input.type" class="px-2" :options="variableTypes" />
          </div>
          <div class="w-[47%] flex-shrink-0 flex items-center gap-1">
            <a-input
              v-if="input.type !== 'ref'"
              size="mini"
              v-model="input.content"
              placeholder="Enter parameter value"
            />
            <a-select
              v-else
              placeholder="Select referenced variable"
              size="mini"
              tag-nowrap
              v-model="input.ref"
              :options="inputRefOptions"
            />
          </div>
          <div class="w-[8%] text-right">
            <icon-minus-circle
              class="text-gray-500 hover:text-gray-700 cursor-pointer flex-shrink-0"
              @click="() => removeFormInputField('header', Number(idx))"
            />
          </div>
        </div>
        <!-- Empty state -->
        <a-empty v-if="form?.headersInputs.length <= 0" class="my-4">This node has no HEADERS parameters</a-empty>
      </div>
      <a-divider class="my-4" />
      <!-- PARAMS parameters -->
      <div class="flex flex-col gap-2">
        <!-- Title & action button -->
        <div class="flex items-center justify-between">
          <!-- Left title -->
          <div class="flex items-center gap-2 text-gray-700 font-semibold">
            <div class="">PARAMS parameters</div>
            <a-tooltip content="Parameters added to the URL query string">
              <icon-question-circle />
            </a-tooltip>
          </div>
          <!-- Right add-field button -->
          <a-button
            type="text"
            size="mini"
            class="!text-gray-700"
            @click="() => addFormInputField('query')"
          >
            <template #icon>
              <icon-plus />
            </template>
          </a-button>
        </div>
        <!-- Field name -->
        <div class="flex items-center gap-1 text-xs text-gray-500 mb-2">
          <div class="w-[20%]">Parameter name</div>
          <div class="w-[25%]">Type</div>
          <div class="w-[47%]">Value</div>
          <div class="w-[8%]"></div>
        </div>
        <!-- Loop through the field list -->
        <div v-for="(input, idx) in form?.paramsInputs" :key="idx" class="flex items-center gap-1">
          <div class="w-[20%] flex-shrink-0">
            <a-input v-model="input.name" size="mini" placeholder="Enter parameter name" class="!px-2" />
          </div>
          <div class="w-[25%] flex-shrink-0">
            <a-select size="mini" v-model="input.type" class="px-2" :options="variableTypes" />
          </div>
          <div class="w-[47%] flex-shrink-0 flex items-center gap-1">
            <a-input
              v-if="input.type !== 'ref'"
              size="mini"
              v-model="input.content"
              placeholder="Enter parameter value"
            />
            <a-select
              v-else
              placeholder="Select referenced variable"
              size="mini"
              tag-nowrap
              v-model="input.ref"
              :options="inputRefOptions"
            />
          </div>
          <div class="w-[8%] text-right">
            <icon-minus-circle
              class="text-gray-500 hover:text-gray-700 cursor-pointer flex-shrink-0"
              @click="() => removeFormInputField('query', Number(idx))"
            />
          </div>
        </div>
        <!-- Empty state -->
        <a-empty v-if="form?.paramsInputs.length <= 0" class="my-4">This node has no PARAMS parameters</a-empty>
      </div>
      <a-divider class="my-4" />
      <!-- BODY parameters -->
      <div class="flex flex-col gap-2">
        <!-- Title & action button -->
        <div class="flex items-center justify-between">
          <!-- Left title -->
          <div class="flex items-center gap-2 text-gray-700 font-semibold">
            <div class="">BODY parameters</div>
            <a-tooltip content="Parameters added to the request body">
              <icon-question-circle />
            </a-tooltip>
          </div>
          <!-- Right add-field button -->
          <a-button
            type="text"
            size="mini"
            class="!text-gray-700"
            @click="() => addFormInputField('request_body')"
          >
            <template #icon>
              <icon-plus />
            </template>
          </a-button>
        </div>
        <!-- Field name -->
        <div class="flex items-center gap-1 text-xs text-gray-500 mb-2">
          <div class="w-[20%]">Parameter name</div>
          <div class="w-[25%]">Type</div>
          <div class="w-[47%]">Value</div>
          <div class="w-[8%]"></div>
        </div>
        <div v-for="(input, idx) in form?.bodyInputs" :key="idx" class="flex items-center gap-1">
          <div class="w-[20%] flex-shrink-0">
            <a-input v-model="input.name" size="mini" placeholder="Enter parameter name" class="!px-2" />
          </div>
          <div class="w-[25%] flex-shrink-0">
            <a-select size="mini" v-model="input.type" class="px-2" :options="variableTypes" />
          </div>
          <div class="w-[47%] flex-shrink-0 flex items-center gap-1">
            <a-input
              v-if="input.type !== 'ref'"
              size="mini"
              v-model="input.content"
              placeholder="Enter parameter value"
            />
            <a-select
              v-else
              placeholder="Select referenced variable"
              size="mini"
              tag-nowrap
              v-model="input.ref"
              :options="inputRefOptions"
            />
          </div>
          <div class="w-[8%] text-right">
            <icon-minus-circle
              class="text-gray-500 hover:text-gray-700 cursor-pointer flex-shrink-0"
              @click="() => removeFormInputField('request_body', Number(idx))"
            />
          </div>
        </div>
        <!-- Empty state -->
        <a-empty v-if="form?.bodyInputs.length <= 0" class="my-4">This node has no BODY parameters</a-empty>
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
  </div>
</template>

<style scoped></style>
