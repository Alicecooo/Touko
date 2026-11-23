import { describe, expect, it } from "vitest";
import { buildVersion } from "../scripts/build-version";

describe("buildVersion", () => {
  it("takes TOUKO_TUI_VERSION first", () => {
    expect(
      buildVersion({
        TOUKO_TUI_VERSION: "1.4.0",
        TOUKO_DAEMON_VERSION: "1.3.0",
      }),
    ).toBe("1.4.0");
  });

  it("takes TOUKO_DAEMON_VERSION, which the release workflow sets, when TOUKO_TUI_VERSION is unset or blank", () => {
    expect(buildVersion({ TOUKO_DAEMON_VERSION: "1.3.0" })).toBe("1.3.0");
    expect(
      buildVersion({
        TOUKO_TUI_VERSION: "  ",
        TOUKO_DAEMON_VERSION: " 1.3.0 ",
      }),
    ).toBe("1.3.0");
  });

  it("is dev when neither is set to anything", () => {
    expect(buildVersion({})).toBe("dev");
    expect(
      buildVersion({ TOUKO_TUI_VERSION: "", TOUKO_DAEMON_VERSION: " " }),
    ).toBe("dev");
  });
});
