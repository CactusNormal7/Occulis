<script setup lang="ts">
/** Les faits d'armes de la partie : factices tant qu'ils ne sont pas calculés par partie. */
import { computed } from "vue";
import { WorkInProgress, useMessages } from "@occulis/ui";
import { PLACEHOLDER } from "./model.js";

const messages = useMessages();
const text = computed(() => messages.value.game.debrief.feats);
</script>

<template>
  <WorkInProgress :note="text.placeholder">
    <section class="debrief-feats" aria-labelledby="debrief-feats-title">
      <h2 id="debrief-feats-title" class="debrief-feats__title">{{ text.title }}</h2>
      <p class="debrief-feats__lead">{{ text.lead }}</p>
      <ul>
        <li v-for="id in PLACEHOLDER.feats" :key="id">
          <strong>{{ messages.feats.names[id] ?? id }}</strong>
          <small>{{ messages.feats.descriptions[id] ?? "" }}</small>
        </li>
      </ul>
    </section>
  </WorkInProgress>
</template>
