<script setup lang="ts">
/**
 * La fin d'une partie regardée, chez le spectateur — les joueurs, eux, passent à l'écran
 * de fin (`debrief/`). Posée comme le menu, sur le plateau final assombri : le résultat en
 * grand dans la couleur du camp vainqueur, puis deux entrées. Le geste attendu est le
 * retour au menu ; « Voir le plateau » (ou Échap) la referme et laisse revoir le plateau
 * final, d'où « Quitter la partie » ramène aussi au menu.
 */
import { computed, onMounted, ref } from "vue";
import { useMessages } from "@occulis/ui";
import type { MatchEnd } from "../app/match-controller.js";
import { endTexts } from "./model.js";
import "./end.css";

const props = defineProps<{ end: MatchEnd }>();

const emit = defineEmits<{ menu: []; board: [] }>();

const messages = useMessages();
const text = computed(() => messages.value.game.end);
const texts = computed(() => endTexts(text.value, props.end));
/** Le camp vainqueur colore le titre ; une nulle reste à l'encre. */
const winner = computed(() =>
  props.end.outcome.kind === "victory" ? props.end.outcome.winner : undefined,
);
const dialog = ref<HTMLDialogElement>();

onMounted(() => dialog.value?.showModal());
</script>

<template>
  <dialog
    ref="dialog"
    class="screen--menu end-screen"
    aria-labelledby="end-title"
    aria-describedby="end-detail"
    @cancel.prevent="emit('board')"
  >
    <p class="menu-brand">
      <svg viewBox="0 0 24 24" width="24" height="24" aria-hidden="true">
        <path d="M12 3l8 4.5v9L12 21l-8-4.5v-9z" />
        <path d="M4 7.5l8 4.5 8-4.5M12 12v9" />
      </svg>
      <span>{{ messages.game.title }}</span>
    </p>
    <div class="menu-main">
      <div class="end-screen__head">
        <h1
          id="end-title"
          class="end-screen__title"
          :class="winner === undefined ? undefined : `end-camp--${winner.toLowerCase()}`"
        >
          {{ texts.title }}
        </h1>
        <p id="end-detail">{{ texts.detail }}</p>
      </div>
      <div class="menu-play">
        <button type="button" class="menu-entry menu-entry--lead" autofocus @click="emit('menu')">
          <span class="menu-entry__title">{{ text.menu }}</span>
        </button>
        <button type="button" class="menu-entry" @click="emit('board')">
          <span class="menu-entry__title">{{ text.board }}</span>
        </button>
      </div>
    </div>
  </dialog>
</template>
