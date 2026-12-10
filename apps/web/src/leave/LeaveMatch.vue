<script setup lang="ts">
/**
 * Quitter une partie vivante, c'est l'abandonner : aucun chemin ne ramène à un siège
 * quitté. La question ne s'ouvre pas au milieu de l'écran : c'est une bulle accrochée
 * sous le bouton « Abandonner » de l'ATH, en teinte de refus, et le plateau reste visible
 * derrière un voile.
 *
 * Un `<dialog>` modal : le reste de la page devient inerte. Échap, un clic à côté ou
 * « Continuer la partie » la referment ; le focus arrive sur ce dernier, le geste sans
 * conséquence.
 */
import { computed, onMounted, ref } from "vue";
import { useMessages } from "@occulis/ui";
import "../hud/hud.css";

const emit = defineEmits<{ confirm: []; cancel: [] }>();

const messages = useMessages();
const text = computed(() => messages.value.game.console);
const dialog = ref<HTMLDialogElement>();

onMounted(() => dialog.value?.showModal());
</script>

<template>
  <dialog
    ref="dialog"
    class="hud-leave"
    aria-labelledby="leave-title"
    aria-describedby="leave-body"
    @cancel.prevent="emit('cancel')"
    @click.self="emit('cancel')"
  >
    <div class="hud-leave__body">
      <h2 id="leave-title" class="hud-leave__title">{{ text.leaveTitle }}</h2>
      <p id="leave-body">{{ text.leaveConfirm }}</p>
      <div class="hud-leave__actions">
        <button type="button" class="hud-leave__confirm" @click="emit('confirm')">
          {{ text.leaveAction }}
        </button>
        <button type="button" class="hud-leave__cancel" autofocus @click="emit('cancel')">
          {{ text.leaveCancel }}
        </button>
      </div>
    </div>
  </dialog>
</template>
