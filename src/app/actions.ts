"use server";

import { refresh } from "next/cache";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { getAchievements } from "@/lib/achievements-data";
import { findAthleteByEmail, type Athlete } from "@/lib/athletes";
import { saveCrossfitLift, saveCrossfitResult, type CrossfitSetsInput, type CrossfitWodInput } from "@/lib/crossfit-save";
import { FirestoreUnavailable } from "@/lib/firestore";
import { getAvailablePlans } from "@/lib/plans";
import { saveGoals } from "@/lib/firestore";
import { MAX_LIFT_GOALS, type Goals } from "@/lib/goals";
import { ResultError, saveResults, saveRm, type PersonalRecord, type SaveInput } from "@/lib/results";
import { DEMO_EMAIL } from "@/lib/demo/data";
import { createSessionCookie, demoSessionCookieOptions, getSession, isDemoSession, SESSION_COOKIE } from "@/lib/session";
import { clearSheetCache } from "@/lib/sheets";

export async function signOutAction() {
  // Leaving the demo also forgets what the visitor tried in it.
  if (await isDemoSession()) await (await import("@/lib/demo/store")).clearDemoState();
  (await cookies()).delete(SESSION_COOKIE);
  redirect("/login");
}

/**
 * "Probar demo": enters as a made-up athlete, without Google. Every read and write of that session
 * goes to the demo's own data (lib/demo), never to the coach's sheets or Firestore.
 */
export async function startDemoAction() {
  await (await import("@/lib/demo/store")).clearDemoState();
  (await cookies()).set(SESSION_COOKIE, await createSessionCookie({ email: DEMO_EMAIL, name: "Visitante", demo: true }), demoSessionCookieOptions);
  redirect("/");
}

/** Starts the demo over: drops everything the visitor saved in it. */
export async function resetDemoAction() {
  if (!(await isDemoSession())) return;
  await (await import("@/lib/demo/store")).clearDemoState();
  refresh();
}

/** Pull to refresh: reads the plan from the sheets again instead of the cached copy, and re-renders. */
export async function reloadFromSheetsAction() {
  if (!(await getSession())) redirect("/login");
  clearSheetCache();
  refresh();
}

/** `record`: the save beat the athlete's best for that exercise (the app celebrates it). */
export type SaveSetsResult = { ok: true; record?: PersonalRecord } | { ok: false; error: string };

/** Saves one exercise's sets for the signed-in athlete (never for an athlete sent by the browser). */
export async function saveSetsAction(input: SaveInput): Promise<SaveSetsResult> {
  const session = await getSession();
  const athlete = session ? await findAthleteByEmail(session.email) : null;
  if (!athlete || athlete.planType !== "PERSONALIZED") return { ok: false, error: "Tu sesión expiró. Volvé a ingresar." };

  try {
    const { record } = await saveResults(athlete, input);
    return { ok: true, record };
  } catch (error) {
    if (error instanceof ResultError) return { ok: false, error: error.message };
    // The service account isn't an Editor of the athlete's file (or of a protected tab it writes).
    if ((error as { status?: number }).status === 403) {
      console.error("saveSetsAction: no edit access to the athlete's sheet", { athleteId: athlete.id });
      return { ok: false, error: "La app no tiene permiso para editar tu planilla. Avisale a tu coach." };
    }
    console.error("saveSetsAction failed", { athleteId: athlete.id, error });
    return { ok: false, error: "No pudimos guardar. Revisá tu conexión y probá de nuevo." };
  }
}

/** Saves an RM typed in the load calculator (only when it beats the athlete's best load). */
export async function saveRmAction(input: { name: string; rm: number }): Promise<SaveSetsResult> {
  const session = await getSession();
  const athlete = session ? await findAthleteByEmail(session.email) : null;
  if (!athlete || athlete.planType !== "PERSONALIZED") return { ok: false, error: "Tu sesión expiró. Volvé a ingresar." };

  try {
    await saveRm(athlete, input);
    return { ok: true };
  } catch (error) {
    if (error instanceof ResultError) return { ok: false, error: error.message };
    console.error("saveRmAction failed", { athleteId: athlete.id, error });
    return { ok: false, error: "No pudimos guardar tu RM. Revisá tu conexión y probá de nuevo." };
  }
}

/** Saves the signed-in athlete's goals: training days per week and target loads. */
export async function saveGoalsAction(input: Goals): Promise<SaveSetsResult> {
  const session = await getSession();
  const athlete = session ? await findAthleteByEmail(session.email) : null;
  if (!athlete) return { ok: false, error: "Tu sesión expiró. Volvé a ingresar." };

  const weeklyDays = Number(input?.weeklyDays);
  const lifts = Array.isArray(input?.lifts) ? input.lifts : [];
  if (!Number.isInteger(weeklyDays) || weeklyDays < 1 || weeklyDays > 7) return { ok: false, error: "Elegí entre 1 y 7 días por semana." };
  if (lifts.length > MAX_LIFT_GOALS) return { ok: false, error: `Podés tener hasta ${MAX_LIFT_GOALS} objetivos de carga.` };
  const clean = [];
  for (const lift of lifts) {
    const exercise = String(lift?.exercise ?? "").trim().toUpperCase().replace(/\s+/g, " ").slice(0, 80);
    const targetKg = Number(lift?.targetKg);
    if (!exercise || !Number.isFinite(targetKg) || targetKg <= 0 || targetKg > 500) {
      return { ok: false, error: "Revisá los objetivos de carga: usá kilos entre 1 y 500." };
    }
    clean.push({ exercise, targetKg: Math.round(targetKg * 10) / 10 });
  }

  try {
    await saveGoals(athlete.id, { weeklyDays, lifts: clean });
    return { ok: true };
  } catch (error) {
    console.error("saveGoalsAction failed", { athleteId: athlete.id, error });
    return { ok: false, error: "No pudimos guardar tus objetivos. Probá de nuevo en un rato." };
  }
}

/**
 * Stores the badges just celebrated on Logros. The page already stores them while rendering, but
 * the demo can't (its data lives in cookies, which only an action can set), so it would celebrate
 * them again on every visit. For everyone else it finds nothing new and writes nothing.
 */
export async function rememberBadgesAction(): Promise<void> {
  const session = await getSession();
  const athlete = session ? await findAthleteByEmail(session.email) : null;
  if (!athlete) return;
  try {
    await getAchievements(athlete, { remember: true });
  } catch (error) {
    console.error("rememberBadgesAction failed", { athleteId: athlete.id, error });
  }
}

/** The signed-in athlete, when they see the CrossFit plan (as their plan or as an extra). */
async function crossfitAthlete(): Promise<Athlete | null> {
  const session = await getSession();
  const athlete = session ? await findAthleteByEmail(session.email) : null;
  if (!athlete) return null;
  return athlete.planType === "CROSSFIT" || (await getAvailablePlans(athlete)).includes("CROSSFIT") ? athlete : null;
}

function crossfitError(name: string, athlete: Athlete, error: unknown): { ok: false; error: string } {
  if (error instanceof ResultError) return { ok: false, error: error.message };
  console.error(`${name} failed`, { athleteId: athlete.id, error });
  if (error instanceof FirestoreUnavailable) return { ok: false, error: "No pudimos guardar ahora. Probá de nuevo en un rato." };
  return { ok: false, error: "No pudimos guardar. Revisá tu conexión y probá de nuevo." };
}

/** Saves series of a lift of a CrossFit day (in the athlete's own CrossFit log). */
export async function saveCrossfitSetsAction(input: CrossfitSetsInput): Promise<SaveSetsResult> {
  const athlete = await crossfitAthlete();
  if (!athlete) return { ok: false, error: "Tu sesión expiró. Volvé a ingresar." };
  try {
    const { record } = await saveCrossfitLift(athlete, input);
    return { ok: true, record };
  } catch (error) {
    return crossfitError("saveCrossfitSetsAction", athlete, error);
  }
}

/** Saves (or deletes, with score null) the result of a WOD of a CrossFit day. */
export async function saveCrossfitWodAction(input: CrossfitWodInput): Promise<SaveSetsResult> {
  const athlete = await crossfitAthlete();
  if (!athlete) return { ok: false, error: "Tu sesión expiró. Volvé a ingresar." };
  try {
    await saveCrossfitResult(athlete, input);
    return { ok: true };
  } catch (error) {
    return crossfitError("saveCrossfitWodAction", athlete, error);
  }
}
