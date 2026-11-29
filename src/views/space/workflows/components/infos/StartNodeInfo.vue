<script setup lang="ts">
import { type GraphNode } from '@vue-flow/core'
import { ref, watch, type PropType } from 'vue'
import { Message, type ValidatedError } from '@arco-design/web-vue'
import { cloneDeep } from 'lodash'

// 1. Define the required data for the custom component
const props = defineProps({
  visible: { type: Boolean, required: true, default: false },
  node: { type: Object as PropType<GraphNode>, required: true },
  loading: { type: Boolean, required: true, default: false },
})
const emits = defineEmits(['updateNode'])
const form = ref<{
  id?: string
  type?: string
  title?: string
  description?: string
  inputs: Array<{ name: string; type: string; description: string; required: boolean }>
}>({ inputs: [] })

// 2. Define the function for adding a field
const addFormInputField = () => {
  form.value?.inputs.push({ name: '', type: 'string', description: '', required: true })
  Message.success('New field add successfully')
}

// 3. Define the function for deleting a field
const removeFormInputField = (idx: number) => {
  form.value?.inputs?.splice(idx, 1)
}

// 4. Define the form submission function
const onSubmit = async ({ errors }: { errors: Record<string, ValidatedError> | undefined }) => {
  //4.1 Check whether there are errors in the form; if any errors occur, terminate directly
  if (errors) return

  // 4.2 Data verification passed, and data update is triggered by an event.
  emits('updateNode', {
    id: props.node.id,
    title: form.value.title,
    description: form.value.description,
    inputs: cloneDeep(form.value.inputs),
  })
}

// 5.Listen to the data and map it to the form model.
watch(
  () => props.node,
  (newNode) => {
    form.value = {
      id: newNode.id,
      type: newNode.type,
      title: newNode.data.title,
      description: newNode.data.description,
      inputs: [...cloneDeep(newNode.data.inputs)],
    }
  },
  { immediate: true },
)
</script>

<template>
  <div
    v-if="props.visible"
    id="start-node-info"
    class="absolute top-0 right-0 bottom-0 w-[450px] border-l z-50 bg-white overflow-scroll scrollbar-w-none p-3"
  >
    <!-- Top title information -->
    <div class="flex items-center justify-between gap-3 mb-2">
      <!-- Left title -->
      <div class="flex items-center gap-1 flex-1">
        <a-avatar :size="30" shape="square" class="bg-blue-700 rounded-lg flex-shrink-0">
          <icon-home />
        </a-avatar>
        <a-input
          v-model:model-value="form.title"
          placeholder="Please input the title"
          class="!bg-white text-gray-700 font-semibold px-2"
        />
      </div>
      <!-- Right close button -->
      <a-button type="text" size="mini" class="!text-gray700 flex-shrink-0">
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
    <!-- Input data container -->
    <div class="">
      <!-- Container header -->
      <div class="flex items-center justify-between mb-2">
        <!-- Left title -->
        <div class="flex items-center gap-2 text-gray-700 font-semibold">
          <div class="">Input Parameters</div>
          <a-tooltip
            content="Define the input parameters for the component runtime. When the large model calls this component,
            it will extract the input parameters based on this information."
          >
            <icon-question-circle />
          </a-tooltip>
        </div>
        <!-- Right add field button -->
        <a-button type="text" size="mini" class="!text-gray-700" @click="() => addFormInputField()">
          <template #icon>
            <icon-plus />
          </template>
        </a-button>
      </div>
      <!-- Input data list container -->
      <div class="flex flex-col gap-2">
        <!-- Input data form -->
        <a-form :model="form" size="mini" auto-label-width @submit="onSubmit">
          <div class="flex flex-col gap-2">
            <!-- UI with data -->
            <div v-for="(input, idx) in form.inputs" :key="idx" class="bg-gray-50 rounded-lg p-3">
              <!-- Variable title -->
              <div class="flex items-center justify-between mb-2">
                <!-- Title -->
                <div class="flex items-center gap-2 flex-1">
                  <icon-paste :size="16" />
                  <div class="text-gray-700 font-semibold line-clamp-1 break-all">
                    {{ input.name }}
                  </div>
                </div>
                <!-- Delete button -->
                <a-button
                  size="mini"
                  type="text"
                  class="!text-gray-700 flex-shrink-0"
                  @click="() => removeFormInputField(idx)"
                >
                  <template #icon>
                    <icon-close />
                  </template>
                </a-button>
              </div>
              <!-- Variable field -->
              <a-form-item
                :field="`inputs[${idx}].name`"
                label="Parameter Name"
                required
                asterisk-position="end"
              >
                <a-input
                  v-model="input.name"
                  size="small"
                  placeholder="Please enter the variable name"
                />
              </a-form-item>
              <a-form-item
                :field="`inputs[${idx}].type`"
                label="variable type"
                required
                asterisk-position="end"
              >
                <a-select size="mini" v-model="input.type">
                  <a-option value="string">STRING</a-option>
                  <a-option value="int">INT</a-option>
                  <a-option value="float">FLOAT</a-option>
                  <a-option value="boolean">BOOLEAN</a-option>
                </a-select>
              </a-form-item>
              <a-form-item
                :field="`inputs[${idx}].description`"
                label="Parameter description"
                required
                asterisk-position="end"
              >
                <a-textarea
                  :auto-size="{ minRows: 3, maxRows: 3 }"
                  v-model="input.description"
                  size="small"
                  placeholder="Please accurately describe the meaning represented by this parameter lock,
                  which will help the large model better understand the user's intent."
                />
              </a-form-item>
              <a-form-item
                :field="`inputs[${idx}].required`"
                label="Is it required"
                required
                asterisk-position="end"
              >
                <a-switch size="small" v-model="input.required" />
              </a-form-item>
            </div>
            <!-- UI with no data -->
            <a-empty v-if="form?.inputs.length <= 0" class="my-4"
              >No input data is available for this node.</a-empty
            >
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
          </div>
        </a-form>
      </div>
    </div>
  </div>
</template>

<style scoped>
#start-node-info :deep(.arco-textarea) {
  font-size: 0.75rem !important;
  line-height: 1rem !important;
}
</style>
