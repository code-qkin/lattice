import { describe, expect, it } from "vitest";
import { decryptVault, encryptVault } from "../src/encrypted-vault.js";

describe("encrypted vault", () => {
  it("round-trips records without exposing plaintext", () => {
    const file = encryptVault([{ secretRef: "vault://test/1", secret: "do-not-log" }], "a sufficiently long passphrase");
    expect(JSON.stringify(file)).not.toContain("do-not-log");
    expect(decryptVault(file, "a sufficiently long passphrase")).toEqual([{ secretRef: "vault://test/1", secret: "do-not-log" }]);
  });

  it("rejects the wrong passphrase", () => {
    const file = encryptVault([], "a sufficiently long passphrase");
    expect(() => decryptVault(file, "another sufficiently long passphrase")).toThrow();
  });
});
