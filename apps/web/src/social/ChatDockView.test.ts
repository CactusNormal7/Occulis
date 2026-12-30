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

const BORIS: Friend = {
  id: "boris",
  handle: "Boris",
  online: true,
  since: 0,
  allowSpectators: true,
  unread: 0,
  matches: [],
};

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
const markRead = vi.fn<(friendId: string) => void>();
const warn = vi.spyOn(console, "warn");
let host: HTMLElement;
let hidden: boolean;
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

async function click(label: string) {
  const buttons = [...host.querySelectorAll("button")];
  const button = buttons.find((each) =>
    [each.getAttribute("aria-label"), each.textContent.trim()].includes(label),
  );
  if (button === undefined) throw new Error(`bouton introuvable : ${label}`);
  button.click();
  await vi.waitFor(() => expect(api.messages).toHaveBeenCalled());
  await new Promise((resolve) => setTimeout(resolve));
}

beforeEach(async () => {
  host = document.createElement("div");
  hidden = false;
  const island = mountIsland<ChatDockIsland>(host, ChatDockView);
  render = () =>
    island({
      locale: "en",
      friends: [BORIS],
      unread: 0,
      hidden,
      context: {
        readOnly: false,
        listen: (listener) => {
          listeners.add(listener);
          return () => listeners.delete(listener);
        },
        markRead,
        relation: () => "friend",
        friends: () => [BORIS],
        requestFriend: () => Promise.resolve(undefined),
      },
    });
  // Comme dans le jeu, marquer lu redessine l'îlot aussitôt.
  markRead.mockImplementation(() => render());
  serve(message("1"));
  render();
  host.querySelector<HTMLButtonElement>(".occ-dock__launcher")?.click();
  await new Promise((resolve) => setTimeout(resolve));
  await click("Messages");
});

afterEach(() => {
  expect(warn).not.toHaveBeenCalled();
  listeners.clear();
  vi.clearAllMocks();
});

describe("fenêtre de discussion", () => {
  it("marque lu le fil ouvert, puis chaque message qui y arrive", () => {
    expect(host.textContent).toContain("texte 1");
    expect(markRead).toHaveBeenCalledTimes(1);
    push(message("2"));
    expect(markRead).toHaveBeenCalledTimes(2);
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
    await new Promise((resolve) => setTimeout(resolve));
    expect(markRead).toHaveBeenCalledTimes(1);

    hidden = false;
    render();
    expect(host.textContent).toContain("texte 2");
    expect(markRead).toHaveBeenCalledTimes(2);
  });
});
