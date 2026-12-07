/**
 * Pure draft persistence for an in-progress workout (notes + completed WODs).
 * The storage is injected so it can be tested without React Native.
 */

export interface StorageLike {
  getItem(key: string): Promise<string | null>;
  setItem(key: string, value: string): Promise<void>;
  removeItem(key: string): Promise<void>;
}

export interface WorkoutDraft {
  /** Note text keyed by WOD index. */
  notes: Record<number, string>;
  /** Indexes of WODs marked as completed. */
  completed: number[];
  updatedAt: number;
}

/** Drafts older than this are ignored and removed. */
export const DRAFT_TTL_MS = 48 * 60 * 60 * 1000;

export type DraftType = "personal" | "group" | "program";

export const draftKey = (type: DraftType, workoutId: string): string =>
  `workoutDraft:${type}:${workoutId}`;

export const emptyDraft = (): WorkoutDraft => ({
  notes: {},
  completed: [],
  updatedAt: 0,
});

export const isDraftEmpty = (draft: WorkoutDraft): boolean =>
  draft.completed.length === 0 &&
  Object.values(draft.notes).every((text) => text.trim() === "");

/** Returns a clean draft, or null when the stored value has the wrong shape. */
function parseDraft(raw: string): WorkoutDraft | null {
  const value: unknown = JSON.parse(raw);
  if (typeof value !== "object" || value === null) return null;
  const { notes, completed, updatedAt } = value as Record<string, unknown>;
  if (typeof updatedAt !== "number") return null;
  const cleanNotes: Record<number, string> = {};
  if (typeof notes === "object" && notes !== null) {
    for (const [k, v] of Object.entries(notes)) {
      const index = Number(k);
      if (Number.isInteger(index) && index >= 0 && typeof v === "string") {
        cleanNotes[index] = v;
      }
    }
  }
  const cleanCompleted = Array.isArray(completed)
    ? completed.filter((n): n is number => Number.isInteger(n) && n >= 0)
    : [];
  return { notes: cleanNotes, completed: cleanCompleted, updatedAt };
}

export function createDraftStore(storage: StorageLike, now: () => number = Date.now) {
  return {
    /** Never throws: a missing, expired or broken draft is an empty draft. */
    async load(type: DraftType, workoutId: string): Promise<WorkoutDraft> {
      const key = draftKey(type, workoutId);
      try {
        const raw = await storage.getItem(key);
        if (!raw) return emptyDraft();
        const draft = parseDraft(raw);
        if (!draft || now() - draft.updatedAt > DRAFT_TTL_MS) {
          await storage.removeItem(key);
          return emptyDraft();
        }
        return draft;
      } catch {
        return emptyDraft();
      }
    },

    /** Returns false when saving failed. An empty draft removes the key. */
    async save(
      type: DraftType,
      workoutId: string,
      draft: Pick<WorkoutDraft, "notes" | "completed">,
    ): Promise<boolean> {
      const key = draftKey(type, workoutId);
      try {
        const next: WorkoutDraft = { ...draft, updatedAt: now() };
        if (isDraftEmpty(next)) {
          await storage.removeItem(key);
        } else {
          await storage.setItem(key, JSON.stringify(next));
        }
        return true;
      } catch {
        return false;
      }
    },

    async clear(type: DraftType, workoutId: string): Promise<void> {
      try {
        await storage.removeItem(draftKey(type, workoutId));
      } catch {
        // Nothing to do: the draft expires on its own.
      }
    },
  };
}
