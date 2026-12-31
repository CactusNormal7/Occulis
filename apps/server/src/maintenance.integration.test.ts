import { env } from "cloudflare:workers";
import { describe, expect, it } from "vitest";
import { anonymousHandle } from "./auth/handle.js";
import worker from "./index.js";

/**
 * Le ménage nocturne. Il mérite un test parce que rien ne signalerait sa panne : une
 * purge qui ne supprime rien laisse un service parfaitement fonctionnel, avec des
 * tables qui enflent. C'est exactement ce qui se produisait tant que les échéances
 * étaient comparées à un nombre de millisecondes, quand Better Auth y range du texte
 * ISO 8601 — et SQLite classe tout entier avant tout texte, donc la condition était
 * fausse pour toutes les lignes.
 */
async function sweep(): Promise<void> {
  // Le gestionnaire ignore son contrôleur et son contexte : il n'a rien à programmer
  // au-delà de sa propre requête, et tout ce qu'il fait est attendu ici.
  await worker.scheduled({} as ScheduledController, env);
}

async function seedUser(id: string): Promise<void> {
  const now = new Date().toISOString();
  await env.DB.prepare("INSERT INTO players (id, handle, created_at) VALUES (?, ?, ?)")
    .bind(`player-${id}`, `menage-${id}`, Date.now())
    .run();
  await env.DB.prepare(
    "INSERT INTO users (id, name, email, email_verified, created_at, updated_at, player_id) VALUES (?, ?, ?, 1, ?, ?, ?)",
  )
    .bind(id, `menage-${id}`, `${id}@occulis.test`, now, now, `player-${id}`)
    .run();
}

async function seedSession(id: string, userId: string, expiresAt: Date): Promise<void> {
  const now = new Date().toISOString();
  await env.DB.prepare(
    "INSERT INTO sessions (id, token, user_id, expires_at, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?)",
  )
    .bind(id, `jeton-${id}`, userId, expiresAt.toISOString(), now, now)
    .run();
}

const HOUR_MS = 60 * 60 * 1000;

describe("ménage périodique", () => {
  it("supprime les sessions périmées et garde les vivantes", async () => {
    await seedUser("menage-sessions");
    await seedSession("perimee", "menage-sessions", new Date(Date.now() - HOUR_MS));
    await seedSession("vivante", "menage-sessions", new Date(Date.now() + HOUR_MS));

    await sweep();

    const remaining = await env.DB.prepare("SELECT id FROM sessions WHERE user_id = ?")
      .bind("menage-sessions")
      .all<{ id: string }>();
    expect(remaining.results.map((row) => row.id)).toEqual(["vivante"]);
  });

  it("supprime les jetons de vérification expirés", async () => {
    const now = new Date().toISOString();
    await env.DB.batch([
      env.DB.prepare(
        "INSERT INTO verifications (id, identifier, value, expires_at, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?)",
      ).bind(
        "verif-morte",
        "mort@occulis.test",
        "x",
        new Date(Date.now() - HOUR_MS).toISOString(),
        now,
        now,
      ),
      env.DB.prepare(
        "INSERT INTO verifications (id, identifier, value, expires_at, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?)",
      ).bind(
        "verif-vive",
        "vif@occulis.test",
        "x",
        new Date(Date.now() + HOUR_MS).toISOString(),
        now,
        now,
      ),
    ]);

    await sweep();

    const remaining = await env.DB.prepare(
      "SELECT id FROM verifications WHERE id IN ('verif-morte', 'verif-vive')",
    ).all<{ id: string }>();
    expect(remaining.results.map((row) => row.id)).toEqual(["verif-vive"]);
  });

  it("supprime les compteurs de débit retombés et garde les récents", async () => {
    await env.DB.batch([
      env.DB.prepare(
        "INSERT INTO rate_limits (id, key, count, lastRequest) VALUES (?, ?, ?, ?)",
      ).bind("debit-vieux", "10.0.0.1|/sign-in/email", 5, Date.now() - 48 * HOUR_MS),
      env.DB.prepare(
        "INSERT INTO rate_limits (id, key, count, lastRequest) VALUES (?, ?, ?, ?)",
      ).bind("debit-recent", "10.0.0.2|/sign-in/email", 5, Date.now()),
    ]);

    await sweep();

    const remaining = await env.DB.prepare(
      "SELECT id FROM rate_limits WHERE id IN ('debit-vieux', 'debit-recent')",
    ).all<{ id: string }>();
    expect(remaining.results.map((row) => row.id)).toEqual(["debit-recent"]);
  });

  it("convertit les millisecondes en texte ISO comme le fait la bibliothèque", async () => {
    // La migration 0004 reprend les comptes existants en traduisant leurs horodatages
    // avec cette expression exacte. Si elle cessait de produire le format que Better
    // Auth relit, les comptes d'avant la migration porteraient des dates fausses.
    const converted = await env.DB.prepare(
      "SELECT strftime('%Y-%m-%dT%H:%M:%fZ', ? / 1000.0, 'unixepoch') AS iso",
    )
      .bind(Date.UTC(2026, 8, 6, 11, 4, 7, 26))
      .first<{ iso: string }>();

    expect(converted?.iso).toBe("2026-09-06T11:04:07.026Z");
  });

  it("supprime les profils orphelins anciens, et seulement eux", async () => {
    const old = Date.now() - 2 * 24 * HOUR_MS;
    const insert = env.DB.prepare("INSERT INTO players (id, handle, created_at) VALUES (?, ?, ?)");
    await env.DB.batch([
      insert.bind("orphelin-ancien", "orphelin-ancien", old),
      insert.bind("orphelin-recent", "orphelin-recent", Date.now()),
      insert.bind("orphelin-joueur", "orphelin-joueur", old),
      insert.bind("orphelin-adverse", "orphelin-adverse", old),
    ]);
    // Un profil sans compte mais qui a joué reste : ses parties doivent rester rejouables.
    await env.DB.prepare(
      "INSERT INTO matches (id, player_a, player_b, ruleset_version, scenario, started_at) VALUES (?, ?, ?, 'v', 's', ?)",
    )
      .bind("partie-orphelins", "orphelin-joueur", "orphelin-adverse", old)
      .run();
    await seedUser("menage-profil");

    await sweep();

    const remaining = await env.DB.prepare(
      "SELECT id FROM players WHERE id LIKE 'orphelin-%' OR id = 'player-menage-profil' ORDER BY id",
    ).all<{ id: string }>();
    expect(remaining.results.map((row) => row.id)).toEqual([
      "orphelin-adverse",
      "orphelin-joueur",
      "orphelin-recent",
      "player-menage-profil",
    ]);
  });

  it("anonymise le profil sans compte qui a joué, et lui seul", async () => {
    const old = Date.now() - 2 * 24 * HOUR_MS;
    const insert = env.DB.prepare(
      "INSERT INTO players (id, handle, created_at, handle_changed_at) VALUES (?, ?, ?, 1)",
    );
    await env.DB.batch([
      insert.bind("rattrapage-joueur", "Rattrapage-Joueur", old),
      insert.bind("rattrapage-recent", "rattrapage-recent", Date.now()),
      insert.bind("rattrapage-compte", "rattrapage-compte", old),
      insert.bind("rattrapage-fait", "deleted-fait", old),
    ]);
    const now = new Date().toISOString();
    const match = env.DB.prepare(
      "INSERT INTO matches (id, player_a, player_b, ruleset_version, scenario, started_at) VALUES (?, ?, ?, 'v', 's', ?)",
    );
    await env.DB.batch([
      env.DB.prepare(
        "INSERT INTO users (id, name, email, email_verified, created_at, updated_at, player_id) VALUES ('rattrapage', 'rattrapage-compte', 'rattrapage@occulis.test', 1, ?, ?, 'rattrapage-compte')",
      ).bind(now, now),
      match.bind("rattrapage-1", "rattrapage-joueur", "rattrapage-compte", old),
      match.bind("rattrapage-2", "rattrapage-fait", "rattrapage-recent", old),
      env.DB.prepare(
        "INSERT INTO friendships (player_low, player_high, created_at) VALUES ('rattrapage-compte', 'rattrapage-joueur', ?)",
      ).bind(old),
      env.DB.prepare(
        `INSERT INTO team_presets (id, player_id, name, scenario, ruleset_version, team, created_at, updated_at)
         VALUES ('rattrapage-preset', 'rattrapage-joueur', 'p', 's', 'v', '[]', ?, ?)`,
      ).bind(old, old),
    ]);
    const read = async () =>
      (
        await env.DB.prepare(
          "SELECT id, handle, handle_changed_at FROM players WHERE id LIKE 'rattrapage-%' ORDER BY id",
        ).all<{ id: string; handle: string; handle_changed_at: number }>()
      ).results;

    await sweep();

    const anonymous = anonymousHandle("rattrapage-joueur");
    const swept = await read();
    expect(swept).toEqual([
      { id: "rattrapage-compte", handle: "rattrapage-compte", handle_changed_at: 1 },
      { id: "rattrapage-fait", handle: "deleted-fait", handle_changed_at: 1 },
      { id: "rattrapage-joueur", handle: anonymous, handle_changed_at: expect.any(Number) },
      { id: "rattrapage-recent", handle: "rattrapage-recent", handle_changed_at: 1 },
    ]);
    const left = await env.DB.prepare(
      `SELECT (SELECT COUNT(*) FROM friendships WHERE player_high = 'rattrapage-joueur') AS friends,
              (SELECT COUNT(*) FROM team_presets WHERE player_id = 'rattrapage-joueur') AS presets,
              (SELECT handle_key FROM players WHERE id = 'rattrapage-joueur') AS handle_key`,
    ).first();
    expect(left).toEqual({ friends: 0, presets: 0, handle_key: anonymous });

    // Un second passage ne réécrit rien : la date posée à la main le montrerait.
    await env.DB.prepare(
      "UPDATE players SET handle_changed_at = 1 WHERE id = 'rattrapage-joueur'",
    ).run();
    await sweep();
    expect(await read()).toEqual(swept.map((row) => ({ ...row, handle_changed_at: 1 })));
  });

  it("borne le rattrapage par nuit, et le finit les nuits suivantes", async () => {
    const old = Date.now() - 2 * 24 * HOUR_MS;
    const ids = Array.from({ length: 60 }, (_, index) => `${index + 100}-retard`);
    await env.DB.batch(
      ids.flatMap((id) => [
        env.DB.prepare("INSERT INTO players (id, handle, created_at) VALUES (?, ?, ?)").bind(
          id,
          id,
          old,
        ),
        env.DB.prepare(
          "INSERT INTO matches (id, player_a, player_b, ruleset_version, scenario, started_at) VALUES (?1, ?1, ?1, 'v', 's', ?2)",
        ).bind(id, old),
      ]),
    );
    const readable = async () =>
      (
        await env.DB.prepare(
          "SELECT COUNT(*) AS total FROM players WHERE handle LIKE '%-retard'",
        ).first<{ total: number }>()
      )?.total;

    await sweep();
    expect(await readable()).toBe(10);
    await sweep();
    expect(await readable()).toBe(0);
  });

  it("calcule la clé d'unicité des pseudos que la migration n'a pas su remplir", async () => {
    // Un pseudo hors ASCII d'avant la migration 0011 : SQLite ne sait pas en retirer l'accent.
    const id = `cle-${crypto.randomUUID()}`;
    await env.DB.prepare("INSERT INTO players (id, handle, created_at) VALUES (?, ?, ?)")
      .bind(id, `Éloïse-${id.slice(4, 10)}`, Date.now())
      .run();

    await sweep();

    const row = await env.DB.prepare("SELECT handle_key FROM players WHERE id = ?")
      .bind(id)
      .first<{ handle_key: string }>();
    expect(row?.handle_key).toBe(`eloise-${id.slice(4, 10)}`);
  });

  it("supprime un orphelin qui a laissé un preset, sans bloquer les autres purges", async () => {
    // Un compte supprimé sans avoir joué : son profil reste, avec l'équipe qu'il avait
    // préparée — dont la clé étrangère retenait le profil, et avec lui tout le ménage.
    const old = Date.now() - 2 * 24 * HOUR_MS;
    await env.DB.prepare("INSERT INTO players (id, handle, created_at) VALUES (?, ?, ?)")
      .bind("orphelin-preset", "orphelin-preset", old)
      .run();
    await env.DB.prepare(
      `INSERT INTO team_presets (id, player_id, name, scenario, ruleset_version, team, created_at, updated_at)
       VALUES (?, ?, 'p', 's', 'v', '[]', ?, ?)`,
    )
      .bind("preset-orphelin", "orphelin-preset", old, old)
      .run();
    await seedUser("menage-messages");
    await seedUser("menage-messages-ami");
    const message = env.DB.prepare(
      "INSERT INTO messages (id, sender, recipient, body, created_at) VALUES (?, ?, ?, 'm', ?)",
    );
    await env.DB.batch([
      message.bind(
        "message-ancien",
        "player-menage-messages",
        "player-menage-messages-ami",
        Date.now() - 91 * 24 * HOUR_MS,
      ),
      message.bind(
        "message-recent",
        "player-menage-messages",
        "player-menage-messages-ami",
        Date.now(),
      ),
    ]);

    await sweep();

    const orphan = await env.DB.prepare("SELECT id FROM players WHERE id = ?")
      .bind("orphelin-preset")
      .first();
    expect(orphan).toBeNull();
    const messages = await env.DB.prepare("SELECT id FROM messages WHERE sender = ? ORDER BY id")
      .bind("player-menage-messages")
      .all<{ id: string }>();
    expect(messages.results.map((row) => row.id)).toEqual(["message-recent"]);
  });
});
