<script setup lang="ts">
/**
 * Un fil de messages entre deux personnes : les siens à droite, ceux de l'autre à gauche,
 * au trait, sans bulle pleine — la ligne de la DA. Le fil reste calé sur le dernier
 * message à chaque arrivée. L'emplacement `more` porte, au-dessus du fil, le geste qui
 * charge les messages plus anciens ; l'emplacement `attachment` (portée : `message`), ce
 * qu'un message partage.
 *
 * Avec `onReact`, chaque message porte ses réactions en pastilles et un bouton qui ouvre la
 * palette `reactionChoices`. Une pastille déjà posée par le lecteur se retire d'un clic :
 * c'est à l'appelant de décider, à partir de la clé reçue, s'il pose ou retire.
 */
import { computed, onMounted, ref, useTemplateRef, watch } from "vue";
import { useMessages } from "../composables/locale.js";
import type { ReactionChoice, ThreadMessage } from "../types.js";
import EmptyState from "./EmptyState.vue";
import IconButton from "./IconButton.vue";

const props = defineProps<{
  /** Du plus ancien au plus récent ; le fil défile jusqu'au dernier. */
  messages: readonly ThreadMessage[];
  empty?: string | undefined;
  /** La palette proposée ; sans `onReact`, elle n'est pas montrée. */
  reactionChoices?: readonly ReactionChoice[] | undefined;
  /** Le libellé du bouton qui ouvre la palette. */
  reactLabel?: string | undefined;
  /** Le libellé accessible d'une pastille : son sens et son compte. */
  reactionLabel?: ((label: string, count: number) => string) | undefined;
  /** Réagir, lié par `@react` : le message et la clé choisie. */
  onReact?: ((messageId: string, key: string) => void) | undefined;
}>();

defineSlots<{
  more?: () => unknown;
  attachment?: (scope: { message: ThreadMessage }) => unknown;
}>();

const text = useMessages();
const log = useTemplateRef<HTMLDivElement>("log");
const lastId = computed(() => props.messages[props.messages.length - 1]?.id);
/** Le message dont la palette est ouverte. */
const picking = ref<string | undefined>(undefined);

/**
 * Le fil défile seul jusqu'au dernier message : à l'ouverture, puis à chaque arrivée. Il
 * se fait défiler lui-même, sans emporter la page qui le contient.
 */
function scrollToEnd() {
  const element = log.value;
  if (element !== null) element.scrollTop = element.scrollHeight;
}

onMounted(scrollToEnd);
watch(lastId, scrollToEnd, { flush: "post" });

function choose(messageId: string, key: string) {
  picking.value = undefined;
  props.onReact?.(messageId, key);
}

function togglePalette(messageId: string) {
  picking.value = picking.value === messageId ? undefined : messageId;
}

function chipLabel(label: string, count: number) {
  return props.reactionLabel?.(label, count) ?? `${label} ${count}`;
}
</script>

<template>
  <EmptyState v-if="messages.length === 0">{{ empty ?? text.ui.noMessages }}</EmptyState>
  <div v-else ref="log" class="occ-thread" role="log" aria-live="polite">
    <slot name="more" />
    <div
      v-for="message in messages"
      :key="message.id"
      :class="['occ-thread__message', { 'occ-thread__message--mine': message.mine }]"
    >
      <p v-if="message.body.length > 0">{{ message.body }}</p>
      <slot name="attachment" :message="message" />
      <small v-if="message.meta !== undefined">{{ message.meta }}</small>
      <div
        v-if="onReact !== undefined || (message.reactions?.length ?? 0) > 0"
        class="occ-thread__reactions"
      >
        <button
          v-for="reaction in message.reactions ?? []"
          :key="reaction.key"
          type="button"
          :class="['occ-reaction', { 'occ-reaction--mine': reaction.mine }]"
          :aria-pressed="reaction.mine"
          :aria-label="chipLabel(reaction.label, reaction.count)"
          :title="reaction.label"
          :disabled="onReact === undefined"
          @click="choose(message.id, reaction.key)"
        >
          <span aria-hidden="true">{{ reaction.symbol }}</span>
          <span>{{ reaction.count }}</span>
        </button>
        <IconButton
          v-if="onReact !== undefined && (reactionChoices?.length ?? 0) > 0"
          class="occ-thread__react"
          icon="react"
          :label="reactLabel ?? text.ui.react"
          :aria-expanded="picking === message.id"
          @click="togglePalette(message.id)"
        />
        <div v-if="picking === message.id" class="occ-reaction-palette" role="group">
          <button
            v-for="choice in reactionChoices"
            :key="choice.key"
            type="button"
            class="occ-reaction"
            :aria-label="choice.label"
            :title="choice.label"
            @click="choose(message.id, choice.key)"
          >
            <span aria-hidden="true">{{ choice.symbol }}</span>
          </button>
        </div>
      </div>
    </div>
  </div>
</template>
