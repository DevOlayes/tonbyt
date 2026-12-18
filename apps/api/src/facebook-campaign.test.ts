import { describe, expect, it } from "vitest";
import { normalizeFacebookGroupUrl, normalizeCampaignLink } from "./facebook-campaign";

describe("Facebook campaign input validation", () => {
  it("normalizes supported Facebook group URLs", () => {
    expect(normalizeFacebookGroupUrl("https://m.facebook.com/groups/123456/")).toBe("https://www.facebook.com/groups/123456/");
  });
  it("rejects non-group Facebook URLs and unrelated domains", () => {
    expect(normalizeFacebookGroupUrl("https://www.facebook.com/profile.php?id=1")).toBeNull();
    expect(normalizeFacebookGroupUrl("https://example.com/groups/123")).toBeNull();
  });
  it("accepts only safe HTTP(S) campaign links", () => {
    expect(normalizeCampaignLink("https://tonbyt.xyz")).toBe("https://tonbyt.xyz/");
    expect(normalizeCampaignLink("javascript:alert(1)")).toBeNull();
    expect(normalizeCampaignLink("https://user:pass@example.com")).toBeNull();
  });
});
