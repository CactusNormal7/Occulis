<script setup lang="ts">
/**
 * « Partie trouvée » : accepter ou refuser, avant l'échéance. Ce n'est pas une fenêtre au
 * milieu de l'attente mais la page entière qui change d'état, bâtie comme le menu : le
 * plateau en fond, le titre en grand, le temps en cases qui se vident, puis les deux
 * réponses en entrées.
 *
 * Un `<dialog>` ouvert en modal : le reste de la page devient inerte, et le focus arrive
 * sur « Accepter ». Il ne se ferme pas par Échap : la question attend une réponse
 * explicite, et ne pas répondre revient à refuser.
 */
import { computed, onBeforeUnmount, onMounted, ref, watchEffect } from "vue";
import { useMessages } from "@occulis/ui";
import { mountMenuBoard } from "../ui/menu-board.js";
import { useRemaining } from "./clock.js";
import { ACCEPT_TOTAL_MS } from "./constants.js";
import { secondsLeft } from "./model.js";

const props = defineProps<{
  remainingMs: number;
  /** L'instant d'arrivée du message, sur `performance.now()`. */
  receivedAt: number;
  accepted: { readonly self: boolean; readonly opponent: boolean };
}>();

const emit = defineEmits<{ accept: []; decline: [] }>();

/** Le compte à rebours en cases : une par seconde de la durée totale. */
const CELLS = Math.round(ACCEPT_TOTAL_MS / 1000);

const messages = useMessages();
const text = computed(() => messages.value.prepare);
const remaining = useRemaining(
  () => props.remainingMs,
  () => props.receivedAt,
);
const seconds = computed(() => secondsLeft(remaining.value));
const cells = computed(() =>
  Array.from({ length: CELLS }, (_, index) => index < Math.min(seconds.value, CELLS)),
);

const lead = computed(() => {
  const { self, opponent } = props.accepted;
  if (opponent) return text.value.found.opponentAccepted;
  return self ? text.value.found.waitingOpponent : text.value.found.lead;
});

const dialog = ref<HTMLDialogElement>();
const board = ref<HTMLCanvasElement>();
let unmountBoard: (() => void) | undefined;

onMounted(() => {
  dialog.value?.showModal();
  if (board.value !== undefined) unmountBoard = mountMenuBoard(board.value);
});
onBeforeUnmount(() => unmountBoard?.());

// L'onglet en arrière-plan doit se signaler : on cherche une partie en faisant autre chose.
watchEffect((onCleanup) => {
  const tabTitle = text.value.found.tabTitle;
  const previous = document.title;
  let flipped = false;
  const timer = setInterval(() => {
    flipped = !flipped;
    document.title = flipped ? tabTitle : previous;
  }, 1000);
  onCleanup(() => {
    clearInterval(timer);
    document.title = previous;
  });
});
</script>

<template>
  <dialog
    ref="dialog"
    class="screen--menu found"
    aria-labelledby="found-title"
    aria-describedby="found-lead"
    @cancel.prevent
  >
    <canvas ref="board" class="menu-board" aria-hidden="true"></canvas>
    <p class="menu-brand">
      <svg viewBox="0 0 24 24" width="24" height="24" aria-hidden="true">
        <path d="M12 3l8 4.5v9L12 21l-8-4.5v-9z" />
        <path d="M4 7.5l8 4.5 8-4.5M12 12v9" />
      </svg>
      <span>{{ messages.game.title }}</span>
    </p>
    <div class="menu-main">
      <div class="waiting-head">
        <h1 id="found-title" class="found__title">{{ text.found.title }}</h1>
        <p id="found-lead" role="status">{{ lead }}</p>
        <div class="found__clock" role="timer">
          <span class="found__cells" aria-hidden="true">
            <i v-for="(on, index) in cells" :key="index" :class="{ on }"></i>
          </span>
          <span>{{ text.found.remaining(seconds) }}</span>
        </div>
      </div>
      <div class="menu-play">
        <button
          type="button"
          class="menu-entry menu-entry--lead"
          :disabled="accepted.self"
          autofocus
          @click="emit('accept')"
        >
          <span class="menu-entry__title">{{
            accepted.self ? text.found.accepted : text.found.accept
          }}</span>
          <small>{{ text.found.acceptHint }}</small>
        </button>
        <button type="button" class="menu-entry" @click="emit('decline')">
          <span class="menu-entry__title">{{ text.found.decline }}</span>
          <small>{{ text.found.declineHint }}</small>
        </button>
      </div>
    </div>
  </dialog>
</template>
