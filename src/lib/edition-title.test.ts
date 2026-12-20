import { describe, expect, it } from "vitest";
import { editionTitle } from "@/lib/edition-title";

describe("editionTitle", () => {
  it("acrescenta o ano quando o nome não termina com ele", () => {
    expect(editionTitle("Lucas Awards", 2026)).toBe("Lucas Awards 2026");
  });

  it("não repete o ano quando o nome já termina com ele", () => {
    expect(editionTitle("Lucas Awards 2026", 2026)).toBe("Lucas Awards 2026");
    expect(editionTitle("Lucas Awards 2026  ", 2026)).toBe("Lucas Awards 2026  ");
  });

  it("repete o ano quando o nome termina com outro ano", () => {
    expect(editionTitle("Lucas Awards 2025", 2026)).toBe("Lucas Awards 2025 2026");
  });
});
