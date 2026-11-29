<script setup lang="ts">
import moment from 'moment/moment'
import { useRoute } from 'vue-router'
import { onMounted, ref, watch } from 'vue'
import { useAccountStore } from '@/stores/account'
import CreateOrUpdateWorkflowModal from '@/views/space/workflows/components/CreateOrUpdateWorkflowModal.vue'
import { useGetWorkflowsWithPage, useDeleteWorkflow } from '@/hooks/use-workflow'
//1.define the required data for the page
const route = useRoute()
const props = defineProps({
  createType: { type: String, default: '', required: true },
})
const emits = defineEmits(['update-create-type'])

const createOrUpdateWorkflowModalVisible = ref(false)
const updateWorkflowId = ref('')
const accountStore = useAccountStore()
const {
  loading: getWorkflowWithPageLoading,
  workflows,
  paginator,
  loadWorkflows,
} = useGetWorkflowsWithPage()
const { handleDeleteWorkflow } = useDeleteWorkflow()

// 2.Define the handler of scroll data paginator
const handleScroll = async (event: UIEvent) => {
  // 1.Get the scroll distance, maximum scrollable distance, and the height of the client/browser window
  const { scrollTop, scrollHeight, clientHeight } = event.target as HTMLElement

  // 2.Determine whether it has scrolled to the bottom
  if (scrollTop + clientHeight >= scrollHeight - 10) {
    if (getWorkflowWithPageLoading.value) return
    await loadWorkflows(String(route.query?.search_word ?? ''), '')
  }
}

//Execute after the page DOM is fully loaded
onMounted(async () => {
  // Initialize agent data
  await loadWorkflows(String(route.query?.search_word ?? ''), '', true)
})

watch(
  () => props.createType,
  (newValue) => {
    if (newValue === 'workflow') {
      updateWorkflowId.value = ''
      createOrUpdateWorkflowModalVisible.value = true
      emits('update-create-type', '')
    }
  },
)

watch(
  () => route.query?.search_word,
  async () => await loadWorkflows(String(route.query?.search_word ?? ''), '', true),
)
</script>
<template>
  <a-spin
    :loading="getWorkflowWithPageLoading"
    class="block h-full w-full scrollbar-w-none overflow-scroll"
    @scroll="handleScroll"
  >
    <!-- Bottom app list -->
    <a-row :gutter="[20, 20]" class="flex-1">
      <!-- UI state with data -->
      <a-col v-for="workflow in workflows" :key="workflow.id" :span="6">
        <a-card hoverable class="h-full cursor-pointer rounded-lg">
          <div class="flex items-center gap-3 mb-3">
            <!-- Left icon -->
            <a-avatar :size="40" shape="square" :image-url="workflow.icon" />
            <!-- Right app info -->
            <div class="flex flex-1 justify-between">
              <div class="flex flex-col">
                <router-link
                  :to="{
                    name: 'space-workflows-detail',
                    params: { workflow_id: workflow.id },
                  }"
                  class="text-base text-gray-900 font-bold line-clamp-1 break-all"
                >
                  {{ workflow.name }}
                </router-link>
                <div class="text-xs text-gray-500 line-clamp-1">
                  {{ workflow.tool_call_name }} · {{ workflow.node_count }} nodes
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
                  <a-doption
                    @click="
                      () => {
                        updateWorkflowId = workflow.id
                        createOrUpdateWorkflowModalVisible = true
                      }
                    "
                  >
                    Edit Workflow
                  </a-doption>
                  <a-doption
                    @click="
                      async () =>
                        await handleDeleteWorkflow(
                          workflow.id,
                          async () =>
                            await loadWorkflows(String(route.query?.search_word ?? ''), '', true),
                        )
                    "
                  >
                    Delete Workflow
                  </a-doption>
                </template>
              </a-dropdown>
            </div>
          </div>
          <!-- Workflow description info -->
          <div class="leading-[18px] text-gray-500 h-[72px] line-clamp-4 mb-2 break-all">
            {{ workflow.description }}
          </div>
          <!-- App owner info -->
          <div class="flex items-center gap-1.5">
            <a-avatar :size="18" class="bg-blue-700">
              <icon-user />
            </a-avatar>
            <div class="text-xs text-gray-400">
              {{ accountStore.account.name }} · Recent edits
              {{ moment(workflow.created_at * 1000).format('MM-DD HH:mm') }}
            </div>
          </div>
        </a-card>
      </a-col>
      <!-- UI state with no data -->
      <a-col v-if="workflows.length === 0" :span="24">
        <a-empty
          description="There is no any available workflow"
          class="h-[400px] flex flex-col items-center justify-center"
        />
      </a-col>
    </a-row>
    <!-- Loader -->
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
        <div class="text-gray-400 my-4">Data loading completed</div>
      </a-col>
    </a-row>
    <!-- Create/update modal -->
    <create-or-update-workflow-modal
      v-model:visible="createOrUpdateWorkflowModalVisible"
      v-model:workflow_id="updateWorkflowId"
      :callback="async () => await loadWorkflows(String(route.query?.search_word ?? ''), '', true)"
    />
  </a-spin>
</template>

<style scoped></style>
