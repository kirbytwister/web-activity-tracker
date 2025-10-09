<script setup lang="ts">
import { useTracker } from "@/composables/useTracker"

const { toggle, paused, domain } = useTracker()
</script>

<template>
    <span>Current Tab: {{ domain }}</span>

    <div class="p-6">
        <button type="button" @click="toggle">{{ paused ? 'Resume' : 'Pause' }}</button>
    </div>

</template>

<style scoped>
</style>
