// Run: node --test lib/workoutDraft/__tests__
import assert from "node:assert/strict";
import { test } from "node:test";
import { FSI, PDI, formatWodNotes } from "../formatComment.ts";

test("English only", () => {
  assert.equal(
    formatWodNotes(["Fran"], { 0: "95 lb thrusters" }),
    `${FSI}Fran${PDI}:\n${FSI}95 lb thrusters${PDI}`,
  );
});

test("Arabic only", () => {
  assert.equal(
    formatWodNotes(["تمرين اليوم"], { 0: "كان صعبا جدا" }),
    `${FSI}تمرين اليوم${PDI}:\n${FSI}كان صعبا جدا${PDI}`,
  );
});

test("mixed: Arabic name with English note and the reverse", () => {
  const out = formatWodNotes(["تمرين اليوم", "Fran"], {
    0: "Used 20 kg, scaled pull-ups",
    1: "كان صعبا 21-15-9",
  });
  assert.equal(
    out,
    `${FSI}تمرين اليوم${PDI}:\n${FSI}Used 20 kg, scaled pull-ups${PDI}\n\n` +
      `${FSI}Fran${PDI}:\n${FSI}كان صعبا 21-15-9${PDI}`,
  );
});

test("empty and whitespace-only notes are skipped; all empty gives empty string", () => {
  assert.equal(formatWodNotes(["A", "B", "C"], { 0: "", 1: "   \n", 2: "ok" }),
    `${FSI}C${PDI}:\n${FSI}ok${PDI}`);
  assert.equal(formatWodNotes(["A"], {}), "");
  assert.equal(formatWodNotes([], {}), "");
});

test("missing or blank WOD names fall back to WOD <n>", () => {
  const out = formatWodNotes(["", undefined, null], { 0: "a", 2: "c", 4: "e" });
  assert.equal(
    out,
    `${FSI}WOD 1${PDI}:\n${FSI}a${PDI}\n\n${FSI}WOD 3${PDI}:\n${FSI}c${PDI}\n\n${FSI}WOD 5${PDI}:\n${FSI}e${PDI}`,
  );
});

test("isolates are preserved and never stripped", () => {
  const out = formatWodNotes(["Fran"], { 0: "x" });
  assert.ok(out.includes("⁨") && out.includes("⁩"));
  assert.equal(out.split("⁨").length - 1, 2);
  assert.equal(out.split("⁩").length - 1, 2);
});

test("over the limit: notes shrink proportionally and the limit holds", () => {
  const notes = { 0: "a".repeat(600), 1: "b".repeat(300) };
  const out = formatWodNotes(["One", "Two"], notes, 400);
  assert.ok(out.length <= 400);
  assert.ok(out.includes(`${FSI}One${PDI}:`) && out.includes(`${FSI}Two${PDI}:`));
  const a = (out.match(/a/g) ?? []).length;
  const b = (out.match(/b/g) ?? []).length;
  assert.ok(a > b && a > 0 && b > 0);
});

test("within the limit nothing is cut", () => {
  const out = formatWodNotes(["One"], { 0: "short" }, 1000);
  assert.equal(out, `${FSI}One${PDI}:\n${FSI}short${PDI}`);
});

test("names alone over the limit still respect it", () => {
  const out = formatWodNotes(["n".repeat(50)], { 0: "x" }, 20);
  assert.ok(out.length <= 20);
});
