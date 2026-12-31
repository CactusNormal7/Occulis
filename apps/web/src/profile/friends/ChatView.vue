<script setup lang="ts">
/**
 * La conversation avec un ami, en pleine page du profil. Le fil est lu avec l'écran ; la
 * conversation elle-même (`social/Conversation.vue`) est celle de la fenêtre flottante.
 */
import { computed } from "vue";
import { BackLink, Card, EmptyState, useMessages } from "@occulis/ui";
import { useLoad } from "../../load/use-load.js";
import Conversation from "../../social/Conversation.vue";
import { friendOf } from "../../social/model.js";
import { profileHash } from "../model.js";
import * as R from "../resources.js";
import { useChatContext, useSocial } from "../social.js";

const props = defineProps<{
  id: string;
  readOnly: boolean;
}>();

const messages = useMessages();
const text = computed(() => messages.value.social);
const social = useSocial();
const context = useChatContext(() => props.readOnly);

const { loaded } = await useLoad(() => R.chat(props.id));

const friend = computed(() => ({
  id: props.id,
  handle: friendOf(social.state.value, props.id)?.handle ?? text.value.friend.someone,
}));
</script>

<template>
  <BackLink :href="profileHash({ view: 'friend', id, offset: 0 })">{{ friend.handle }}</BackLink>
  <Card :title="text.chat.title(friend.handle)">
    <EmptyState v-if="loaded.state === 'failed'" error>{{ loaded.message }}</EmptyState>
    <Conversation v-else :friend="friend" :page="loaded.value" :context="context" />
  </Card>
</template>
