<script setup lang="ts">
import {
  DELETE_DATASET_STEP_TOTAL,
  useCreateOrUpdateDataset,
  useDeleteDataset,
  useGetDatasetsWithPage,
} from '@/hooks/use-dataset'
import { getDataset } from '@/services/datasets'
import { uploadImage } from '@/services/upload-file'
import { useAccountStore } from '@/stores/account'
import moment from 'moment'
import type { ValidatedError } from '@arco-design/web-vue'

let updateDatasetID = ''
const accountStore = useAccountStore()
const props = defineProps({
  createType: {
    type: String,
    required: true,
  },
})
const emits = defineEmits(['update-create-type'])
const { loading, datasets, paginator, loadDatasets } = useGetDatasetsWithPage()
const {
  loading: submitLoading,
  form,
  formRef,
  saveDataset,
  showUpdateModal,
  updateShowUpdateModal,
} = useCreateOrUpdateDataset()
const { handleDelete, retryDelete, deletingTasks } = useDeleteDataset()

// Custom request for processing uploaded files
const handleCustomRequest: any = async (option: any) => {
  const { fileItem, onSuccess } = option
  const resp = await uploadImage(fileItem.file)
  form.icon = resp.data.image_url
  onSuccess(resp)
}

// Hook before file removal
const handleBeforeRemove: any = () => {
  form.icon = ''
  return true
}

// Scroll‑based Data Pagination Processor
const handleScroll = async (event: UIEvent) => {
  // 1.Get the scroll distance, the maximum scrollable distance, and the height of the client/browser window
  const { scrollTop, scrollHeight, clientHeight } = event.target as HTMLElement

  // 2.Determine whether it has scrolled to the bottom
  if (scrollTop + clientHeight >= scrollHeight - 10) {
    if (loading.value) {
      return
    }
    await loadDatasets()
  }
}

// Edit Knowledge Base Processor
const handleUpdate = (dataset_id: string) => {
  updateShowUpdateModal(true, async () => {
    // 1.Call the API to obtain knowledge base details
    const resp = await getDataset(dataset_id)
    const data = resp.data
    updateDatasetID = dataset_id

    // 2.Update form data
    formRef.value?.resetFields()
    form.fileList = [{ uid: '1', name: '知识库图标', url: data.icon }]
    form.icon = data.icon
    form.name = data.name
    form.description = data.description
  })
}

// Dismiss the modal window
const handleCancel = () => {
  updateShowUpdateModal(false, async () => {
    // 1.Reset all form data
    updateDatasetID = ''
    formRef.value?.resetFields()

    // 2.Hide form modal
    emits('update-create-type', '')
  })
}

// Submit Modal
const handleSubmit = async ({ errors }: { errors: Record<string, ValidatedError> | undefined }) => {
  // 1.Throw directly if an error occurs
  if (errors) return

  // 2.Call the knowledge base-saving service
  await saveDataset(updateDatasetID)

  // 3.Close the modal window and refresh the data
  handleCancel()
  await loadDatasets(true)
}
</script>

<template>
  <a-spin
    :loading="loading"
    class="block h-full w-full scrollbar-w-none overflow-scroll"
    @scroll="handleScroll"
  >
    <!-- Bottom Knowledge Base List -->
    <a-row :gutter="[20, 20]" class="flex-1">
      <!-- UI state with data -->
      <a-col v-for="dataset in datasets" :key="dataset.id" :span="6">
        <div class="relative">
          <a-card hoverable class="h-full cursor-pointer rounded-lg">
            <!-- Top Knowledge Base Name -->
            <div class="flex items-center gap-3 mb-3">
              <!-- Icon on the left -->
              <a-avatar :size="40" shape="square" :image-url="dataset.icon" />
              <!-- Information from the knowledge base on the right -->
              <div class="flex flex-1 justify-between">
                <div class="flex flex-col">
                  <router-link
                    :to="{
                      name: 'space-datasets-documents-list',
                      params: { dataset_id: dataset.id },
                    }"
                    class="text-base text-gray-900 font-bold line-clamp-1 break-all"
                    >{{ dataset.name }}
                  </router-link>
                  <div class="text-xs text-gray-500 line-clamp-1">
                    {{ dataset.document_count }} doc ·
                    {{ Math.round(dataset.character_count / 1000) }}k characters ·
                    {{ dataset.related_app_count }} Associated agent
                  </div>
                </div>
                <!-- Operation button -->
                <a-dropdown position="br">
                  <a-button type="text" size="small" class="rounded-lg !text-gray-700">
                    <template #icon>
                      <icon-more />
                    </template>
                  </a-button>
                  <template #content>
                    <a-doption @click="() => handleUpdate(dataset.id)">Setting</a-doption>
                    <a-doption
                      class="!text-red-500"
                      @click="() => handleDelete(dataset.id, async () => await loadDatasets(true))"
                    >
                      Delete
                    </a-doption>
                  </template>
                </a-dropdown>
              </div>
            </div>
            <!-- Knowledge base description information -->
            <div class="leading-[18px] text-gray-500 h-[72px] line-clamp-4 mb-2 break-all">
              {{ dataset.description }}
            </div>
            <!-- Knowledge base owner information -->
            <div class="flex items-center gap-1.5">
              <a-avatar :size="18" class="bg-blue-700">
                <icon-user />
              </a-avatar>
              <div class="text-xs text-gray-400">
                {{ accountStore.account.name }} · Recently Edited
                {{ moment(dataset.created_at * 1000).format('MM-DD HH:mm') }}
              </div>
            </div>
          </a-card>
          <!-- Delete progress overlay mask -->
          <div
            v-if="deletingTasks[dataset.id]"
            class="absolute inset-0 z-10 flex items-center justify-center rounded-lg bg-white/70 backdrop-blur-[2px]"
          >
            <div class="flex max-h-full w-full flex-col items-center gap-3 overflow-y-auto p-6 text-center">
              <!-- Pending / running state -->
              <template v-if="deletingTasks[dataset.id].status !== 'failed'">
                <a-spin />
                <div class="text-sm font-medium text-gray-700">Deleting…</div>
                <div class="flex flex-col items-start gap-1.5">
                  <div
                    v-for="step in deletingTasks[dataset.id].progress"
                    :key="step.key"
                    class="flex items-center gap-1.5 text-xs text-green-600"
                  >
                    <icon-check-circle-fill />
                    <span>{{ step.label }}</span>
                  </div>
                </div>
                <div class="text-xs text-gray-500">
                  {{ deletingTasks[dataset.id].progress.length }}/{{ DELETE_DATASET_STEP_TOTAL }}
                </div>
              </template>
              <!-- Failed state -->
              <template v-else>
                <icon-close-circle-fill class="text-xl text-red-500" />
                <div class="text-sm text-red-500">
                  {{ deletingTasks[dataset.id].error || 'Delete failed' }}
                </div>
                <a-button
                  type="primary"
                  size="small"
                  @click="() => retryDelete(dataset.id, async () => await loadDatasets(true))"
                >
                  Retry
                </a-button>
              </template>
            </div>
          </div>
        </div>
      </a-col>
      <!-- UI state with no data -->
      <a-col v-if="datasets.length === 0" :span="24">
        <a-empty
          description="No available knowledge base"
          class="h-[400px] flex flex-col items-center justify-center"
        />
      </a-col>
    </a-row>
    <!-- loader -->
    <a-row v-if="paginator.total_page >= 2">
      <!-- Loading data -->
      <a-col v-if="paginator.current_page <= paginator.total_page" :span="24" align="center">
        <a-space class="my-4">
          <a-spin />
          <div class="text-gray-400">Loading</div>
        </a-space>
      </a-col>
      <!-- Data loading completed -->
      <a-col v-else :span="24" align="center">
        <div class="text-gray-400 my-4">Data loading is complete</div>
      </a-col>
    </a-row>
    <!-- Create/Edit Modal Window -->
    <a-modal
      :width="520"
      :visible="props.createType === 'dataset' || showUpdateModal"
      hide-title
      :footer="false"
      modal-class="rounded-xl"
      @cancel="handleCancel"
    >
      <!-- Top Title -->
      <div class="flex items-center justify-between">
        <div class="text-lg font-bold text-gray-700">
          {{ props.createType === 'dataset' ? 'New' : 'Update' }} knowlege base
        </div>
        <a-button type="text" class="!text-gray-700" size="small" @click="handleCancel">
          <template #icon>
            <icon-close />
          </template>
        </a-button>
      </div>
      <!-- Intermediate Form -->
      <div class="pt-6">
        <a-form ref="formRef" :model="form" @submit="handleSubmit" layout="vertical">
          <a-form-item
            field="fileList"
            hide-label
            :rules="[{ required: true, message: 'The knowledge base icon cannot be empty' }]"
          >
            <a-upload
              :limit="1"
              list-type="picture-card"
              accept="image/png, image/jpeg"
              class="!w-auto mx-auto"
              v-model:file-list="form.fileList"
              image-preview
              :custom-request="handleCustomRequest"
              :on-before-remove="handleBeforeRemove"
            />
          </a-form-item>
          <a-form-item
            field="name"
            label="Knowledge Base Name"
            asterisk-position="end"
            :rules="[{ required: true, message: 'The knowledge base name cannot be empty' }]"
          >
            <a-input
              v-model="form.name"
              placeholder="Please enter the knowledge base name"
              show-word-limit
              :max-length="60"
            />
          </a-form-item>
          <a-form-item field="description" label="Knowledge Base Description" asterisk-position="end">
            <a-textarea
              v-model="form.description"
              :auto-size="{ minRows: 4, maxRows: 6 }"
              placeholder="Please enter the description of the knowledge base content"
            />
          </a-form-item>
          <!-- Bottom button -->
          <div class="flex items-center justify-between">
            <div class=""></div>
            <a-space :size="16">
              <a-button
                :loading="submitLoading"
                type="primary"
                html-type="submit"
                class="rounded-lg"
              >
                Save
              </a-button>
              <a-button class="rounded-lg" @click="handleCancel">Cancel</a-button>
            </a-space>
          </div>
        </a-form>
      </div>
    </a-modal>
  </a-spin>
</template>

<style scoped></style>
