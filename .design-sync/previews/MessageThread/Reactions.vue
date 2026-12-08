<script setup lang="ts">
import { MessageShare, MessageThread } from "@occulis/ui";

const choices = [
  { key: "like", symbol: "👍", label: "Like" },
  { key: "laugh", symbol: "😂", label: "Funny" },
  { key: "fire", symbol: "🔥", label: "Fire" },
];
const messages = [
  {
    id: "1",
    body: "Look at this one.",
    mine: false,
    meta: "18:02",
    reactions: [{ key: "fire", symbol: "🔥", label: "Fire", count: 1, mine: true }],
  },
  {
    id: "2",
    body: "That last move!",
    mine: true,
    meta: "18:05 · read",
    reactions: [{ key: "laugh", symbol: "😂", label: "Funny", count: 1, mine: false }],
  },
];
const react = () => undefined;
</script>

<template>
  <MessageThread :messages="messages" :reaction-choices="choices" react-label="React" :on-react="react">
    <template #attachment="{ message }">
      <MessageShare
        v-if="message.id === '1'"
        icon="play"
        title="Replay · Anne vs Boris"
        detail="victory"
      >
        <a href="#">Watch the replay</a>
      </MessageShare>
    </template>
  </MessageThread>
</template>
