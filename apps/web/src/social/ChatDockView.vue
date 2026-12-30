<script setup lang="ts">
/**
 * La fenêtre flottante du chat, sur toutes les pages qui tiennent un canal social (le jeu,
 * le profil) : repliée, un bouton qui compte les non-lus ; dépliée, la liste des amis, puis
 * la conversation choisie. Elle reste ouverte pendant que la page change sous elle.
 *
 * Ouvrir une conversation lit son fil **avant** de la montrer : le panneau passe de la
 * liste au fil complet, sans fil vide entre les deux. Rouvrir la fenêtre sur une
 * conversation fait de même : repliée, elle n'écoute plus ce qui arrive.
 */
import { computed, ref, shallowRef } from "vue";
import type { ChatPage, Friend } from "@occulis/protocol";
import {
  Badge,
  BadgeRow,
  ChatDock,
  EmptyState,
  FormMessage,
  IconButton,
  List,
  ListRow,
  Person,
  useMessages,
} from "@occulis/ui";
import { loadCache } from "../load/cache.js";
import * as R from "../profile/resources.js";
import type { ChatContext } from "./chat-context.js";
import Conversation from "./Conversation.vue";
import { presenceLabel } from "./model.js";

const props = defineProps<{
  friends: readonly Friend[];
  unread: number;
  context: ChatContext;
  /** Masquée sans être démontée : une partie occupe l'écran, la conversation attend. */
  hidden?: boolean | undefined;
}>();

const messages = useMessages();
const text = computed(() => messages.value.social);
const open = ref(false);
const active = shallowRef<{ friend: Friend; page: ChatPage } | undefined>(undefined);
const error = ref<string | undefined>(undefined);

/** L'ami ouvert, tenu à jour par la liste (pseudo, présence). */
const activeFriend = computed(() => {
  const current = active.value;
  if (current === undefined) return undefined;
  return props.friends.find((friend) => friend.id === current.friend.id) ?? current.friend;
});

const launcherLabel = computed(() =>
  props.unread > 0 ? text.value.dock.openUnread(props.unread) : text.value.dock.open,
);

/** La dernière lecture demandée : ouvrir un autre fil, revenir ou refermer l'abandonne. */
let latestRequest = 0;

/**
 * Lit le fil, puis le montre ; un échec se dit au-dessus de la liste des amis. Rend faux si
 * la lecture a été abandonnée entre-temps : sa réponse n'est alors pas montrée.
 */
async function openConversation(friend: Friend): Promise<boolean> {
  const request = ++latestRequest;
  const outcome = await loadCache.request(R.chat(friend.id), { force: true });
  if (request !== latestRequest) return false;
  if (!outcome.ok) {
    error.value = outcome.message;
    active.value = undefined;
    return true;
  }
  error.value = undefined;
  active.value = { friend, page: outcome.value };
  return true;
}

function backToList() {
  latestRequest += 1;
  active.value = undefined;
}

async function toggle() {
  if (open.value) {
    latestRequest += 1;
    open.value = false;
    return;
  }
  if (activeFriend.value !== undefined && !(await openConversation(activeFriend.value))) return;
  open.value = true;
}
</script>

<template>
  <ChatDock
    v-show="!hidden"
    :open="open"
    :title="activeFriend?.handle ?? text.dock.title"
    :launcher-label="launcherLabel"
    :close-label="text.dock.close"
    :attention="unread > 0"
    @toggle="toggle"
  >
    <template v-if="activeFriend !== undefined" #head>
      <IconButton icon="previous" :label="text.dock.back" @click="backToList" />
    </template>

    <Conversation
      v-if="active !== undefined && activeFriend !== undefined"
      :key="active.friend.id"
      :friend="activeFriend"
      :page="active.page"
      :context="context"
      :hidden="hidden"
    />
    <template v-else>
      <FormMessage v-if="error !== undefined" tone="error">{{ error }}</FormMessage>
      <EmptyState v-if="friends.length === 0">{{ text.dock.empty }}</EmptyState>
      <List v-else>
        <ListRow v-for="friend in friends" :key="friend.id">
          <Person :name="friend.handle">
            <template #detail>
              <BadgeRow>
                <Badge :tone="friend.online ? 'strong' : 'dim'">{{ presenceLabel(friend) }}</Badge>
                <Badge v-if="friend.unread > 0" tone="strong">{{
                  text.unread(friend.unread)
                }}</Badge>
              </BadgeRow>
            </template>
          </Person>
          <template #end>
            <IconButton
              icon="message"
              :label="
                friend.unread > 0 ? text.list.unreadMessages(friend.unread) : text.list.messages
              "
              tip-align="end"
              @click="openConversation(friend)"
            />
          </template>
        </ListRow>
      </List>
    </template>
  </ChatDock>
</template>
