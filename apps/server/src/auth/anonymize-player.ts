import { anonymousHandle, handleKey } from "./handle.js";
import { forgetPlayer } from "../social/queries.js";

/**
 * Détache de la personne le profil d'un compte supprimé : pseudo anonyme, relations et
 * équipes préparées effacées. Le profil survit, car les logs de parties le référencent.
 * Rejouable sans risque : le ménage nocturne la relance si elle a échoué (`maintenance.ts`).
 */
export async function anonymizePlayer(db: D1Database, playerId: string): Promise<void> {
  const handle = anonymousHandle(playerId);
  await db.batch([
    db
      .prepare(
        "UPDATE players SET handle = ?1, handle_key = ?2, handle_changed_at = ?3 WHERE id = ?4",
      )
      .bind(handle, handleKey(handle), Date.now(), playerId),
    ...forgetPlayer(db, playerId),
    db.prepare("DELETE FROM team_presets WHERE player_id = ?").bind(playerId),
  ]);
}
