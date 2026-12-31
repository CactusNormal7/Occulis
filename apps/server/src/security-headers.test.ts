import { describe, expect, it } from "vitest";
import { SECURITY_HEADERS, withSecurityHeaders } from "./security-headers.js";

describe("withSecurityHeaders", () => {
  it("pose chaque en-tête de sécurité et garde le reste de la réponse", async () => {
    const original = new Response("corps", {
      status: 404,
      headers: { "Content-Type": "text/plain" },
    });

    const secured = withSecurityHeaders(original);

    expect(secured.status).toBe(404);
    expect(secured.headers.get("Content-Type")).toBe("text/plain");
    expect(await secured.text()).toBe("corps");
    for (const [name, value] of Object.entries(SECURITY_HEADERS)) {
      expect(secured.headers.get(name)).toBe(value);
    }
  });

  it("interdit d'encadrer la page", () => {
    const secured = withSecurityHeaders(new Response("ok"));

    expect(secured.headers.get("X-Frame-Options")).toBe("DENY");
    expect(secured.headers.get("Content-Security-Policy")).toContain("frame-ancestors 'none'");
  });

  it("sécurise aussi une redirection, dont les en-têtes sont figés", () => {
    const secured = withSecurityHeaders(Response.redirect("https://occulis.test/profile/", 302));

    expect(secured.status).toBe(302);
    expect(secured.headers.get("Location")).toBe("https://occulis.test/profile/");
    expect(secured.headers.get("X-Content-Type-Options")).toBe("nosniff");
  });
});
