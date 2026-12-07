/**
 * Builds the results comment from per-WOD notes.
 *
 * Each block is two lines, wrapped in Unicode isolates so Arabic and English
 * text cannot reorder each other's punctuation or digits:
 *   FSI name PDI ":"
 *   FSI note PDI
 * Never strip or normalize the isolates.
 */

export const FSI = "⁨";
export const PDI = "⁩";

const trimSurrogate = (text: string): string => {
  const last = text.charCodeAt(text.length - 1);
  // Do not leave half of an emoji / surrogate pair at the cut.
  return last >= 0xd800 && last <= 0xdbff ? text.slice(0, -1) : text;
};

interface Block {
  header: string;
  note: string;
}

const render = (blocks: Block[]): string =>
  blocks.map((b) => `${b.header}\n${FSI}${b.note}${PDI}`).join("\n\n");

export function formatWodNotes(
  wodNames: readonly (string | null | undefined)[],
  notes: Readonly<Record<number, string>>,
  maxLength?: number,
): string {
  const noteIndexes = Object.keys(notes).map(Number);
  const count = Math.max(wodNames.length, ...noteIndexes.map((i) => i + 1), 0);

  const blocks: Block[] = [];
  for (let i = 0; i < count; i++) {
    const note = (notes[i] ?? "").trim();
    if (!note) continue;
    const name = (wodNames[i] ?? "").trim() || `WOD ${i + 1}`;
    blocks.push({ header: `${FSI}${name}${PDI}:`, note });
  }

  let text = render(blocks);
  if (maxLength === undefined || text.length <= maxLength) return text;

  // Too long: shrink every note in proportion to its length.
  const overhead = render(blocks.map((b) => ({ ...b, note: "" }))).length;
  const budget = maxLength - overhead;
  if (budget > 0) {
    const totalNote = blocks.reduce((sum, b) => sum + b.note.length, 0);
    text = render(
      blocks.map((b) => ({
        ...b,
        note: trimSurrogate(
          b.note.slice(0, Math.floor((b.note.length * budget) / totalNote)),
        ).trimEnd(),
      })),
    );
  }
  // Names alone can exceed the limit: still enforce it.
  return text.length > maxLength ? trimSurrogate(text.slice(0, maxLength)) : text;
}
