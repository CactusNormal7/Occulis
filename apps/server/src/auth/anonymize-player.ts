import { anonymousHandle, handleKey } from "./handle.js";
import { forgetPlayer } from "../social/queries.js";

/**
 * Nettoie un profil de jeu dont le compte Better Auth vient d'être supprimé : le pseudo
 * devient anonyme, les relations et les presets partent. Pur pour les tests ; s'exécute
 * en `user.delete.after`, une fois la ligne `users` effacée.
 */
export function anonymizePlayerBatch(
  db: D1Database,
  playerId: string,
): D1PreparedStatement[] {
  const handle = anonymousHandle(playerId);
  return [
    db
      .prepare(
        "UPDATE players SET handle = ?1, handle_key = ?2, handle_changed_at = ?3 WHERE id = ?4",
      )
      .bind(handle, handleKey(handle), Date.now(), playerId),
    ...forgetPlayer(db, playerId),
    db.prepare("DELETE FROM team_presets WHERE player_id = ?").bind(playerId),
  ];
}

export async function anonymizePlayer(db: D1Database, playerId: string): Promise<void> {
  await db.batch(anonymizePlayerBatch(db, playerId));
}