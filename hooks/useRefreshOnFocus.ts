import { dataVersion } from "@/api/dataVersion";
import { createFreshLoader } from "@/utils/dataFreshness";
import { toLocalDateString } from "@/utils/programDays";
import { useFocusEffect } from "expo-router";
import { useCallback, useRef, useState } from "react";
import { AppState } from "react-native";

/**
 * Calls `load` while the screen is focused, on focus and on return to the
 * foreground, but only if it never loaded, the athlete changed something, the
 * local date changed or the last load failed. `load` must handle its own errors
 * and resolve `true` only when everything loaded.
 *
 * Returns a function that loads regardless (for a retry button).
 */
export function useRefreshOnFocus(load: () => Promise<boolean>, enabled = true) {
  const loadRef = useRef(load);
  loadRef.current = load;
  const [run] = useState(() =>
    createFreshLoader(
      () => ({ version: dataVersion.get(), date: toLocalDateString(new Date()) }),
      () => loadRef.current(),
    ),
  );

  useFocusEffect(
    useCallback(() => {
      if (!enabled) return;
      run();
      const appState = AppState.addEventListener("change", (state) => {
        if (state === "active") run();
      });
      // A request can finish after the athlete already came back here.
      const unsubscribe = dataVersion.subscribe(() => run());
      return () => {
        appState.remove();
        unsubscribe();
      };
    }, [enabled, run]),
  );

  return useCallback(() => run(true), [run]);
}
