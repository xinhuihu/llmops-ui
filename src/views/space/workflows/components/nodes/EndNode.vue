<script setup lang="ts">
import { Handle, type NodeProps, Position } from '@vue-flow/core'

// 1. Define the data required for the custom component
const props = defineProps<NodeProps>()
</script>

<template>
  <div
    class="flex flex-col gap-3 rounded-2xl p-3 bg-white border-[2px] border-transparent shadow-sm hover:shadow-md selected-border transition-all w-[360px]"
  >
    <!-- Node title info -->
    <div class="flex items-center gap-2">
      <a-avatar shape="square" :size="24" class="bg-red-700 rounded-lg flex-shrink-0">
        <icon-filter :size="16" />
      </a-avatar>
      <div class="text-gray-700 font-semibold">{{ props.data?.title }}</div>
    </div>
    <!-- Output variable list -->
    <div class="flex flex-col items-start bg-gray-100 rounded-lg p-3">
      <!-- Title (split into left and right sections) -->
      <div class="w-full flex items-center mb-2 text-gray-700 text-xs">
        <!-- Left variable name -->
        <div class="w-[180px] flex-shrink-0 flex items-center gap-2 text-gray-700">
          <icon-caret-down />
          <div class="font-semibold">Output Data</div>
        </div>
        <!-- Right variable value -->
        <div class="flex-1 font-semibold">Value</div>
      </div>
      <!-- Output variable list -->
      <div class="w-full flex flex-col gap-2">
        <div
          v-for="output in props.data?.outputs"
          :key="output.name"
          class="w-full flex items-center text-xs gap-2"
        >
          <!-- Left variable info -->
          <div class="w-[180px] flex-shrink-0 flex items-center gap-2">
            <div class="max-w-[120px] text-gray-700 line-clamp-1 break-all">{{ output.name }}</div>
            <div class="text-gray-500 bg-gray-200 px-1 py-0.5 rounded flex-shrink-0">
              {{ output.type }}
            </div>
          </div>
          <!-- Right variable reference -->
          <div class="flex-1 flex">
            <div
              v-if="output.value.type == 'ref'"
              class="bg-white line-clamp-1 break-all text-gray-500 border px-1 py-0.5 rounded"
            >
              Reference / {{ output.value.content.ref_var_name }}
            </div>
            <div v-else class="text-gray-500 flex-1 px-1 py-0.5 line-clamp-1 break-all">
              {{ output.value.content }}
            </div>
          </div>
        </div>
        <div v-if="!props.data?.outputs?.length" class="text-gray-500 text-xs px-0.5">-</div>
      </div>
    </div>
    <!-- End node - connection handles -->
    <handle
      type="target"
      :position="Position.Left"
      class="!w-4 !h-4 !bg-blue-700 !text-white flex items-center justify-center"
    >
      <icon-plus :size="12" class="pointer-events-none" />
    </handle>
  </div>
</template>

<style scoped>
.selected {
  .selected-border {
    @apply border-blue-700;
  }
}
</style>
