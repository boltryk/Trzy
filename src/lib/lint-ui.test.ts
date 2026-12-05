import { describe, expect, it } from "vitest";
import { findHits } from "../../scripts/lint-ui.mjs";

// Reguły npm run lint:ui (scripts/lint-ui.mjs) na próbkach: co ma być trafieniem, a co nie.
describe("lint:ui findHits", () => {
  it.each([
    ['<div class="bg-(--x)">', "bg-(--x)"],
    ['<p class="text-(color:--brand)">', "text-(color:--brand)"],
    ['<div class="border-l-red-500">', "border-l-red-500"],
    ['<div class="border-x-slate-200">', "border-x-slate-200"],
    ['<div class="ring-offset-blue-200">', "ring-offset-blue-200"],
    ["const c = 'color-mix(in oklch, red, blue)';", "color-mix("],
    ["background: hwb(0 0% 0%);", "hwb("],
    ["<svg fill=#fff>", "#fff"],
    ['<div class="bg-[#fff]">', "bg-[#fff]"],
    ['<div class="w-[13px]">', "w-[13px]"],
    ['<div class="text-blue-500">', "text-blue-500"],
  ])("flaguje %s", (line, expected) => {
    expect(findHits(line).map((hit) => hit.match)).toContain(expected);
  });

  it.each([
    '<p class="text-rose-ink">',
    '<div class="bg-sky-surface">',
    '<path class="fill-rose-surface">',
    '<div class="bg-mint-surface">',
    '<a href="#tresc">',
    '<button class="aria-pressed:bg-card">',
    '<div class="bottom-safe-24 pb-safe-32">',
    '<button class="has-[>svg]:px-3 [&_svg]:size-4 data-[state=open]:bg-card">',
    "const total = a - (b + c);",
  ])("nie flaguje %s", (line) => {
    expect(findHits(line)).toEqual([]);
  });
});
