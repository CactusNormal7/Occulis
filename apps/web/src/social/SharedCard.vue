<script setup lang="ts">
/**
 * Ce qu'un message partage, sous son texte : un replay à ouvrir, une partie en cours à
 * regarder, la fiche d'un joueur à ouvrir ou à demander en ami. Tout ce qu'il montre vient
 * du serveur, relu avec le fil.
 */
import { computed, ref } from "vue";
import type { SharedItem } from "@occulis/protocol";
import { Button, MessageShare, useMessages } from "@occulis/ui";
import type { ChatContext } from "./chat-context.js";
import { friendHref, ownedByReader, sharedReplayHref } from "./share.js";

const props = defineProps<{
  /** Rien à montrer pour un message qui ne partage rien. */
  item: SharedItem | null;
  /** L'ami de la conversation ; le lecteur est l'autre. */
  friend: { readonly id: string; readonly handle: string };
  context: ChatContext;
}>();

const messages = useMessages();
const text = computed(() => messages.value.social.chat);
const results = computed(() => messages.value.profile.results);
const requestError = ref<string | undefined>(undefined);

/** Le nom de celui qui a partagé la partie : l'ami, ou « Vous ». */
const ownerName = computed(() =>
  props.item !== null && ownedByReader(props.item, props.friend.id)
    ? text.value.you
    : props.friend.handle,
);

const relation = computed(() =>
  props.item?.kind === "player" ? props.context.relation(props.item.playerId) : undefined,
);

/** La partie partagée en direct se regarde : ni la sienne, ni finie, ni fermée aux spectateurs. */
const watchable = computed(
  () =>
    props.item?.kind === "live" &&
    !props.item.finished &&
    props.item.spectators &&
    !ownedByReader(props.item, props.friend.id),
);

function watch() {
  if (props.item?.kind !== "live") return;
  props.context.watch?.(props.friend.handle, props.item.matchId, props.item.side);
}

async function requestFriend() {
  if (props.item?.kind !== "player") return;
  requestError.value = await props.context.requestFriend(props.item.playerId);
}
</script>

<template>
  <template v-if="item === null" />
  <MessageShare v-else-if="item.kind === 'gone'" :title="text.shared.gone" icon="close" muted />

  <MessageShare
    v-else-if="item.kind === 'replay'"
    icon="play"
    :title="text.shared.replay(ownerName, item.opponent ?? text.unknownOpponent)"
    :detail="results[item.result]"
  >
    <a :href="sharedReplayHref(item.matchId, item.owner, friend.id)">{{
      text.shared.openReplay
    }}</a>
  </MessageShare>

  <MessageShare
    v-else-if="item.kind === 'live'"
    icon="eye"
    :title="text.shared.live(ownerName, item.opponent ?? text.unknownOpponent)"
    :detail="
      item.finished
        ? text.shared.finished
        : !item.spectators && !ownedByReader(item, friend.id)
          ? text.shared.noSpectators
          : undefined
    "
  >
    <a v-if="item.finished" :href="sharedReplayHref(item.matchId, item.owner, friend.id)">{{
      text.shared.openReplay
    }}</a>
    <template v-else-if="watchable">
      <Button v-if="context.watch !== undefined" size="sm" @click="watch">{{
        text.shared.watch
      }}</Button>
      <a v-else href="/">{{ text.shared.watchFromGame }}</a>
    </template>
  </MessageShare>

  <MessageShare
    v-else
    icon="user"
    :title="text.shared.player(item.handle)"
    :detail="
      requestError ??
      (relation === 'friend'
        ? text.shared.friend
        : relation === 'outgoing'
          ? text.shared.pending
          : relation === 'blocked'
            ? messages.social.relations.blocked
            : undefined)
    "
  >
    <a v-if="relation === 'friend'" :href="friendHref(item.playerId)">{{
      text.shared.openProfile
    }}</a>
    <Button
      v-else-if="(relation === 'none' || relation === 'incoming') && !context.readOnly"
      size="sm"
      @click="requestFriend"
      >{{ text.shared.addFriend }}</Button
    >
  </MessageShare>
</template>
