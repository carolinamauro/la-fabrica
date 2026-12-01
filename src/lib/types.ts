/** What the phone receives. Values are shown as the coach wrote them ("10+10", "RPE 8", "2 MIN"). */
import type { ExerciseVideo } from "./video";

export type Exercise = {
  name: string;
  order?: string;
  sets?: string;
  reps?: string;
  target?: string;
  rest?: string;
  interval?: string;
  notes?: string;
  /** How the exercise is done, from the LINKS column. */
  video?: ExerciseVideo;
};

export type Block = {
  title: string;
  /** Free-text lines that are not individual exercises (e.g. a WOD description). */
  lines: string[];
  exercises: Exercise[];
};

export type Workout = { week: string; day: string; blocks: Block[] };

export type WeekSummary = { week: string; days: string[] };

export type DaySelection = { week: string; day: string };

/** Key of a day in maps that hold every day of a plan: "SEMANA 1|DIA 2". */
export const dayKey = ({ week, day }: DaySelection) => `${week}|${day}`;

// MI_PLANIFICACION has 6 SERIE groups (Carga + Reps, columns I–T).
// Lives here, not in results.ts, so client components can use it without bundling the Sheets client.
export const MAX_SETS = 6;
/** Key of an exercise in SavedResults (here, like MAX_SETS, for client components). */
export const resultKey = (exerciseName: string | undefined) => (exerciseName ?? "").trim().toUpperCase().replace(/\s+/g, " ");
/** How many set rows to show: the prescribed SERIES, between 1 and 6. */
export function setCount(sets: string | undefined): number {
  const count = parseInt(sets ?? "", 10);
  return Number.isFinite(count) ? Math.min(Math.max(count, 1), MAX_SETS) : 1;
}
/** Longest note the athlete can leave on an exercise (NOTAS ALUMNO). */
export const MAX_NOTE_LENGTH = 500;
