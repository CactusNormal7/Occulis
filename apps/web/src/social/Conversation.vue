<script setup lang="ts">
/**
 * Une conversation avec un ami, partagée par la page de profil et la fenêtre flottante :
 * le fil, ses réactions et ses partages, et de quoi écrire. Elle reçoit sa première page
 * déjà lue — c'est à l'hôte de l'attendre — puis y fond ce que le canal pousse, ce qu'on
 * envoie et les messages plus anciens chargés à la demande. Voir le fil le marque lu, sauf
 * sous emprunt ; masquée, la conversation se tient à jour sans rien marquer.
 */
import { computed, onBeforeUnmount, onMounted, shallowRef, watch } from "vue";
import { isReaction, type ChatMessage, type ChatPage, type ShareRequest } from "@occulis/protocol";
import {
  Button,
  FormMessage,
  IconButton,
  MessageComposer,
  MessageThread,
  useMessages,
  type ThreadMessage,
} from "@occulis/ui";
import * as profileApi from "../profile/api.js";
import {
  merged,
  nextReaction,
  unreadIds,
  withMessage,
  withReactions,
  withRead,
} from "../profile/friends/thread.js";
import { messageTime } from "../profile/model.js";
import * as friends from "./api.js";
import type { ChatContext } from "./chat-context.js";
import { reactionChoices, threadReactions } from "./reactions.js";
import { shareOptions, type ShareOptions } from "./share.js";
import SharedCard from "./SharedCard.vue";
import SharePicker from "./SharePicker.vue";

const props = defineProps<{
  friend: { readonly id: string; readonly handle: string };
  /** La page la plus récente du fil, déjà lue. */
  page: ChatPage;
  context: ChatContext;
  /** L'hôte la garde montée sans la montrer. */
  hidden?: boolean | undefined;
}>();

/** La longueur d'un message, bornée comme côté serveur. */
const MAX_MESSAGE_LENGTH = 500;

const messages = useMessages();
const text = computed(() => messages.value.social);
const thread = shallowRef<readonly ChatMessage[]>([]);
const hasMore = shallowRef(false);
/** Le dernier refus, dit sous le fil : la fenêtre flottante n'a pas de toasts sous la main. */
const error = shallowRef<string | undefined>(undefined);
const options = shallowRef<ShareOptions | undefined>(undefined);

/** Marque lus les messages montrés, et eux seuls : un message manqué doit rester non lu. */
function markShown() {
  if (props.hidden || props.context.readOnly) return;
  const seen = unreadIds(thread.value, props.friend.id);
  if (seen.length === 0) return;
  thread.value = withRead(thread.value, seen, Date.now());
  props.context.markRead(props.friend.id, seen);
}

/** Relit le fil, pour ce que le canal n'a pas pu pousser. Un échec laisse ces messages non lus. */
async function refresh() {
  const outcome = await friends.messages(props.friend.id);
  if (outcome.ok) thread.value = merged(outcome.value.messages, thread.value);
}

/** La liste d'amis compte plus de non-lus que le fil : l'un est arrivé pendant sa lecture. */
function missesMessages(): boolean {
  const known = props.context.friends().find((friend) => friend.id === props.friend.id);
  return (known?.unread ?? 0) > unreadIds(thread.value, props.friend.id).length;
}

// Une relecture du fil s'y fond sans perdre ce qui est arrivé entre-temps.
watch(
  () => props.page,
  (page) => {
    thread.value = merged(page.messages, thread.value);
    hasMore.value = page.hasMore;
  },
  { immediate: true },
);

// Marquer lu redessine la page hôte : seulement une fois le fil affiché, jamais pendant le
// rendu de la conversation, que l'hôte est peut-être en train de faire.
onMounted(() => {
  if (missesMessages()) void refresh();
  markShown();
});
watch([thread, () => props.hidden], markShown, { flush: "post" });

/** Le message appartient-il au fil avec cet ami ? */
const inThread = (sender: string, recipient: string) =>
  sender === props.friend.id || recipient === props.friend.id;

const unlisten = props.context.listen((pushed) => {
  if (pushed.kind === "message" && inThread(pushed.message.sender, pushed.message.recipient)) {
    // Fondu et non ajouté : un message déjà relu, que la poussée vient de compter non lu,
    // redevient non lu ici aussi, et sera marqué de nouveau.
    thread.value = merged([pushed.message], thread.value);
  }
  if (pushed.kind === "reaction" && inThread(pushed.sender, pushed.recipient)) {
    thread.value = withReactions(thread.value, pushed.messageId, pushed.reactions);
  }
});
onBeforeUnmount(unlisten);
onBeforeUnmount(props.context.onOpened(() => void refresh()));

async function loadOlder() {
  const first = thread.value[0];
  if (first === undefined) return;
  const outcome = await friends.messages(props.friend.id, first.createdAt);
  if (!outcome.ok) return;
  thread.value = merged(outcome.value.messages, thread.value);
  hasMore.value = outcome.value.hasMore;
}

async function send(body: string, share?: ShareRequest): Promise<boolean> {
  const outcome = await friends.sendMessage(props.friend.id, body, share);
  if (!outcome.ok) {
    error.value = outcome.message;
    return false;
  }
  error.value = undefined;
  thread.value = withMessage(thread.value, outcome.value);
  return true;
}

async function react(messageId: string, key: string) {
  const message = thread.value.find((each) => each.id === messageId);
  if (message === undefined || !isReaction(key)) return;
  const outcome = await friends.react(
    props.friend.id,
    messageId,
    nextReaction(message, props.friend.id, key),
  );
  if (!outcome.ok) {
    error.value = outcome.message;
    return;
  }
  error.value = undefined;
  thread.value = withReactions(thread.value, messageId, outcome.value.reactions);
}

/**
 * Les choix du partage sont lus au clic, puis la fenêtre s'ouvre complète : ses parties
 * récentes et sa partie en cours.
 */
async function openShare() {
  const [matches, current] = await Promise.all([profileApi.matches(0), profileApi.currentMatch()]);
  if (!matches.ok || !current.ok) {
    error.value = matches.ok ? (current.ok ? undefined : current.message) : matches.message;
    return;
  }
  options.value = shareOptions(
    matches.value.matches,
    current.value,
    props.context.friends(),
    props.friend.id,
  );
}

const choices = computed(() => reactionChoices(text.value.chat.reactions));

/** Le fil tel que la charte l'affiche : ses messages à droite, l'heure, et « lu » s'il l'est. */
const shown = computed<ThreadMessage[]>(() => {
  const now = Date.now();
  return thread.value.map((message) => {
    const mine = message.sender !== props.friend.id;
    const read = mine && message.readAt !== null ? ` · ${text.value.chat.read}` : "";
    return {
      id: message.id,
      body: message.body,
      mine,
      meta: `${messageTime(message.createdAt, now)}${read}`,
      reactions: threadReactions(message.reactions, props.friend.id, text.value.chat.reactions),
    };
  });
});

const shareOf = (id: string) => thread.value.find((message) => message.id === id)?.share ?? null;
</script>

<template>
  <MessageThread
    :messages="shown"
    :empty="text.chat.empty"
    :reaction-choices="choices"
    :react-label="text.chat.react"
    :reaction-label="text.chat.reactionCount"
    :on-react="context.readOnly ? undefined : react"
  >
    <template v-if="hasMore" #more>
      <Button size="sm" variant="ghost" @click="loadOlder">{{ text.chat.older }}</Button>
    </template>
    <template #attachment="{ message }">
      <SharedCard :item="shareOf(message.id)" :friend="friend" :context="context" />
    </template>
  </MessageThread>
  <FormMessage v-if="error !== undefined" tone="error">{{ error }}</FormMessage>
  <MessageComposer
    :disabled="context.readOnly"
    :maxlength="MAX_MESSAGE_LENGTH"
    :placeholder="context.readOnly ? text.readOnly : text.chat.placeholder"
    :send-label="text.chat.send"
    @send="(body: string) => send(body)"
  >
    <template #start>
      <IconButton
        icon="share"
        :label="text.chat.share"
        :disabled-reason="context.readOnly ? text.readOnly : undefined"
        @click="openShare"
      />
    </template>
  </MessageComposer>
  <SharePicker
    v-if="options !== undefined"
    :open="options !== undefined"
    :options="options"
    :on-share="(request: ShareRequest) => send('', request)"
    @close="options = undefined"
  />
</template>
