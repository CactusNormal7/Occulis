<script setup lang="ts">
import { ChatDock, IconButton, MessageComposer, MessageThread } from "@occulis/ui";

const messages = [
  { id: "1", body: "A match tonight?", mine: false, meta: "18:02" },
  { id: "2", body: "Sure, after 9 pm.", mine: true, meta: "18:05 · read" },
];
const toggle = () => undefined;
const send = async () => true;
</script>

<template>
  <ChatDock open title="Anne" launcher-label="Messages" close-label="Close messages" :on-toggle="toggle">
    <template #head>
      <IconButton icon="previous" label="Conversations" />
    </template>
    <MessageThread :messages="messages" />
    <MessageComposer :on-send="send" />
  </ChatDock>
</template>
