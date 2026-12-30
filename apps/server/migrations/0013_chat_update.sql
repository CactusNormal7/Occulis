-- Le chat s'enrichit : un message peut partager une chose (un replay, une partie en cours,
-- la fiche d'un joueur) et recevoir des réactions.
--
-- Le partage ne garde qu'une **référence** : ce qu'il montre (adversaire, résultat, pseudo)
-- est relu à chaque lecture (`social/queries.ts`). Une copie figée survivrait à un pseudo
-- changé ou à un compte supprimé, et le message montrerait ce qui n'existe plus.
-- `body` reste obligatoire : un partage sans texte l'écrit vide.
ALTER TABLE messages ADD COLUMN share_kind TEXT CHECK (share_kind IN ('replay', 'live', 'player'));

ALTER TABLE messages ADD COLUMN share_ref TEXT;

-- Une réaction par joueur et par message, prise dans une palette fixe (`social/chat.ts`).
-- Seuls les deux amis du fil réagissent ; la purge des messages emporte leurs réactions.
CREATE TABLE message_reactions (
  message_id TEXT NOT NULL REFERENCES messages(id) ON DELETE CASCADE,
  player_id  TEXT NOT NULL REFERENCES players(id),
  reaction   TEXT NOT NULL,
  created_at INTEGER NOT NULL,
  PRIMARY KEY (message_id, player_id)
);

CREATE INDEX message_reactions_by_player ON message_reactions (player_id);
