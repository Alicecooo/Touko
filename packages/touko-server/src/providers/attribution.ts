import type { ProviderHeaders } from "@touko/client-contracts";
import { applyProviderHeaders, sanitizeProviderHeaders } from "./config-types";

declare const TOUKO_HOST_VERSION: string | undefined;

/** The host build defines this token; source runs identify themselves as dev. */
export const TOUKO_USER_AGENT = `touko/${typeof TOUKO_HOST_VERSION === "string" ? TOUKO_HOST_VERSION : "dev"}`;

/** Defaults shared by generation, discovery and connection checks. */
export function attributionHeaders(
  baseUrl: string,
  configured?: ProviderHeaders,
): Record<string, string> {
  const defaults: Record<string, string> = { "User-Agent": TOUKO_USER_AGENT };
  // Attribution is scoped to the official endpoint, never a look-alike or a custom proxy.
  if (new URL(baseUrl).origin === "https://openrouter.ai") {
    defaults["HTTP-Referer"] = "https://github.com/Alicecooo/Touko";
    defaults["X-OpenRouter-Title"] = "Touko";
  }
  return applyProviderHeaders(defaults, sanitizeProviderHeaders(configured));
}
