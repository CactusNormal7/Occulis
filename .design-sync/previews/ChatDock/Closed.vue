<script setup lang="ts">
import { ChatDock } from "@occulis/ui";

const toggle = () => undefined;
</script>

<template>
  <ChatDock
    :open="false"
    title="Messages"
    launcher-label="Messages (2)"
    close-label="Close messages"
    attention
    :on-toggle="toggle"
  />
</template>
