<script setup lang="ts">
import { ref, watch } from 'vue'
import { type Form, type ValidatedError } from '@arco-design/web-vue'
import { useCreateWorkflow, useGetWorkflow, useUpdateWorkflow } from '@/hooks/use-workflow'
import { uploadImage } from '@/services/upload-file'

// 1. Define the data required for the custom component
const props = defineProps({
  workflow_id: { type: String, default: '', required: false },
  visible: { type: Boolean, required: true },
  callback: { type: Function, required: false },
})
const emits = defineEmits(['update:visible', 'update:workflow_id'])
const { loading: createWorkflowLoading, handleCreateWorkflow } = useCreateWorkflow()
const { loading: updateWorkflowLoading, handleUpdateWorkflow } = useUpdateWorkflow()
const { workflow, loadWorkflow } = useGetWorkflow()
const defaultForm = {
  fileList: [] as any,
  icon: '',
  name: '',
  tool_call_name: '',
  description: '',
}
const form = ref({ ...defaultForm })
const formRef = ref<InstanceType<typeof Form>>()

// 2. Define the function to hide the modal
const hideModal = () => emits('update:visible', false)

// 3. Define the form submit function
const saveWorkflow = async ({ errors }: { errors: Record<string, ValidatedError> | undefined }) => {
  // 3.1 Check whether the form has errors
  if (errors) return

  // 3.2 Determine whether it is an update or create operation, and call the corresponding API
  if (props.workflow_id) {
    await handleUpdateWorkflow(props.workflow_id, form.value)
  } else {
    await handleCreateWorkflow(form.value)
  }

  // 3.3 Complete the save operation, hide the modal and call the callback function
  emits('update:visible', false)
  props.callback && props.callback()
}

// 4. Watch the modal visibility changes
watch(
  () => props.visible,
  async (newValue) => {
    // 4.1 Clear the form validation info
    formRef.value?.resetFields()

    // 4.2 Determine whether the modal is opening or closing
    if (newValue) {
      // 4.3 When opening the modal, check whether it is an update or create operation
      if (props.workflow_id) {
        // 4.4 Call the API to get workflow details
        await loadWorkflow(props.workflow_id)

        // 4.5 Update the form data
        form.value = {
          fileList: [{ uid: '1', name: 'App icon', url: String(workflow.value?.icon) }],
          icon: String(workflow.value?.icon),
          name: String(workflow.value?.name),
          tool_call_name: String(workflow.value?.tool_call_name),
          description: String(workflow.value?.description),
        }
      }
    } else {
      // 4.6 When closing the modal, clear the form data
      form.value = defaultForm
      formRef.value?.resetFields()
      emits('update:workflow_id', '')
    }
  },
)
</script>

<template>
  <a-modal
    :width="520"
    :visible="props.visible"
    hide-title
    :footer="false"
    modal-class="rounded-xl"
    @cancel="hideModal"
  >
    <!-- Top title -->
    <div class="flex items-center justify-between">
      <div class="text-lg font-bold text-gray-700">
        {{ props.workflow_id === '' ? 'Create Workflow' : 'Edit Workflow' }}
      </div>
      <a-button type="text" class="!text-gray-700" size="small" @click="hideModal">
        <template #icon>
          <icon-close />
        </template>
      </a-button>
    </div>
    <!-- Middle form -->
    <div class="pt-6">
      <a-form ref="formRef" :model="form" layout="vertical" @submit="saveWorkflow">
        <a-form-item
          field="fileList"
          hide-label
          :rules="[{ required: true, message: 'The icon of workflow shoud not be empty' }]"
        >
          <a-upload
            :limit="1"
            list-type="picture-card"
            accept="image/png, image/jpeg"
            class="!w-auto mx-auto"
            v-model:file-list="form.fileList"
            image-preview
            :custom-request="
              (option) => {
                // 1. Extract data from option
                const { fileItem, onSuccess, onError } = option

                // 2. Complete the upload using a regular async function
                const uploadTask = async () => {
                  try {
                    const resp = await uploadImage(fileItem.file as File)
                    form.icon = resp.data.image_url
                    onSuccess(resp)
                  } catch (error) {
                    onError(error)
                  }
                }
                uploadTask()

                return { abort: () => {} }
              }
            "
            :on-before-remove="
              async () => {
                form.icon = ''
                return true
              }
            "
          />
        </a-form-item>
        <a-form-item
          field="name"
          label="workflow name"
          asterisk-position="end"
          :rules="[{ required: true, message: 'The name of workflow should not be empty' }]"
        >
          <a-input
            show-word-limit
            :max-length="50"
            v-model:model-value="form.name"
            placeholder="Please input the name of workflow"
          />
        </a-form-item>
        <a-form-item
          field="tool_call_name"
          label="english name"
          asterisk-position="end"
          :rules="[{ required: true, message: 'English name should not be empty' }]"
        >
          <a-input
            show-word-limit
            :max-length="50"
            v-model:model-value="form.tool_call_name"
            placeholder="The English name will be used for recognition and invocation by the large model."
          />
        </a-form-item>
        <a-form-item
          field="description"
          label="workflow description"
          asterisk-position="end"
          :rules="[{ required: true, message: 'The description of workflow should not be empty' }]"
        >
          <a-textarea
            v-model:model-value="form.description"
            :auto-size="{ minRows: 8, maxRows: 8 }"
            :max-length="1024"
            show-word-limit
            placeholder="Please input the description of the workflow，so that the LLM can accurately identify the purpose of the workflow"
          />
        </a-form-item>
        <!-- Bottom buttons -->
        <div class="flex items-center justify-between">
          <div class=""></div>
          <a-space :size="16">
            <a-button class="rounded-lg" @click="hideModal">Cancel</a-button>
            <a-button
              :loading="createWorkflowLoading || updateWorkflowLoading"
              type="primary"
              html-type="submit"
              class="rounded-lg"
            >
              Save
            </a-button>
          </a-space>
        </div>
      </a-form>
    </div>
  </a-modal>
</template>

<style scoped></style>
