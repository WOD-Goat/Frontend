import { ApiError } from "@/api/errors";
import { programsService } from "@/api/services/programs";
import { useToast } from "@/components/lib/toast/ToastProvider";
import { useRefreshOnFocus } from "@/hooks/useRefreshOnFocus";
import type { ProgramMember } from "@/types";
import { useRef, useState } from "react";

const PAGE_SIZE = 20;

/**
 * A program's athletes for its admin, one page at a time. Loads while `enabled`
 * and the screen is focused, and starts over only after a change or a new day.
 */
export function useProgramMembers(programId: string, enabled: boolean) {
  /** `null` until the first page has loaded. */
  const [members, setMembers] = useState<ProgramMember[] | null>(null);
  const [total, setTotal] = useState<number | null>(null);
  const [cursor, setCursor] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loadingMore, setLoadingMore] = useState(false);
  const { showToast } = useToast();

  const membersRef = useRef(members);
  membersRef.current = members;
  // Only pages of the latest first-page request may be written.
  const requestRef = useRef(0);
  const loadingMoreRef = useRef(false);

  const load = async (): Promise<boolean> => {
    const request = ++requestRef.current;
    setError(null);
    try {
      const [page, myPrograms] = await Promise.all([
        programsService.getMembers(programId, PAGE_SIZE),
        // Only for the athlete count, which the list can do without.
        programsService.getMyPrograms().catch(() => null),
      ]);
      if (!page.success) throw new Error(page.message || "Failed to load athletes");
      setMembers(page.data);
      setCursor(page.nextCursor);
      const mine = myPrograms?.data?.find((program) => program.id === programId);
      if (mine) setTotal(mine.memberCount);
      return true;
    } catch (err) {
      if (request !== requestRef.current) return false;
      const message = (err instanceof Error && err.message) || "Failed to load athletes";
      // No longer an admin, or the program was deleted: stop showing old data.
      if (err instanceof ApiError && (err.status === 403 || err.status === 404)) {
        setMembers(null);
        setCursor(null);
      } else if (membersRef.current) {
        showToast({ type: "error", label: message });
      }
      setError(message);
      return false;
    }
  };

  const retry = useRefreshOnFocus(load, enabled);

  const loadMore = async () => {
    if (!cursor || loadingMoreRef.current) return;
    loadingMoreRef.current = true;
    setLoadingMore(true);
    const request = requestRef.current;
    try {
      const page = await programsService.getMembers(programId, PAGE_SIZE, cursor);
      if (request !== requestRef.current) return;
      if (!page.success) throw new Error(page.message || "Failed to load athletes");
      setMembers((current) => {
        const known = new Set((current ?? []).map((m) => m.userId));
        return [...(current ?? []), ...page.data.filter((m) => !known.has(m.userId))];
      });
      setCursor(page.nextCursor);
    } catch (err) {
      const message = err instanceof Error ? err.message : "";
      showToast({ type: "error", label: message || "Failed to load athletes" });
    } finally {
      loadingMoreRef.current = false;
      setLoadingMore(false);
    }
  };

  return { members, total, error, loadingMore, loadMore, retry };
}
