// @vitest-environment happy-dom
import { computed } from "vue";
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { Friend, FriendsOverview } from "@occulis/protocol";
import { openSocial } from "../net/social-channel.js";
import * as api from "../social/api.js";
import { Friends } from "./friends.js";

vi.mock("../net/social-channel.js", () => ({ openSocial: vi.fn(() => ({ close: vi.fn() })) }));
vi.mock("../social/api.js", async (original) => ({
  ...(await original<typeof api>()),
  overview: vi.fn(),
  requestFriend: vi.fn(),
  markRead: vi.fn(),
}));

const BORIS: Friend = {
  id: "boris",
  handle: "Boris",
  online: true,
  since: 0,
  allowSpectators: true,
  unread: 3,
  matches: [],
};
const OVERVIEW: FriendsOverview = { friends: [BORIS], incoming: [], outgoing: [], blocked: [] };

function serve(change: Partial<FriendsOverview> = {}) {
  vi.mocked(api.overview).mockResolvedValue({ ok: true, value: { ...OVERVIEW, ...change } });
}

const settle = () => new Promise((resolve) => setTimeout(resolve));

async function opened() {
  const friends = new Friends(
    {
      root: document.createElement("div"),
      challenges: document.createElement("ul"),
      list: document.createElement("ul"),
      empty: document.createElement("p"),
    },
    {
      stage: () => ({ kind: "menu" }),
      go: vi.fn(),
      notify: vi.fn(),
      playable: () => true,
      matched: vi.fn(),
      watch: vi.fn(),
      readOnly: () => false,
      dockHidden: () => false,
      changed: vi.fn(),
    },
  );
  friends.sync();
  await friends.reload();
  const context = friends.dock()?.context;
  if (context === undefined) throw new Error("fenêtre de discussion absente");
  return { friends, context };
}

beforeEach(() => serve());

describe("ce qu'une conversation lit du jeu", () => {
  it("suit la relation à un joueur après une demande d'ami", async () => {
    const { context } = await opened();
    // Un `computed`, comme dans la carte d'un joueur partagé : il ne suit qu'un état réactif.
    const relation = computed(() => context.relation("chloe"));
    expect(relation.value).toBe("none");

    vi.mocked(api.requestFriend).mockResolvedValue({ ok: true, value: { relation: "outgoing" } });
    serve({ outgoing: [{ id: "chloe", handle: "Chloe", createdAt: 1 }] });
    await context.requestFriend("chloe");
    await settle();
    expect(relation.value).toBe("outgoing");
  });

  it("baisse le compteur des messages vus, puis reprend celui du serveur", async () => {
    const { friends, context } = await opened();
    vi.mocked(api.markRead).mockResolvedValue({ ok: true, value: { read: 1, unread: 1 } });
    context.markRead("boris", ["m-1"]);
    expect(friends.dock()?.unread).toBe(2);
    await settle();
    expect(friends.dock()?.unread).toBe(1);
  });

  it("annonce l'ouverture du canal une fois la liste relue", async () => {
    const { friends, context } = await opened();
    let unread: number | undefined;
    context.onOpened(() => (unread = friends.dock()?.unread));
    serve({ friends: [{ ...BORIS, unread: 4 }] });
    vi.mocked(openSocial).mock.lastCall?.[2]?.("open");
    await settle();
    expect(unread).toBe(4);
  });
});
