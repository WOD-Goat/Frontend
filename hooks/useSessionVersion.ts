import { sessionVersion } from "@/api/dataVersion";
import { useSyncExternalStore } from "react";

/** Changes on login and logout. Use as a `key` to drop a screen's data. */
export function useSessionVersion(): number {
  return useSyncExternalStore(sessionVersion.subscribe, sessionVersion.get);
}
