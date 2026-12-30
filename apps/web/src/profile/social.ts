import {
  computed,
  inject,
  provide,
  shallowRef,
  watch,
  type InjectionKey,
  type ShallowRef,
} from "vue";
import type { FriendsOverview, SocialServerMessage } from "@occulis/protocol";
import { useMessages, useToast } from "@occulis/ui";
import { loadCache } from "../load/cache.js";
import { openSocial } from "../net/social-channel.js";
import * as friendsApi from "../social/api.js";
import type { ChatContext } from "../social/chat-context.js";
import {
  EMPTY_SOCIAL,
  readSome,
  receive,
  relationTo,
  withOverview,
  withUnread,
  type SocialState,
} from "../social/model.js";
import * as R from "./resources.js";

/**
 * L'état social de la page de profil : la liste lue par `GET /api/friends`, retouchée par le
 * canal social (`surface=profile`). La page la tient (`provideSocial`), les vues la lisent
 * (`useSocial`).
 */
export interface Social {
  readonly state: Readonly<ShallowRef<SocialState>>;
  /** Relit la liste, après une écriture ou une poussée qui la périme. */
  readonly reload: () => void;
  readonly update: (change: (state: SocialState) => SocialState) => void;
  /** S'abonne aux poussées du canal social ; rend de quoi se désabonner. */
  readonly listen: (listener: (message: SocialServerMessage) => void) => () => void;
  /** S'abonne aux (ré)ouvertures du canal, la liste une fois relue. */
  readonly onOpened: (listener: () => void) => () => void;
}

const SOCIAL_KEY: InjectionKey<Social> = Symbol("profile-social");

/**
 * Ouvre l'état social de la page. Le canal reste fermé tant que `enabled` est faux — compte
 * non vérifié, ou session d'emprunt : le serveur refuserait de toute façon.
 */
export function provideSocial(enabled: () => boolean): Social {
  const notify = useToast();
  const messages = useMessages();
  const toasts = computed(() => messages.value.social.toasts);

  // La liste est déjà là quand le compte est vérifié : la page l'a attendue avant de paraître.
  const known = loadCache.value<FriendsOverview>(R.friendsOverview.key);
  const state = shallowRef(known === undefined ? EMPTY_SOCIAL : withOverview(EMPTY_SOCIAL, known));
  const listeners = new Set<(message: SocialServerMessage) => void>();
  const openedListeners = new Set<() => void>();

  async function reload() {
    const outcome = await loadCache.request(R.friendsOverview, { force: true });
    if (outcome.ok) state.value = withOverview(state.value, outcome.value);
  }

  // La liste d'abord : ses non-lus disent à une conversation ce qu'elle a manqué.
  async function onOpened() {
    await reload();
    for (const listener of openedListeners) listener();
  }

  function announce(message: SocialServerMessage) {
    const text = toasts.value;
    if (message.kind === "friend-request") notify(text.friendRequest(message.from.handle));
    if (message.kind === "friend-accepted") notify(text.accepted(message.friend.handle));
    if (message.kind === "challenge") notify(text.challenged(message.challenge.from.handle));
  }

  function onPush(message: SocialServerMessage) {
    const next = receive(state.value, message);
    state.value = next.state;
    if (next.stale) void reload();
    announce(message);
    for (const listener of listeners) listener(message);
  }

  // Un canal par activation. La liste est relue à chaque ouverture (dont la première), pour
  // ne rien perdre de ce qu'il aurait poussé entre la lecture de la page et son ouverture.
  watch(
    enabled,
    (open, _previous, onCleanup) => {
      if (!open) return;
      const channel = openSocial("profile", onPush, (status) => {
        if (status === "open") void onOpened();
      });
      onCleanup(() => channel.close());
    },
    { immediate: true },
  );

  const social: Social = {
    state,
    reload: () => void reload(),
    update: (change) => {
      state.value = change(state.value);
    },
    listen: (listener) => {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    onOpened: (listener) => {
      openedListeners.add(listener);
      return () => openedListeners.delete(listener);
    },
  };
  provide(SOCIAL_KEY, social);
  return social;
}

export function useSocial(): Social {
  const social = inject(SOCIAL_KEY, null);
  if (social === null) throw new Error("useSocial outside the profile page");
  return social;
}

/** Un geste d'amis : il s'annonce, puis relit la liste. */
export function useFriendAct(): (
  pending: Promise<{ ok: true } | { ok: false; message: string }>,
  done: string,
) => void {
  const notify = useToast();
  const { reload } = useSocial();
  return (pending, done) =>
    void pending.then((outcome) => {
      notify(outcome.ok ? done : outcome.message, outcome.ok);
      reload();
    });
}

/**
 * Ce qu'une conversation demande à la page de profil (`social/chat-context.ts`). Pas de
 * `watch` : une partie se regarde depuis le jeu, vers lequel la conversation renvoie.
 */
export function useChatContext(readOnly: () => boolean): ChatContext {
  return chatContextOf(useSocial(), readOnly);
}

/** Le même contexte, pour la page qui tient l'état social et ne peut donc pas l'injecter. */
export function chatContextOf(social: Social, readOnly: () => boolean): ChatContext {
  return {
    get readOnly() {
      return readOnly();
    },
    listen: social.listen,
    onOpened: social.onOpened,
    markRead: (friendId, messageIds) => {
      social.update((current) => readSome(current, friendId, messageIds.length));
      void friendsApi.markRead(friendId, messageIds).then((outcome) => {
        if (outcome.ok)
          social.update((current) => withUnread(current, friendId, outcome.value.unread));
      });
    },
    relation: (playerId) => relationTo(social.state.value, playerId),
    friends: () => social.state.value.overview?.friends ?? [],
    requestFriend: async (playerId) => {
      const outcome = await friendsApi.requestFriend(playerId);
      social.reload();
      return outcome.ok ? undefined : outcome.message;
    },
  };
}
