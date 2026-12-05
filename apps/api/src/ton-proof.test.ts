import { describe, expect, it } from "vitest";
import { verifyTonProof } from "./ton-proof";

const proof = {
  timestamp: Math.floor(Date.now() / 1000),
  domain: { lengthBytes: 15, value: "tonbyt.example" },
  signature: "AA==",
  payload: "server-nonce",
  state_init: "not-a-valid-boc",
};

describe("TON Connect proof guardrails", () => {
  it("rejects a network outside the configured network", async () => {
    await expect(verifyTonProof({
      address: "0:".padEnd(66, "0"),
      network: "-3",
      proof,
      expectedDomain: "tonbyt.example",
      expectedNetwork: "-239",
      expectedPayload: "server-nonce",
    })).resolves.toBe(false);
  });

  it("rejects a proof for a different domain", async () => {
    await expect(verifyTonProof({
      address: "0:".padEnd(66, "0"),
      network: "-239",
      proof,
      expectedDomain: "app.tonbyt.example",
      expectedNetwork: "-239",
      expectedPayload: "server-nonce",
    })).resolves.toBe(false);
  });

  it("rejects a replayed or mismatched server nonce", async () => {
    await expect(verifyTonProof({
      address: "0:".padEnd(66, "0"),
      network: "-239",
      proof,
      expectedDomain: "tonbyt.example",
      expectedNetwork: "-239",
      expectedPayload: "another-nonce",
    })).resolves.toBe(false);
  });
});
