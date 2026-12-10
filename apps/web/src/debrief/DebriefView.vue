<script setup lang="ts">
/**
 * L'écran de fin d'une partie jouée, bâti comme le menu : le résultat en très grand dans
 * la couleur du camp vainqueur, ce que la partie a fait de l'Elo, puis les entrées
 * (rejouer, revoir, revenir) ; les chiffres de la partie à droite, sa fiche en pied. Le
 * replay suit, plus bas sur la page : « Revoir la partie » y descend. Ce qui n'est pas
 * encore calculé (temps de réflexion, faits d'armes de la partie) est montré **factice**,
 * sous le ruban de chantier. La mise en page est dans `debrief.css`.
 */
import { computed, ref } from "vue";
import type { MeMatchDebrief } from "@occulis/protocol";
import { Button, EmptyState, WorkInProgress, useMessages } from "@occulis/ui";
import { formatDate } from "../admin/model.js";
import { useLoad } from "../load/use-load.js";
import MatchReplay from "../profile/parts/MatchReplay.vue";
import * as api from "./api.js";
import MatchFeats from "./MatchFeats.vue";
import { PLACEHOLDER, debriefReason, debriefStats, eloBefore, formatDuration } from "./model.js";
import "./debrief.css";

const props = defineProps<{ matchId: string }>();

const emit = defineEmits<{ playAgain: []; menu: [] }>();

const messages = useMessages();
const text = computed(() => messages.value.game.debrief);

const { loaded } = await useLoad(() => api.debrief(props.matchId));

const match = computed<MeMatchDebrief | undefined>(() =>
  loaded.value.state === "ready" ? loaded.value.value : undefined,
);
const stats = computed(() => (match.value === undefined ? undefined : debriefStats(match.value)));

const title = computed(() => {
  if (match.value?.result === "drawn") return text.value.draw;
  return match.value?.result === "won" ? text.value.victory : text.value.defeat;
});

const reason = computed(() => {
  if (match.value === undefined || stats.value === undefined) return "";
  return debriefReason(
    text.value,
    match.value.outcome,
    match.value.result === "won",
    stats.value.endedOn,
  );
});

/** Le camp vainqueur colore le titre ; une nulle reste à l'encre. */
const winner = computed(() =>
  match.value?.outcome?.kind === "victory" ? match.value.outcome.winner : undefined,
);

/** Ce que la partie a fait de l'Elo : l'écart en grand, l'avant et l'après dessous. */
const elo = computed(() => {
  if (match.value === undefined || match.value.ratingChange === null) return undefined;
  const { elo: after, ratingChange: change } = match.value;
  return {
    change: messages.value.profile.matches.ratingChange(change),
    line: text.value.eloNow(eloBefore(after, change), after),
  };
});

const replay = ref<HTMLElement>();

function review() {
  replay.value?.scrollIntoView({ behavior: "smooth", block: "start" });
}

const facts = computed<{ label: string; value: string | number }[]>(() => {
  if (match.value === undefined || stats.value === undefined) return [];
  const labels = text.value.facts;
  const { durationMs } = stats.value;
  return [
    { label: labels.duration, value: durationMs === null ? "—" : formatDuration(durationMs) },
    { label: labels.moves, value: match.value.log.length },
    { label: labels.map, value: match.value.scenario },
    { label: labels.rules, value: match.value.rulesetVersion },
    { label: labels.kind, value: match.value.rated ? text.value.rated : text.value.unrated },
    { label: labels.finished, value: formatDate(match.value.finishedAt) },
  ];
});

/** Les lignes du tableau des chiffres : un libellé, sa valeur chez soi et chez l'adversaire. */
const statRows = computed(() => {
  if (stats.value === undefined) return [];
  const { self, opponent } = stats.value;
  const labels = text.value.stats;
  return [
    { label: "Elo", self: match.value?.elo ?? "—", opponent: match.value?.opponentElo ?? "—" },
    { label: labels.moves, self: self.moves, opponent: opponent.moves },
    { label: labels.pieces, self: self.pieces, opponent: opponent.pieces },
    { label: labels.seen, self: self.seen, opponent: opponent.seen },
  ];
});
</script>

<template>
  <EmptyState v-if="loaded.state === 'failed'" error>
    {{ loaded.message }}
    <template #action>
      <Button @click="emit('menu')">{{ text.menu }}</Button>
    </template>
  </EmptyState>

  <template v-else-if="match !== undefined">
    <section class="screen--menu debrief" aria-labelledby="debrief-title">
      <p class="menu-brand">
        <svg viewBox="0 0 24 24" width="24" height="24" aria-hidden="true">
          <path d="M12 3l8 4.5v9L12 21l-8-4.5v-9z" />
          <path d="M4 7.5l8 4.5 8-4.5M12 12v9" />
        </svg>
        <span>{{ messages.game.title }}</span>
      </p>

      <div class="menu-main debrief-main">
        <div class="debrief-head">
          <h1
            id="debrief-title"
            class="debrief-title"
            :class="winner === undefined ? undefined : `debrief-camp--${winner.toLowerCase()}`"
          >
            {{ title }}
          </h1>
          <p class="debrief-reason">{{ reason }}</p>
          <p v-if="elo !== undefined" class="debrief-elo">
            <strong>{{ elo.change }}</strong>
            <span>{{ elo.line }}</span>
          </p>
          <p v-else class="debrief-elo">
            <span>{{ text.elo(match.elo) }}</span>
          </p>
        </div>

        <div class="menu-play">
          <button
            type="button"
            class="menu-entry menu-entry--lead"
            autofocus
            @click="emit('playAgain')"
          >
            <span class="menu-entry__title">{{ text.playAgain }}</span>
          </button>
          <button type="button" class="menu-entry" @click="review">
            <span class="menu-entry__title">{{ text.review }}</span>
            <small>{{ text.reviewHint }}</small>
          </button>
          <button type="button" class="menu-entry" @click="emit('menu')">
            <span class="menu-entry__title">{{ text.menu }}</span>
          </button>
        </div>
      </div>

      <aside class="debrief-side">
        <table class="debrief-stats">
          <caption>
            {{
              text.stats.title
            }}
          </caption>
          <thead>
            <tr>
              <td></td>
              <th scope="col" :class="`debrief-camp--${match.seat.toLowerCase()}`">
                {{ text.you }}
              </th>
              <th scope="col" :class="`debrief-camp--${match.seat === 'A' ? 'b' : 'a'}`">
                {{ match.opponent }}
              </th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="row in statRows" :key="row.label">
              <th scope="row">{{ row.label }}</th>
              <td>{{ row.self }}</td>
              <td>{{ row.opponent }}</td>
            </tr>
          </tbody>
        </table>
        <WorkInProgress :note="text.stats.placeholder">
          <dl class="debrief-facts debrief-facts--column">
            <div>
              <dt>{{ text.stats.thinking }}</dt>
              <dd>{{ formatDuration(PLACEHOLDER.thinkingMs.average) }}</dd>
            </div>
            <div>
              <dt>{{ text.stats.longest }}</dt>
              <dd>{{ formatDuration(PLACEHOLDER.thinkingMs.longest) }}</dd>
            </div>
          </dl>
        </WorkInProgress>
        <MatchFeats />
      </aside>

      <dl class="debrief-facts debrief-strip">
        <div v-for="fact in facts" :key="fact.label">
          <dt>{{ fact.label }}</dt>
          <dd>{{ fact.value }}</dd>
        </div>
      </dl>
    </section>

    <section ref="replay" class="debrief-replay">
      <MatchReplay :match="match" />
    </section>
  </template>
</template>
