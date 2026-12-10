<script setup lang="ts">
/**
 * La liste des équipes préparées, ou l'éditeur de celle qu'on ouvre. La liste est posée
 * comme le menu : le titre et les gestes en grandes entrées à gauche, les équipes en
 * lignes nues à droite. La mise en page est dans `teams.css`.
 */
import { computed, ref } from "vue";
import type { TeamPreset } from "@occulis/protocol";
import {
  Button,
  Dialog,
  EmptyState,
  IconButton,
  Note,
  QuickBar,
  useMessages,
  useToast,
} from "@occulis/ui";
import { useLoad } from "../load/use-load.js";
import * as api from "../profile/api.js";
import { presets as presetsResource } from "../profile/resources.js";
import type { PresetEditing } from "./editing.js";
import PresetEditor from "./PresetEditor.vue";
import "./teams.css";

const emit = defineEmits<{ back: [] }>();

const messages = useMessages();
const text = computed(() => messages.value.team.presets);
const notify = useToast();

const { loaded, reload } = await useLoad(() => presetsResource);

const editing = ref<PresetEditing | undefined>(undefined);
const deleting = ref<TeamPreset | undefined>(undefined);

const list = computed(() => (loaded.value.state === "ready" ? loaded.value.value : undefined));
const full = computed(
  () => list.value !== undefined && list.value.presets.length >= list.value.limit,
);
const limitText = computed(() =>
  list.value === undefined ? "" : text.value.limit(list.value.limit),
);

function create() {
  editing.value = { id: undefined, name: "", team: [] };
}

function open(preset: TeamPreset) {
  editing.value = { id: preset.id, name: preset.name, team: preset.team };
}

function duplicate(preset: TeamPreset) {
  editing.value = { id: undefined, name: text.value.copyOf(preset.name), team: preset.team };
}

async function makeDefault(preset: TeamPreset) {
  const outcome = await api.setDefaultPreset(preset.id);
  if (!outcome.ok) notify(outcome.message, false);
  reload();
}

function saved() {
  notify(text.value.saved, true);
  editing.value = undefined;
  reload();
}

async function confirmDelete() {
  if (deleting.value === undefined) return false;
  const outcome = await api.deletePreset(deleting.value.id);
  notify(outcome.ok ? text.value.deleted : outcome.message, outcome.ok);
  if (outcome.ok) reload();
  return outcome.ok;
}
</script>

<template>
  <EmptyState v-if="loaded.state === 'failed'" error>
    {{ loaded.message }}
    <template #action>
      <Button @click="emit('back')">{{ text.back }}</Button>
    </template>
  </EmptyState>

  <PresetEditor
    v-else-if="list !== undefined && editing !== undefined"
    :list="list"
    :editing="editing"
    @cancel="editing = undefined"
    @saved="saved"
  />

  <section v-else-if="list !== undefined" class="screen--menu teams" aria-labelledby="teams-title">
    <p class="menu-brand">
      <svg viewBox="0 0 24 24" width="24" height="24" aria-hidden="true">
        <path d="M12 3l8 4.5v9L12 21l-8-4.5v-9z" />
        <path d="M4 7.5l8 4.5 8-4.5M12 12v9" />
      </svg>
      <span>{{ messages.game.title }}</span>
    </p>

    <div class="menu-main">
      <div class="teams-head">
        <h1 id="teams-title" class="teams-title">{{ text.title }}</h1>
        <p>{{ text.lead }}</p>
      </div>
      <div class="menu-play">
        <button
          type="button"
          class="menu-entry"
          :class="{ 'menu-entry--lead': list.presets.length === 0 }"
          :disabled="full"
          @click="create"
        >
          <span class="menu-entry__title">{{ text.create }}</span>
          <small>{{ limitText }}</small>
        </button>
        <button
          type="button"
          class="menu-entry"
          :class="{ 'menu-entry--lead': list.presets.length > 0 }"
          @click="emit('back')"
        >
          <span class="menu-entry__title">{{ text.back }}</span>
        </button>
      </div>
    </div>

    <div class="teams-side">
      <p v-if="list.presets.length === 0" class="teams-empty">{{ text.empty }}</p>
      <ul v-else class="teams-list" :aria-label="text.title">
        <li
          v-for="preset in list.presets"
          :key="preset.id"
          :data-invalid="!preset.valid || undefined"
        >
          <button type="button" class="teams-list__open" @click="open(preset)">
            <strong>{{ preset.name }}</strong>
            <small>
              {{ text.map(preset.scenario) }}
              <template v-if="!preset.valid">
                · {{ text.invalid }} — {{ text.invalidHint }}</template
              >
            </small>
          </button>
          <QuickBar>
            <span v-if="preset.isDefault" class="teams-list__default">{{ text.default }}</span>
            <Button v-else size="sm" :disabled="!preset.valid" @click="makeDefault(preset)">
              {{ text.makeDefault }}
            </Button>
            <IconButton
              icon="copy"
              :label="text.duplicate"
              :disabled-reason="full ? limitText : undefined"
              @click="duplicate(preset)"
            />
            <IconButton
              icon="trash"
              :label="text.delete"
              danger
              tip-align="end"
              @click="deleting = preset"
            />
          </QuickBar>
        </li>
      </ul>
    </div>

    <Dialog
      v-if="deleting !== undefined"
      open
      danger
      :title="text.deleteTitle(deleting.name)"
      :confirm-label="text.delete"
      @confirm="confirmDelete"
      @close="deleting = undefined"
    >
      <Note>{{ text.deleteNote }}</Note>
    </Dialog>
  </section>
</template>
