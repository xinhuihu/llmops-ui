<script setup lang="ts">
import { Handle, type NodeProps, Position } from '@vue-flow/core'

// 1. Define the data required for the custom component
const props = defineProps<NodeProps>()
</script>

<template>
  <div
    class="flex flex-col gap-3 rounded-2xl p-3 bg-white border-[2px] border-transparent shadow-sm hover:shadow-md selected-border w-[360px]"
  >
    <!-- Node title info -->
    <div class="flex items-center gap-2">
      <a-avatar shape="square" :size="24" class="bg-emerald-400 rounded-lg flex-shrink-0">
        <icon-branch :size="16" />
      </a-avatar>
      <div class="text-gray-700 font-semibold">{{ props.data?.title }}</div>
    </div>
    <!-- Input variable list -->
    <div class="flex flex-col items-start bg-gray-100 rounded-lg p-3">
      <!-- Title (split into left and right sections) -->
      <div class="w-full flex items-center gap-2 mb-2 text-gray-700 text-xs">
        <!-- Left variable name -->
        <div class="w-[180px] flex-shrink-0 flex items-center gap-2 text-gray-700">
          <icon-caret-down />
          <div class="font-semibold">Input Data</div>
        </div>
        <!-- Right variable value -->
        <div class="flex-1 font-semibold">Value</div>
      </div>
      <!-- Input variables -->
      <div class="w-full flex flex-col gap-2">
        <div
          v-for="input in props.data.inputs"
          :key="input.name"
          class="w-full flex items-center text-xs gap-2"
        >
          <!-- Left variable info -->
          <div class="w-[180px] flex-shrink-0 flex items-center gap-2">
            <div class="flex items-center gap-1">
              <div class="text-gray-700 line-clamp-1 break-all">{{ input.name }}</div>
              <div v-if="input.required" class="text-red-700 flex-shrink-0">*</div>
            </div>
            <div
              class="max-w-[60px] line-clamp-1 break-all text-gray-500 bg-gray-200 px-1 py-0.5 rounded flex-shrink-0"
            >
              {{ input.type }}
            </div>
          </div>
          <!-- Right variable reference -->
          <div class="flex-1 flex">
            <div
              v-if="input.value.type == 'ref'"
              class="bg-white line-clamp-1 break-all text-gray-500 border px-1 py-0.5 rounded"
            >
              Reference / {{ input.value.content.ref_var_name }}
            </div>
            <div v-else class="text-gray-500 inline-block px-1 py-0.5">
              {{ input.value.content }}
            </div>
          </div>
        </div>
        <div v-if="!props.data?.inputs?.length" class="text-gray-500 text-xs px-0.5">-</div>
      </div>
    </div>
    <!-- Transform template -->
    <div class="flex flex-col items-start bg-gray-100 rounded-lg p-3">
      <!-- Title -->
      <div class="flex items-center gap-2 mb-2 text-gray-700">
        <icon-caret-down />
        <div class="text-xs font-semibold">Transform Template</div>
      </div>
      <!-- Prompt content -->
      <div class="text-xs text-gray-700 line-clamp-3">
        {{ props.data?.template ?? '-' }}
      </div>
    </div>
    <!-- Output variable list -->
    <div class="flex flex-col items-start bg-gray-100 rounded-lg p-3">
      <!-- Title -->
      <div class="flex items-center gap-2 mb-2 text-gray-700">
        <icon-caret-down />
        <div class="text-xs font-semibold">Output Data</div>
      </div>
      <!-- Variable list -->
      <div class="flex flex-col gap-2">
        <div
          v-for="output in props.data?.outputs"
          :key="output.name"
          class="flex items-center gap-2 text-xs"
        >
          <div class="max-w-[180px] text-gray-700 line-clamp-1 break-all">{{ output.name }}</div>
          <div class="text-gray-500 bg-gray-200 px-1 py-0.5 rounded">{{ output.type }}</div>
        </div>
      </div>
    </div>
    <!-- Template transform node - connection handles -->
    <handle
      type="source"
      :position="Position.Right"
      class="!w-4 !h-4 !bg-blue-700 !text-white flex items-center justify-center"
    >
      <icon-plus :size="12" class="pointer-events-none" />
    </handle>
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
