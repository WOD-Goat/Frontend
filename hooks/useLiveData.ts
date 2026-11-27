import { ApiError } from "@/api/errors";
import { useToast } from "@/components/lib/toast/ToastProvider";
import { isProgressStale } from "@/utils/programDays";
import { useFocusEffect } from "expo-router";
import { useCallback, useRef, useState } from "react";
import { AppState } from "react-native";

const TICK_MS = 10_000;
const AUTO_RETRY_MS = 30_000;

interface Loaded<T> {
  value: T;
  fetchedAt: number;
}

/**
 * Loads data that depends on program progress and keeps it fresh while the
 * screen is focused: on focus, on return to the foreground, when the lock runs
 * out and after midnight.
 *
 * `fetchData` must be stable (`useCallback`) and throw on failure.
 */
export function useLiveData<T>(
  fetchData: () => Promise<T>,
  getUnlockAt: (value: T) => string | null,
  fallbackMessage: string,
) {
  const [loaded, setLoaded] = useState<Loaded<T> | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [now, setNow] = useState(() => Date.now());
  const { showToast } = useToast();

  const loadedRef = useRef<Loaded<T> | null>(null);
  loadedRef.current = loaded;
  const getUnlockAtRef = useRef(getUnlockAt);
  getUnlockAtRef.current = getUnlockAt;
  // Only the latest request may write state.
  const requestRef = useRef(0);
  const lastAttemptRef = useRef(0);

  /** Resolves to the error message when the latest request failed. */
  const reload = useCallback(async (): Promise<string | null> => {
    const request = ++requestRef.current;
    lastAttemptRef.current = Date.now();
    try {
      const value = await fetchData();
      if (request !== requestRef.current) return null;
      const fetchedAt = Date.now();
      setLoaded({ value, fetchedAt });
      setNow(fetchedAt);
      setError(null);
      return null;
    } catch (err) {
      if (request !== requestRef.current) return null;
      const message = err instanceof Error ? err.message : fallbackMessage;
      // Removed from the program, or it was deleted: stop showing old data.
      if (err instanceof ApiError && (err.status === 403 || err.status === 404)) {
        setLoaded(null);
      }
      setError(message);
      return message;
    }
  }, [fetchData, fallbackMessage]);

  /** Reloads, and reports a failure that would otherwise be silent. */
  const refresh = useCallback(async () => {
    const hadData = loadedRef.current !== null;
    const message = await reload();
    if (message && hadData) showToast({ type: "error", label: message });
  }, [reload, showToast]);

  const retry = useCallback(() => {
    setError(null);
    reload();
  }, [reload]);

  /** Shows the result of a write right away, then reloads everything. */
  const update = useCallback(
    (change: (value: T) => T) => {
      requestRef.current++; // a request still in flight is older than this
      const fetchedAt = Date.now();
      setLoaded((current) => current && { value: change(current.value), fetchedAt });
      setNow(fetchedAt);
      refresh();
    },
    [refresh],
  );

  useFocusEffect(
    useCallback(() => {
      setNow(Date.now());
      refresh();

      const subscription = AppState.addEventListener("change", (state) => {
        if (state !== "active") return;
        setNow(Date.now());
        refresh();
      });

      const timer = setInterval(() => {
        const time = Date.now();
        setNow(time);
        const current = loadedRef.current;
        if (
          current &&
          time - lastAttemptRef.current >= AUTO_RETRY_MS &&
          isProgressStale(getUnlockAtRef.current(current.value), current.fetchedAt, time)
        ) {
          reload();
        }
      }, TICK_MS);

      return () => {
        subscription.remove();
        clearInterval(timer);
      };
    }, [reload, refresh]),
  );

  return { data: loaded?.value ?? null, error, now, reload, refresh, retry, update };
}
