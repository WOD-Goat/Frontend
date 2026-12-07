import AsyncStorage from "@react-native-async-storage/async-storage";
import { useCallback, useEffect, useRef, useState } from "react";
import {
  createDraftStore,
  draftKey,
  emptyDraft,
  type DraftType,
  type WorkoutDraft,
} from "./draftStore";

export { formatWodNotes } from "./formatComment";
export type { DraftType, WorkoutDraft } from "./draftStore";

const store = createDraftStore(AsyncStorage);
const SAVE_DEBOUNCE_MS = 500;

/** Keys cleared this session: stops a screen that is still unmounting from re-saving. */
const clearedKeys = new Set<string>();

export async function clearWorkoutDraft(type: DraftType, workoutId: string) {
  clearedKeys.add(draftKey(type, workoutId));
  await store.clear(type, workoutId);
}

/**
 * Draft-backed notes and completed-WOD ticks for one workout.
 * `loaded` is false until AsyncStorage has answered (a failure counts as loaded + empty).
 */
export function useWorkoutDraft(type: DraftType, workoutId: string | undefined) {
  const [draft, setDraft] = useState<WorkoutDraft>(emptyDraft);
  const [loaded, setLoaded] = useState(false);
  const latest = useRef(draft);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const dirty = useRef(false);

  const flush = useCallback(() => {
    if (timer.current) clearTimeout(timer.current);
    timer.current = null;
    if (!workoutId || !dirty.current) return;
    dirty.current = false;
    if (clearedKeys.has(draftKey(type, workoutId))) return;
    void store.save(type, workoutId, latest.current);
  }, [type, workoutId]);

  useEffect(() => {
    if (!workoutId) return;
    let cancelled = false;
    clearedKeys.delete(draftKey(type, workoutId));
    setLoaded(false);
    store.load(type, workoutId).then((d) => {
      if (cancelled) return;
      latest.current = d;
      setDraft(d);
      setLoaded(true);
    });
    return () => {
      cancelled = true;
      flush();
    };
  }, [type, workoutId, flush]);

  const update = useCallback(
    (change: (d: WorkoutDraft) => WorkoutDraft) => {
      const next = change(latest.current);
      latest.current = next;
      dirty.current = true;
      setDraft(next);
      if (timer.current) clearTimeout(timer.current);
      timer.current = setTimeout(flush, SAVE_DEBOUNCE_MS);
    },
    [flush],
  );

  const setNote = useCallback(
    (index: number, text: string) =>
      update((d) => ({ ...d, notes: { ...d.notes, [index]: text } })),
    [update],
  );

  const setCompleted = useCallback(
    (index: number, done: boolean) =>
      update((d) => ({
        ...d,
        completed: done
          ? Array.from(new Set([...d.completed, index]))
          : d.completed.filter((i) => i !== index),
      })),
    [update],
  );

  const clearCompleted = useCallback(
    () => update((d) => ({ ...d, completed: [] })),
    [update],
  );

  /** Removes the draft for good (workout deleted). */
  const discard = useCallback(async () => {
    if (timer.current) clearTimeout(timer.current);
    dirty.current = false;
    latest.current = emptyDraft();
    setDraft(latest.current);
    if (workoutId) await clearWorkoutDraft(type, workoutId);
  }, [type, workoutId]);

  return {
    loaded,
    notes: draft.notes,
    completed: draft.completed,
    setNote,
    setCompleted,
    clearCompleted,
    flush,
    discard,
  };
}
