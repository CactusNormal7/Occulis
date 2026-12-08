/**
 * Les en-têtes de sécurité posés sur toute réponse du Worker : routes `/api/*`, redirections
 * et pages servies par `env.ASSETS` (audit de sécurité du 2026-11-23, constat 2).
 *
 * Ils empêchent un site tiers d'encadrer le jeu, le profil ou le back-office (détournement de
 * clic sur « bannir » ou « révoquer les sessions ») et un navigateur de deviner un type de
 * contenu. Une politique de scripts complète (`script-src`) n'est pas posée ici : le script
 * de thème en ligne et le rendu Pixi demandent d'abord des essais dans le navigateur.
 */
export const SECURITY_HEADERS: Readonly<Record<string, string>> = {
  "Content-Security-Policy": "frame-ancestors 'none'; base-uri 'self'; object-src 'none'",
  "X-Frame-Options": "DENY",
  "X-Content-Type-Options": "nosniff",
  "Referrer-Policy": "strict-origin-when-cross-origin",
  "Permissions-Policy": "camera=(), microphone=(), geolocation=(), interest-cohort=()",
};

/**
 * La réponse, avec les en-têtes de sécurité. Une montée de WebSocket (101) est rendue
 * telle quelle : la recopier perdrait le socket. Les autres sont recopiées, car les en-têtes
 * d'une redirection ou d'une réponse de `fetch` ne sont pas modifiables.
 */
export function withSecurityHeaders(response: Response): Response {
  if (response.status === 101) return response;
  const secured = new Response(response.body, response);
  for (const [name, value] of Object.entries(SECURITY_HEADERS)) {
    secured.headers.set(name, value);
  }
  return secured;
}
