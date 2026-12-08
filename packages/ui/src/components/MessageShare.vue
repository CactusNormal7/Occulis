<script setup lang="ts">
/**
 * Ce qu'un message partage — un replay, une partie en cours, la fiche d'un joueur — posé
 * dans le fil sous le texte : un cadre au trait, son titre, une précision, et à droite
 * (emplacement par défaut) les gestes qu'il ouvre.
 */
import type { IconName } from "../icons.js";
import Icon from "./Icon.vue";

defineProps<{
  title: string;
  detail?: string | undefined;
  icon?: IconName | undefined;
  /** Ce qui était partagé n'existe plus : le cadre s'efface. */
  muted?: boolean | undefined;
}>();
</script>

<template>
  <div :class="['occ-share', { 'occ-share--muted': muted }]">
    <Icon v-if="icon !== undefined" :name="icon" />
    <div class="occ-share__text">
      <strong>{{ title }}</strong>
      <small v-if="detail !== undefined">{{ detail }}</small>
    </div>
    <div class="occ-share__actions"><slot /></div>
  </div>
</template>
