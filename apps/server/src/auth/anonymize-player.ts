import { anonymousHandle, handleKey } from "./handle.js";
import { forgetPlayer } from "../social/queries.js";

/**
 * Détache de la personne le profil d'un compte supprimé : pseudo anonyme, relations et
 * équipes préparées effacées. Le profil survit, car les logs de parties le référencent.
 *
 * Un échec est journalisé, jamais propagé : le compte est déjà parti, et le joueur ne doit
 * pas recevoir une erreur pour une suppression faite. Le ménage nocturne relance
 * l'anonymisation (`maintenance.ts`), rejouable sans risque.
 */
export async function anonymizePlayer(db: D1Database, playerId: string): Promise<void> {
  const handle = anonymousHandle(playerId);
  try {
    await db.batch([
      db
        .prepare(
          "UPDATE players SET handle = ?1, handle_key = ?2, handle_changed_at = ?3 WHERE id = ?4",
        )
        .bind(handle, handleKey(handle), Date.now(), playerId),
      ...forgetPlayer(db, playerId),
      db.prepare("DELETE FROM team_presets WHERE player_id = ?").bind(playerId),
    ]);
  } catch (cause) {
    console.error(
      JSON.stringify({ event: "anonymize-failed", player: playerId, cause: String(cause) }),
    );
  }
}
