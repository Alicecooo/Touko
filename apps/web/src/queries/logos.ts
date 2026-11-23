import type {
  ProviderKind,
  ProviderLogoRequest,
  ProviderLogosResult,
} from "@touko/client-contracts";
import type { Source } from "@/queries/sources";
import { useQuery } from "@tanstack/react-query";
import { MODEL_SOURCES, modelSource } from "@touko/client-contracts";
import { useMemo } from "react";
import { getWire } from "@/lib/wire";
import { useLlm } from "@/queries/llm";
import { useProviders } from "@/queries/providers";

// Model source logos, as models.dev draws them. The host finds each source's models.dev entry (by
// the gateway connector's provider, or by the source's address) and fetches the SVG; the page
// only asks, over the wire, and draws a letter for anything that has none.

/** The models.dev provider behind each gateway connector. */
const CONNECTOR_LOGOS: Readonly<Record<string, string>> = {
  codex: "openai",
  xai: "xai",
  gemini: "google",
};

export const logoKey = {
  provider: (id: string) => `provider:${id}`,
  connector: (id: string) => `connector:${id}`,
  kind: (kind: ProviderKind) => `kind:${kind}`,
};

/** Touko's monogram for its own model gateway, which has no models.dev entry. */
const TOUKO_LOGO_SVG = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><path d="M12 12h76v22H61v54H39V34H12z"/></svg>`;

const NONE: Record<string, string> = {};

/** How the host finds a source's logo: its kind's own, else by its address. */
function logoOfKind(
  kind: ProviderKind,
  baseUrl: string,
): Pick<ProviderLogoRequest, "id" | "baseUrl"> {
  const logo = modelSource(kind)?.logo;
  return logo === undefined ? { baseUrl } : { id: logo };
}

/** A listed source's logo, when there is one. */
export function logoOf(
  logos: Readonly<Record<string, string>>,
  source: Source,
): string | undefined {
  return logos[
    source.type === "account"
      ? logoKey.connector(source.connector.id)
      : logoKey.provider(source.provider.id)
  ];
}

/**
 * Every logo the page can show: the configured providers', the gateway connectors' and the
 * presets'. Asked once per set of sources; the host keeps what it fetched.
 */
export function useSourceLogos(): Record<string, string> {
  const { data } = useProviders();
  const llm = useLlm();
  const sources: ProviderLogoRequest[] = [
    ...llm.connectors.flatMap((connector) =>
      CONNECTOR_LOGOS[connector.id] === undefined
        ? []
        : [
            {
              key: logoKey.connector(connector.id),
              id: CONNECTOR_LOGOS[connector.id],
            },
          ],
    ),
    ...(Object.keys(MODEL_SOURCES) as ProviderKind[])
      .filter((kind) => kind !== "eta" && modelSource(kind)?.baseUrl)
      .map((kind) => ({
        key: logoKey.kind(kind),
        ...logoOfKind(kind, modelSource(kind)?.baseUrl ?? ""),
      })),
    ...(data?.providers ?? [])
      .filter((provider) => provider.kind !== "eta")
      .map((provider) => ({
        key: logoKey.provider(provider.id),
        ...logoOfKind(provider.kind, provider.baseUrl),
      })),
  ];
  // Touko's own sources draw its monogram; the host is not asked for it.
  const toukoKeys = [
    logoKey.kind("eta"),
    ...(data?.providers ?? [])
      .filter((provider) => provider.kind === "eta")
      .map((provider) => logoKey.provider(provider.id)),
  ];
  const query = useQuery({
    queryKey: ["wire", "providers", "logos", sources],
    enabled: data !== undefined,
    staleTime: Infinity,
    retry: false,
    // A source added or removed asks again; the logos already drawn stay meanwhile.
    placeholderData: (previous) => previous,
    queryFn: async () =>
      (
        await getWire().call<ProviderLogosResult>(
          "providers",
          "logos",
          {
            sources,
          },
          { timeoutMs: 60_000 },
        )
      ).logos,
  });
  const fetched = query.data ?? NONE;
  const toukoList = toukoKeys.join("\n");
  return useMemo(
    () => ({
      ...fetched,
      ...Object.fromEntries(
        toukoList.split("\n").map((key) => [key, TOUKO_LOGO_SVG]),
      ),
    }),
    [fetched, toukoList],
  );
}
