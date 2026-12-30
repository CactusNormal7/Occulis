import { env, exports } from "cloudflare:workers";
import { describe, expect, it } from "vitest";
import worker from "../index.js";
import {
  PASSWORD,
  SESSION_COOKIE,
  cookieFrom,
  post,
  signUp,
  startTestMatch,
  unique,
} from "../test-helpers.js";
import { anonymousHandle } from "./handle.js";

/**
 * L'anonymisation du profil dans workerd, par les vraies routes de suppression : c'est un
 * crochet de Better Auth qui la déclenche, et une vraie base qui l'exécute.
 */

const ORIGIN = "https://occulis.test";

interface Account {
  readonly handle: string;
  readonly cookie: string;
  readonly userId: string;
  readonly playerId: string;
}

async function account(prefix: string): Promise<Account> {
  const handle = unique(prefix);
  const cookie = await signUp(handle);
  const row = await env.DB.prepare("SELECT id, player_id FROM users WHERE name = ?")
    .bind(handle)
    .first<{ id: string; player_id: string }>();
  if (row === null) throw new Error(`compte introuvable : ${handle}`);
  return { handle, cookie, userId: row.id, playerId: row.player_id };
}

/** Un compte qui a joué, avec un ami, un message et une équipe préparée à effacer. */
async function accountWithTraces(prefix: string): Promise<Account> {
  const player = await account(prefix);
  const friend = await account("ami");
  await startTestMatch(player.playerId, friend.playerId);
  const [low, high] = [player.playerId, friend.playerId].sort();
  const now = Date.now();
  await env.DB.batch([
    env.DB.prepare(
      "INSERT INTO friendships (player_low, player_high, created_at) VALUES (?, ?, ?)",
    ).bind(low, high, now),
    env.DB.prepare(
      "INSERT INTO messages (id, sender, recipient, body, created_at) VALUES (?, ?, ?, 'm', ?)",
    ).bind(crypto.randomUUID(), player.playerId, friend.playerId, now),
    env.DB.prepare(
      `INSERT INTO team_presets (id, player_id, name, scenario, ruleset_version, team, created_at, updated_at)
       VALUES (?, ?, 'p', 's', 'v', '[]', ?, ?)`,
    ).bind(crypto.randomUUID(), player.playerId, now, now),
  ]);
  return player;
}

/** La suppression par le joueur : la demande, puis le lien reçu par courrier. */
async function deleteOwnAccount({ cookie, userId }: Account): Promise<Response> {
  expect((await post("/api/auth/delete-user", { callbackURL: "/" }, cookie)).status).toBe(200);
  const stored = await env.DB.prepare(
    "SELECT identifier FROM verifications WHERE value = ? AND identifier LIKE 'delete-account-%'",
  )
    .bind(userId)
    .first<{ identifier: string }>();
  const token = (stored?.identifier ?? "").replace("delete-account-", "");
  return exports.default.fetch(
    `${ORIGIN}/api/auth/delete-user/callback?token=${token}&callbackURL=/`,
    { headers: { Cookie: cookie }, redirect: "manual" },
  );
}

/** Ce qui reste d'un joueur en base. */
async function tracesOf({ userId, playerId }: Account) {
  return env.DB.prepare(
    `SELECT handle, handle_key,
            (SELECT COUNT(*) FROM users WHERE id = ?2) AS accounts,
            (SELECT COUNT(*) FROM friendships WHERE player_low = ?1 OR player_high = ?1) AS friends,
            (SELECT COUNT(*) FROM messages WHERE sender = ?1) AS messages,
            (SELECT COUNT(*) FROM team_presets WHERE player_id = ?1) AS presets
     FROM players WHERE id = ?1`,
  )
    .bind(playerId, userId)
    .first();
}

function anonymized({ playerId }: Account) {
  const handle = anonymousHandle(playerId);
  return { handle, handle_key: handle, accounts: 0, friends: 0, messages: 0, presets: 0 };
}

describe("anonymisation du profil d'un compte supprimé", () => {
  it("suit la suppression par le joueur", async () => {
    const player = await accountWithTraces("lucie");

    expect((await deleteOwnAccount(player)).status).toBe(302);

    expect(await tracesOf(player)).toEqual(anonymized(player));
  });

  it("suit la suppression par un administrateur", async () => {
    const player = await accountWithTraces("marc");
    const admin = await account("chef");
    await env.DB.prepare("UPDATE users SET role = 'admin' WHERE id = ?").bind(admin.userId).run();
    // La session de l'inscription porte le rôle d'avant la promotion : on en ouvre une neuve.
    const cookie = cookieFrom(
      await post("/api/auth/sign-in/email", {
        email: `${admin.handle}@occulis.test`,
        password: PASSWORD,
      }),
    );

    const removed = await post("/api/auth/admin/remove-user", { userId: player.userId }, cookie);

    expect(removed.status).toBe(200);
    expect(await tracesOf(player)).toEqual(anonymized(player));
  });

  it("est rattrapée par le ménage nocturne quand elle a échoué", async () => {
    const player = await accountWithTraces("nadia");
    // La panne : la base refuse le changement de pseudo, une fois le compte déjà parti.
    await env.DB.prepare(
      `CREATE TRIGGER panne BEFORE UPDATE OF handle ON players
       BEGIN SELECT RAISE(ABORT, 'panne'); END`,
    ).run();
    const deleted = await deleteOwnAccount(player);
    await env.DB.prepare("DROP TRIGGER panne").run();
    // Le compte est bien parti : le joueur n'a pas à voir la panne, ni à garder son cookie.
    expect(deleted.status).toBe(302);
    const cleared = deleted.headers
      .getSetCookie()
      .find((cookie) => cookie.startsWith(`${SESSION_COOKIE}=`));
    expect(cleared).toMatch(/^[^=]+=;.*max-age=0/i);
    expect(await tracesOf(player)).toMatchObject({ handle: player.handle, accounts: 0 });

    await env.DB.prepare("UPDATE players SET created_at = 0 WHERE id = ?")
      .bind(player.playerId)
      .run();
    await worker.scheduled({} as ScheduledController, env);

    expect(await tracesOf(player)).toEqual(anonymized(player));
  });
});
