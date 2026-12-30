// @vitest-environment happy-dom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { ChatMessage, Friend, SocialServerMessage } from "@occulis/protocol";
import { mountIsland } from "../app/island.js";
import type { ChatDockIsland } from "../app/islands.js";
import * as api from "./api.js";
import ChatDockView from "./ChatDockView.vue";

/**
 * Quand un message reçu est montré, et quand il est marqué lu : cela tient au montage de la
 * fenêtre, pas à une fonction pure, d'où un test sur la fenêtre montée comme dans le jeu.
 */
vi.mock("./api.js", async (original) => ({
  ...(await original<typeof api>()),
  messages: vi.fn(),
}));

const DAN: Friend = {
  id: "dan",
  handle: "Dan",
  online: true,
  since: 0,
  allowSpectators: true,
  unread: 0,
  matches: [],
};
const BORIS: Friend = { ...DAN, id: "boris", handle: "Boris" };

function message(id: string): ChatMessage {
  return {
    id,
    sender: "boris",
    recipient: "anne",
    body: `texte ${id}`,
    createdAt: Number(id),
    readAt: null,
    share: null,
    reactions: [],
  };
}

const listeners = new Set<(pushed: SocialServerMessage) => void>();
const openedListeners = new Set<() => void>();
const markRead = vi.fn<(friendId: string, messageIds: readonly string[]) => void>();
const warn = vi.spyOn(console, "warn");
let host: HTMLElement;
let hidden: boolean;
let unread: number;
let render: () => void;

function serve(...thread: ChatMessage[]) {
  vi.mocked(api.messages).mockResolvedValue({
    ok: true,
    value: { messages: thread, hasMore: false },
  });
}

function push(received: ChatMessage) {
  for (const listener of listeners) listener({ kind: "message", message: received });
}

/** Une lecture du fil qui attend qu'on y réponde. */
function serveLater() {
  let answer: (...thread: ChatMessage[]) => void = () => undefined;
  const pending = new Promise<Awaited<ReturnType<typeof api.messages>>>((resolve) => {
    answer = (...thread) => resolve({ ok: true, value: { messages: thread, hasMore: false } });
  });
  vi.mocked(api.messages).mockReturnValueOnce(pending);
  return answer;
}

const settle = () => new Promise((resolve) => setTimeout(resolve));
const lastRead = () => markRead.mock.lastCall?.[1];

async function click(label: string, within: ParentNode = host) {
  const buttons = [...within.querySelectorAll("button")];
  const button = buttons.find((each) =>
    [each.getAttribute("aria-label"), each.textContent.trim()].includes(label),
  );
  if (button === undefined) throw new Error(`bouton introuvable : ${label}`);
  button.click();
  await settle();
}

/** Ouvre la conversation avec un ami, depuis la liste. */
async function choose(friend: Friend) {
  const row = [...host.querySelectorAll("li")].find((each) =>
    each.textContent.includes(friend.handle),
  );
  if (row === undefined) throw new Error(`ami introuvable : ${friend.handle}`);
  await click("Messages", row);
}

beforeEach(async () => {
  host = document.createElement("div");
  hidden = false;
  unread = 0;
  const island = mountIsland<ChatDockIsland>(host, ChatDockView);
  render = () =>
    island({
      locale: "en",
      friends: [{ ...BORIS, unread }, DAN],
      unread: 0,
      hidden,
      context: {
        readOnly: false,
        listen: (listener) => {
          listeners.add(listener);
          return () => listeners.delete(listener);
        },
        onOpened: (listener) => {
          openedListeners.add(listener);
          return () => openedListeners.delete(listener);
        },
        markRead,
        relation: () => "friend",
        friends: () => [{ ...BORIS, unread }, DAN],
        requestFriend: () => Promise.resolve(undefined),
      },
    });
  // Comme dans le jeu, marquer lu redessine l'îlot aussitôt.
  markRead.mockImplementation(() => render());
  serve(message("1"));
  render();
  await click("Messages");
  await choose(BORIS);
});

afterEach(() => {
  expect(warn).not.toHaveBeenCalled();
  listeners.clear();
  openedListeners.clear();
  vi.clearAllMocks();
});

describe("fenêtre de discussion", () => {
  it("marque lu le fil ouvert, puis chaque message qui y arrive", async () => {
    expect(host.textContent).toContain("texte 1");
    expect(lastRead()).toEqual(["1"]);
    push(message("2"));
    await settle();
    expect(lastRead()).toEqual(["2"]);
  });

  it("ne marque pas lu un message manqué, et l'affiche quand le canal se rouvre", async () => {
    push(message("3"));
    await settle();
    expect(lastRead()).toEqual(["3"]);

    serve(message("1"), message("2"), message("3"));
    for (const listener of openedListeners) listener();
    await settle();
    expect(host.textContent).toContain("texte 2");
    expect(markRead.mock.calls.flatMap(([, ids]) => ids)).toContain("2");
  });

  it("retrouve un message arrivé pendant la lecture du fil", async () => {
    await click("Close messages");
    const answer = serveLater();
    await click("Messages");
    unread = 1;
    push(message("2"));
    const seen = { ...message("1"), readAt: 5 };
    serve(seen, message("2"));
    answer(seen);
    await settle();
    expect(host.textContent).toContain("texte 2");
    expect(lastRead()).toEqual(["2"]);
  });

  it("ne montre que la dernière conversation demandée", async () => {
    await click("Conversations");
    const answerBoris = serveLater();
    await choose(BORIS);
    serve({ ...message("9"), sender: "dan" });
    await choose(DAN);
    answerBoris(message("1"));
    await settle();
    expect(host.querySelector("h2")?.textContent).toBe("Dan");
    expect(host.textContent).toContain("texte 9");
  });

  it("abandonne la lecture en cours quand on revient à la liste ou qu'on referme", async () => {
    await click("Conversations");
    const answer = serveLater();
    await choose(BORIS);
    await click("Close messages");
    answer(message("1"));
    await settle();
    await click("Messages");
    expect(host.querySelector("h2")?.textContent).toBe("Messages");
  });

  it("relit le fil à la réouverture : un message reçu entre-temps y est", async () => {
    await click("Close messages");
    push(message("2"));
    expect(markRead).toHaveBeenCalledTimes(1);

    serve(message("1"), message("2"));
    await click("Messages");
    expect(host.textContent).toContain("texte 2");
    expect(markRead).toHaveBeenCalledTimes(2);
  });

  it("revient à la liste, sans rien marquer lu, si la relecture échoue", async () => {
    await click("Close messages");
    vi.mocked(api.messages).mockResolvedValue({ ok: false, message: "hors ligne" });
    await click("Messages");
    expect(host.textContent).toContain("hors ligne");
    expect(host.textContent).toContain("Boris");
    expect(host.textContent).not.toContain("texte 1");
    expect(markRead).toHaveBeenCalledTimes(1);
  });

  it("ne marque rien lu tant qu'une partie la masque, puis le fait quand elle reparaît", async () => {
    hidden = true;
    render();
    push(message("2"));
    await settle();
    expect(markRead).toHaveBeenCalledTimes(1);

    hidden = false;
    render();
    await settle();
    expect(host.textContent).toContain("texte 2");
    expect(lastRead()).toEqual(["2"]);
  });
});
