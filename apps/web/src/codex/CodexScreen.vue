<script setup lang="ts">
/**
 * Le Codex, depuis le menu : les pièces et les règles du ruleset en vigueur. Posé comme le
 * menu : le titre et les entrées à gauche (les deux sections, puis le retour), le contenu
 * à droite, la page défilant sous la colonne restée en place. Tout ce qu'il dit vient de
 * `model.ts`, tiré du ruleset ; la mise en page est dans `codex.css`.
 */
import { computed, ref } from "vue";
import { CURRENT_RULESET_VERSION, rulesetFor } from "@occulis/core";
import { ABSENCE_MS } from "@occulis/protocol";
import { useMessages } from "@occulis/ui";
import PieceGlyph from "../hud/PieceGlyph.vue";
import { DEPLOYMENT_TOTAL_MS } from "../prepare/constants.js";
import { DIAGRAM_RADIUS, codexPieces, codexRules } from "./model.js";
import "./codex.css";

const emit = defineEmits<{ back: [] }>();

type Section = "pieces" | "rules";

const messages = useMessages();
const text = computed(() => messages.value.codex);
const ruleset = rulesetFor(CURRENT_RULESET_VERSION);

const section = ref<Section>("pieces");
const root = ref<HTMLElement>();

/** Une autre section se lit depuis son début : l'écran (`.screen--page`) remonte en haut. */
function show(next: Section) {
  section.value = next;
  root.value?.closest(".screen--page")?.scrollTo({ top: 0 });
}
const roles = computed(() => codexPieces(messages.value, ruleset));
const rules = computed(() =>
  codexRules(messages.value, ruleset, {
    deploymentMs: DEPLOYMENT_TOTAL_MS,
    absenceMs: ABSENCE_MS,
  }),
);

/** Les cases du schéma, ligne par ligne, de haut en bas : la pièce au centre. */
const SIDE = DIAGRAM_RADIUS * 2 + 1;
const cells = Array.from({ length: SIDE * SIDE }, (_, index) => ({
  x: (index % SIDE) - DIAGRAM_RADIUS,
  y: Math.floor(index / SIDE) - DIAGRAM_RADIUS,
}));

function reachable(reach: readonly { x: number; y: number }[], x: number, y: number): boolean {
  return reach.some((offset) => offset.x === x && offset.y === y);
}

const sections: readonly Section[] = ["pieces", "rules"];
</script>

<template>
  <section ref="root" class="screen--menu codex" aria-labelledby="codex-title">
    <p class="menu-brand">
      <svg viewBox="0 0 24 24" width="24" height="24" aria-hidden="true">
        <path d="M12 3l8 4.5v9L12 21l-8-4.5v-9z" />
        <path d="M4 7.5l8 4.5 8-4.5M12 12v9" />
      </svg>
      <span>{{ messages.game.title }}</span>
    </p>

    <div class="menu-main codex-main">
      <div class="codex-head">
        <h1 id="codex-title" class="codex-title">{{ text.title }}</h1>
        <p>{{ text.lead(CURRENT_RULESET_VERSION) }}</p>
      </div>
      <div class="menu-play">
        <button
          v-for="entry in sections"
          :key="entry"
          type="button"
          class="menu-entry"
          :class="{ 'menu-entry--lead': section === entry }"
          :aria-pressed="section === entry"
          aria-controls="codex-content"
          @click="show(entry)"
        >
          <span class="menu-entry__title">{{ text.sections[entry] }}</span>
          <small>{{ text.sectionHints[entry] }}</small>
        </button>
        <button type="button" class="menu-entry" @click="emit('back')">
          <span class="menu-entry__title">{{ text.back }}</span>
        </button>
      </div>
    </div>

    <div id="codex-content" class="codex-content" aria-live="polite">
      <template v-if="section === 'pieces'">
        <section
          v-for="group in roles"
          :key="group.role"
          class="codex-role"
          :aria-labelledby="`codex-role-${group.role}`"
        >
          <header class="codex-role__head">
            <h2 :id="`codex-role-${group.role}`">{{ group.title }}</h2>
            <p v-if="group.count !== undefined">{{ group.count }}</p>
          </header>
          <article v-for="piece in group.pieces" :key="piece.kind" class="codex-piece">
            <div class="codex-piece__figure">
              <PieceGlyph :kind="piece.kind" camp="A" large />
              <svg
                class="codex-diagram"
                :viewBox="`0 0 ${SIDE} ${SIDE}`"
                role="img"
                :aria-label="text.diagram(piece.name)"
              >
                <rect
                  v-for="cell in cells"
                  :key="`${cell.x},${cell.y}`"
                  :x="cell.x + DIAGRAM_RADIUS + 0.06"
                  :y="cell.y + DIAGRAM_RADIUS + 0.06"
                  width="0.88"
                  height="0.88"
                  :class="
                    cell.x === 0 && cell.y === 0
                      ? 'codex-diagram__piece'
                      : reachable(piece.reach, cell.x, cell.y)
                        ? 'codex-diagram__reach'
                        : 'codex-diagram__tile'
                  "
                />
              </svg>
            </div>
            <div class="codex-piece__text">
              <h3>{{ piece.name }}</h3>
              <p>{{ piece.description }}</p>
              <dl>
                <div>
                  <dt>{{ text.facts.move }}</dt>
                  <dd>{{ piece.move }}</dd>
                </div>
                <div>
                  <dt>{{ text.facts.sight }}</dt>
                  <dd>{{ piece.sight }}</dd>
                </div>
                <div v-if="piece.climbs">
                  <dt>{{ text.facts.climb }}</dt>
                  <dd>{{ text.climb }}</dd>
                </div>
                <div v-if="piece.ability !== undefined">
                  <dt>{{ text.facts.ability }}</dt>
                  <dd>{{ piece.ability }}</dd>
                </div>
              </dl>
            </div>
          </article>
        </section>
      </template>

      <template v-else>
        <section
          v-for="rule in rules"
          :key="rule.id"
          class="codex-rule"
          :aria-labelledby="`codex-rule-${rule.id}`"
        >
          <h2 :id="`codex-rule-${rule.id}`">{{ rule.title }}</h2>
          <p>{{ rule.body }}</p>
        </section>
      </template>
    </div>
  </section>
</template>
