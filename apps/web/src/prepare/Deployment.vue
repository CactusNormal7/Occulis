<script setup lang="ts">
/**
 * L'écran de déploiement : l'annonce des deux joueurs, puis la composition et le placement
 * de l'équipe, avant l'échéance. L'annonce prend la page entière quelques secondes, puis
 * s'efface sur l'écran de déploiement, déjà monté dessous, le temps courant déjà : le
 * bandeau des joueurs et le temps en haut, la composition à gauche, le plateau en grand,
 * « Verrouiller » en bas à droite. La mise en page est dans `deploy.css`.
 *
 * Le serveur ne dit rien du placement adverse — seulement s'il est verrouillé.
 */
import { computed, onBeforeUnmount, ref, watch } from "vue";
import { rulesetFor, type Board, type PlayerId, type TeamEntry } from "@occulis/core";
import type { PlayerCard, TeamPreset } from "@occulis/protocol";
import { FormMessage, SelectField, useMessages } from "@occulis/ui";
import type { DeploymentState } from "../net/session.js";
import { fromEntries, toEntries, verdict, type TeamDraft } from "../team-builder/model.js";
import TeamBuilder from "../team-builder/TeamBuilder.vue";
import "./deploy.css";
import { useRemaining } from "./clock.js";
import { DEPLOYMENT_TOTAL_MS } from "./constants.js";
import { clockText, initialTeam, presetTeam, shouldAutoSend, usablePresets } from "./model.js";

const props = defineProps<{
  player: PlayerId;
  /** Le nom de la carte, qui choisit les équipes préparées ; ses cases viennent de `board`. */
  scenario: string;
  board: Board;
  rulesetVersion: string;
  deployment: DeploymentState;
  /** L'instant d'arrivée de l'annonce, sur `performance.now()`. */
  receivedAt: number;
  presets: readonly TeamPreset[];
  /** Le dernier refus du serveur, déjà mis en mots. */
  rejection: string | undefined;
}>();

const emit = defineEmits<{ deploy: [team: readonly TeamEntry[]] }>();

/** Combien de temps l'annonce occupe l'écran avant de laisser place au déploiement. */
const REVEAL_MS = 2600;
/** Le temps en cases sous le chiffre : chacune vaut un dixième du temps total. */
const CLOCK_CELLS = 10;

const messages = useMessages();
const text = computed(() => messages.value.prepare);

const ruleset = computed(() => rulesetFor(props.rulesetVersion));
const usable = computed(() => usablePresets(props.presets, props.scenario, props.rulesetVersion));
const remaining = useRemaining(
  () => props.deployment.remainingMs,
  () => props.receivedAt,
);
const locked = computed(() => props.deployment.locks.self);
const opponent = computed<PlayerId>(() => (props.player === "A" ? "B" : "A"));
const clockCells = computed(() => {
  const lit = Math.ceil((remaining.value / DEPLOYMENT_TOTAL_MS) * CLOCK_CELLS);
  return Array.from({ length: CLOCK_CELLS }, (_, index) => index < lit);
});

/** Ce qu'une plaque d'annonce dit d'un joueur : Elo, bilan, faits d'armes par leur nom. */
function recordOf(card: PlayerCard): string {
  const { reveal } = text.value;
  return card.played === 0 ? reveal.newcomer : reveal.record(card.played, card.won);
}

function featsOf(card: PlayerCard): string {
  return card.feats.map((id) => messages.value.feats.names[id] ?? id).join(" · ");
}

function startingDraft(): TeamDraft {
  const { presets, scenario, rulesetVersion, player, deployment } = props;
  return fromEntries(
    ruleset.value,
    initialTeam(presets, scenario, rulesetVersion, player, deployment, deployment.defaultTeam),
  );
}

const draft = ref<TeamDraft>(startingDraft());
/** Le joueur a-t-il touché à l'équipe ? Tant que non, elle suit les presets qui arrivent. */
const touched = ref(false);
const sent = ref(false);
const compact = ref(false);
const valid = computed(() => verdict(ruleset.value, props.deployment.zone, draft.value).ok);

const presetOptions = computed(() => [
  { value: "", label: text.value.deploy.noPreset },
  ...usable.value.map((preset) => ({ value: preset.id, label: preset.name })),
]);

const status = computed(() => {
  const { deploy } = text.value;
  const opponentLocked = props.deployment.locks.opponent;
  if (locked.value) return opponentLocked ? deploy.opponentLocked : deploy.waitingOpponent;
  return `${deploy.lead} ${opponentLocked ? deploy.opponentLocked : deploy.opponentPending}`;
});

function edit(next: TeamDraft) {
  touched.value = true;
  draft.value = next;
}

function choosePreset(id: string | undefined) {
  const chosen = usable.value.find((preset) => preset.id === id);
  if (chosen !== undefined)
    edit(fromEntries(ruleset.value, presetTeam(chosen, props.player, props.deployment)));
}

function send() {
  sent.value = true;
  emit("deploy", toEntries(draft.value));
}

// Les presets arrivent parfois après l'annonce : tant que le joueur n'a touché à rien,
// celui par défaut remplace l'équipe de la carte. Une mise à jour des verrous, elle, ne
// réécrit pas le brouillon.
watch(
  () => props.presets,
  () => {
    if (!touched.value) draft.value = startingDraft();
  },
);

// Un refus rend la main : on peut corriger et renvoyer.
watch(
  () => props.rejection,
  (rejection) => {
    if (rejection !== undefined) sent.value = false;
  },
);

// À l'échéance, une équipe valide part d'elle-même.
watch([remaining, valid, locked, sent], () => {
  if (shouldAutoSend(remaining.value, valid.value, locked.value, sent.value)) send();
});

const compactTimer = setTimeout(() => (compact.value = true), REVEAL_MS);
onBeforeUnmount(() => clearTimeout(compactTimer));
</script>

<template>
  <div class="deploy" :class="`deploy--${player.toLowerCase()}`">
    <Transition name="deploy-announce">
      <section v-if="!compact" class="deploy-announce" :aria-label="text.reveal.versus">
        <div class="deploy-announce__player" :class="`deploy-camp--${player.toLowerCase()}`">
          <p class="deploy-announce__tag">{{ text.reveal.you }}</p>
          <h1 class="deploy-announce__name">{{ deployment.self.handle }}</h1>
          <p class="deploy-announce__elo">{{ text.reveal.elo(deployment.self.elo) }}</p>
          <p class="deploy-announce__line">{{ recordOf(deployment.self) }}</p>
          <p v-if="deployment.self.feats.length > 0" class="deploy-announce__feats">
            {{ featsOf(deployment.self) }}
          </p>
        </div>
        <p class="deploy-announce__versus">{{ text.reveal.versus }}</p>
        <div
          class="deploy-announce__player deploy-announce__player--end"
          :class="`deploy-camp--${opponent.toLowerCase()}`"
        >
          <p class="deploy-announce__tag">&nbsp;</p>
          <h2 class="deploy-announce__name">{{ deployment.opponent.handle }}</h2>
          <p class="deploy-announce__elo">{{ text.reveal.elo(deployment.opponent.elo) }}</p>
          <p class="deploy-announce__line">{{ recordOf(deployment.opponent) }}</p>
          <p v-if="deployment.opponent.feats.length > 0" class="deploy-announce__feats">
            {{ featsOf(deployment.opponent) }}
          </p>
        </div>
        <p class="deploy-announce__foot">
          {{ deployment.rated ? text.reveal.rated : text.reveal.unrated }}
        </p>
      </section>
    </Transition>

    <header class="deploy-band">
      <p class="deploy-band__player" :class="`deploy-camp--${player.toLowerCase()}`">
        <span class="deploy-band__pip" aria-hidden="true"></span>
        <strong>{{ deployment.self.handle }}</strong>
        <span class="deploy-band__elo">{{ deployment.self.elo }}</span>
      </p>
      <div class="deploy-band__clock" role="timer" :aria-label="text.remaining">
        <span class="deploy-band__time">{{ clockText(remaining) }}</span>
        <span class="deploy-band__cells" aria-hidden="true">
          <i v-for="(on, index) in clockCells" :key="index" :class="{ on }"></i>
        </span>
      </div>
      <p
        class="deploy-band__player deploy-band__player--end"
        :class="`deploy-camp--${opponent.toLowerCase()}`"
      >
        <span class="deploy-band__state">{{
          deployment.locks.opponent ? text.deploy.opponentReady : text.deploy.opponentDeploying
        }}</span>
        <span class="deploy-band__elo">{{ deployment.opponent.elo }}</span>
        <strong>{{ deployment.opponent.handle }}</strong>
        <span class="deploy-band__pip" aria-hidden="true"></span>
      </p>
    </header>

    <div class="deploy-intro">
      <h1 class="deploy-intro__title">{{ text.deploy.title }}</h1>
      <p role="status">{{ status }}</p>
      <FormMessage v-if="rejection !== undefined && !locked" tone="error">{{
        rejection
      }}</FormMessage>
      <SelectField
        v-if="usable.length > 0 && !locked"
        :label="text.deploy.preset"
        model-value=""
        :options="presetOptions"
        @update:model-value="choosePreset"
      />
    </div>

    <TeamBuilder
      layout="stage"
      :model-value="draft"
      :ruleset="ruleset"
      :board="board"
      :side="player"
      :zone="deployment.zone"
      :opponent-zone="deployment.opponentZone"
      :default-team="deployment.defaultTeam"
      :locked="locked || sent"
      @update:model-value="edit"
    />

    <div class="deploy-lock">
      <button
        type="button"
        class="deploy-lock__entry"
        :disabled="locked || sent || !valid"
        @click="send"
      >
        <span class="deploy-lock__title">{{ locked ? text.deploy.locked : text.deploy.lock }}</span>
        <small v-if="!locked">{{ text.deploy.timeoutNote }}</small>
      </button>
    </div>
  </div>
</template>
