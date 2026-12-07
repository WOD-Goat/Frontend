import type { WODConfig } from "./types";

/** "20 min", "45 sec" or "1:30 min". */
function duration(seconds: number): string {
  const total = Math.max(0, Math.round(seconds));
  if (total < 60) return `${total} sec`;
  const rest = total % 60;
  const minutes = Math.floor(total / 60);
  return rest === 0
    ? `${minutes} min`
    : `${minutes}:${String(rest).padStart(2, "0")} min`;
}

/**
 * What a finished timer was set to, so the athlete knows what they just did:
 * `main` is the headline figure and `detail` the rest of the setup.
 * `elapsedSeconds` is only used where the setup has no length of its own.
 */
export function describeSetup(
  config: WODConfig,
  elapsedSeconds: number,
): { main: string; detail: string } {
  switch (config.mode) {
    case "FOR_TIME":
      return config.timeCap
        ? { main: duration(config.timeCap), detail: "TIME CAP" }
        : { main: duration(elapsedSeconds), detail: "NO TIME CAP" };
    case "AMRAP":
      return { main: duration(config.durationSeconds), detail: "" };
    case "EMOM":
      return {
        main: duration(config.totalMinutes * 60),
        detail: `${config.totalMinutes} ROUNDS`,
      };
    case "EXMOM":
      return {
        main: duration(config.intervalSeconds * config.totalIntervals),
        detail: `${config.totalIntervals} × ${duration(config.intervalSeconds)}`,
      };
    case "TABATA":
      return {
        main: `${config.rounds} rounds`,
        detail: `${duration(config.workSeconds)} work / ${duration(config.restSeconds)} rest`,
      };
    case "CUSTOM": {
      const cycle = config.blocks.reduce((sum, b) => sum + b.durationSeconds, 0);
      return {
        main: duration(cycle * config.cycles),
        detail: `${config.blocks.length} blocks × ${config.cycles}`,
      };
    }
    case "DEATH_BY":
      return {
        main: duration(elapsedSeconds),
        detail: `UP TO ${config.maxMinutes} MIN`,
      };
  }
}
