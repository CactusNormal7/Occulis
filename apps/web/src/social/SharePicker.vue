<script setup lang="ts">
/**
 * La fenêtre qui choisit quoi partager : un replay, sa partie en cours, ou un autre ami.
 * Les choix arrivent tout prêts (`share.ts`, lus avant l'ouverture) : la fenêtre ne lit rien.
 */
import { computed, ref, watch } from "vue";
import type { ShareRequest } from "@occulis/protocol";
import {
  ChoiceList,
  ChoiceRow,
  Dialog,
  EmptyState,
  Segmented,
  useMessages,
  type SegmentedOption,
} from "@occulis/ui";
import type { ShareOption, ShareOptions } from "./share.js";

type Kind = keyof ShareOptions;

const props = defineProps<{
  open: boolean;
  options: ShareOptions;
  /** L'envoi : vrai s'il est parti, et la fenêtre se ferme. */
  onShare: (request: ShareRequest) => Promise<boolean>;
}>();

const emit = defineEmits<{ close: [] }>();

const messages = useMessages();
const text = computed(() => messages.value.social.chat);
const kind = ref<Kind>("replay");
const chosen = ref<ShareOption | undefined>(undefined);

// Chaque ouverture repart de zéro, sur le premier genre qui a quelque chose à proposer.
watch(
  () => props.open,
  (open) => {
    if (!open) return;
    chosen.value = undefined;
    const kinds: Kind[] = ["replay", "live", "player"];
    kind.value = kinds.find((each) => props.options[each].length > 0) ?? "replay";
  },
  { immediate: true },
);
watch(kind, () => (chosen.value = undefined));

const kinds = computed<SegmentedOption<Kind>[]>(() => [
  { value: "replay", label: text.value.shareKinds.replay },
  { value: "live", label: text.value.shareKinds.live },
  { value: "player", label: text.value.shareKinds.player },
]);

const empty = computed(() => {
  if (kind.value === "replay") return text.value.shareNoReplay;
  if (kind.value === "live") return text.value.shareNoLive;
  return text.value.shareNoPlayer;
});

function labelOf(option: ShareOption): string {
  const name = option.name ?? text.value.unknownOpponent;
  if (option.request.kind === "replay" && option.result !== undefined)
    return text.value.shareReplayOption(name, messages.value.profile.results[option.result]);
  if (option.request.kind === "live") return text.value.shareLiveOption(name);
  return name;
}

async function confirm(): Promise<boolean> {
  if (chosen.value === undefined) return false;
  return props.onShare(chosen.value.request);
}
</script>

<template>
  <Dialog
    :open="open"
    :title="text.shareTitle"
    :confirm-label="text.shareConfirm"
    :ready="chosen !== undefined"
    @confirm="confirm"
    @close="emit('close')"
  >
    <Segmented v-model="kind" :options="kinds" :label="text.shareTitle" />
    <EmptyState v-if="options[kind].length === 0">{{ empty }}</EmptyState>
    <ChoiceList v-else :label="text.shareKinds[kind]">
      <ChoiceRow
        v-for="option in options[kind]"
        :key="option.key"
        :selected="chosen?.key === option.key"
        @select="chosen = option"
        >{{ labelOf(option) }}</ChoiceRow
      >
    </ChoiceList>
  </Dialog>
</template>
