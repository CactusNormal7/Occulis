# Politique de sécurité

## Signaler une faille

Merci de **ne pas ouvrir d'issue publique** pour une faille de sécurité. Signalez-la en
privé par le formulaire de GitHub :
[Report a vulnerability](https://github.com/CactusNormal7/Occulis/security/advisories/new).

Décrivez ce que vous avez observé, comment le reproduire et ce qu'un attaquant pourrait en
tirer. Les signalements en français ou en anglais sont bienvenus.

## Ce qui suit un signalement

- Nous accusons réception sous 7 jours.
- Nous corrigeons d'abord ce qui touche les comptes, les sessions ou l'équité d'une partie
  (par exemple une fuite d'information hors de la ligne de vue).
- Nous vous tenons au courant de la correction et vous créditons dans l'avis publié, si
  vous le souhaitez.

## Périmètre

Le jeu, son serveur (Worker Cloudflare et Durable Objects), le site vitrine et ce dépôt.
Les tests d'intrusion qui dégradent le service pour les autres joueurs (déni de service,
spam, comptes en masse) sont hors périmètre.

Le fichier `/.well-known/security.txt` du jeu et du site renvoie ici. Sa date `Expires` est
à repousser chaque année.
