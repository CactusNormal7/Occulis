<script setup lang="ts">
/**
 * Une fenêtre de discussion flottante, ancrée en bas à gauche de l'écran : repliée, un
 * simple bouton (son libellé porte les non-lus) ; dépliée, un panneau à en-tête qui reste
 * ouvert pendant que la page change sous lui. L'emplacement `head` porte les gestes de
 * l'en-tête (retour, ouvrir ailleurs), le contenu par défaut le corps du panneau.
 */
import IconButton from "./IconButton.vue";
import Icon from "./Icon.vue";

defineProps<{
  open: boolean;
  /** Le titre du panneau : la conversation ouverte, ou la liste. */
  title: string;
  /** Le libellé du bouton replié, non-lus compris. */
  launcherLabel: string;
  closeLabel: string;
  /** Il y a des non-lus : le bouton replié se marque. */
  attention?: boolean | undefined;
  /** Ouvrir ou refermer, lié par `@toggle`. */
  onToggle: () => void;
}>();

defineSlots<{ default?: () => unknown; head?: () => unknown }>();
</script>

<template>
  <aside class="occ-dock" :aria-label="launcherLabel">
    <section v-if="open" class="occ-dock__panel">
      <header class="occ-dock__head">
        <slot name="head" />
        <h2>{{ title }}</h2>
        <IconButton icon="close" :label="closeLabel" tip-align="end" @click="onToggle" />
      </header>
      <div class="occ-dock__body"><slot /></div>
    </section>
    <button
      v-else
      type="button"
      :class="['occ-dock__launcher', { 'occ-dock__launcher--attention': attention }]"
      @click="onToggle"
    >
      <Icon name="message" />
      <span>{{ launcherLabel }}</span>
    </button>
  </aside>
</template>
