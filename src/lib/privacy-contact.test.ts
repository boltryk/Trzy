import { describe, expect, it } from "vitest";
import { z } from "astro/zod";

import { PRIVACY_CONTACT } from "./privacy-contact";

describe("PRIVACY_CONTACT", () => {
  it("polityka prywatności podaje imię, nazwisko i działający format adresu", () => {
    expect(PRIVACY_CONTACT.name.trim()).toMatch(/^\S+ \S+/);
    expect(z.email().safeParse(PRIVACY_CONTACT.email).success).toBe(true);
  });
});
