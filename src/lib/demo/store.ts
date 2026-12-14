import { deflateRawSync, inflateRawSync } from "node:zlib";
import { cookies } from "next/headers";
import { buildAchievements } from "../achievements";
import { parseCrossfitDays } from "../crossfit";
import { crossfitCatalog, crossfitLogKey, crossfitRecords, loggableItems, type CrossfitLog } from "../crossfit-log";
import { buildHistory, parseHistoryCatalog, parseHistoryRecords } from "../history";
import { dayOf, DEMO_ATHLETE_ID, DEMO_GOALS, demoToday, demoWorkbook } from "./data";

/**
 * The public demo's stand-in for Google Sheets and Firestore: sheets.ts and firestore.ts send
 * every call here while the session is a demo one (see isDemoSession), so the rest of the app
 * reads the made-up data in data.ts with its usual code, and nothing reaches Google.
 *
 * What the visitor saves is kept in their own browser, in cookies (the server stays stateless and
 * visitors never see each other's data); clearing them (Reiniciar / Salir) starts over.
 */

// --- Firestore's typed values (as its REST API sends them) ---

type Value =
  | { stringValue: string }
  | { integerValue: string }
  | { doubleValue: number }
  | { booleanValue: boolean }
  | { nullValue: null }
  | { arrayValue: { values?: Value[] } }
  | { mapValue: { fields?: Record<string, Value> } };
type Fields = Record<string, Value>;

type Json = string | number | boolean | null | Json[] | { [key: string]: Json };

function toValue(value: Json): Value {
  if (value === null) return { nullValue: null };
  if (typeof value === "string") return { stringValue: value };
  if (typeof value === "boolean") return { booleanValue: value };
  if (typeof value === "number") return Number.isInteger(value) ? { integerValue: String(value) } : { doubleValue: value };
  if (Array.isArray(value)) return { arrayValue: { values: value.map(toValue) } };
  return { mapValue: { fields: Object.fromEntries(Object.entries(value).map(([k, v]) => [k, toValue(v)])) } };
}

// --- What the visitor changed ---

export type DemoState = {
  /** Rows appended to each tab (REGISTRO_PLANIFICACION). */
  rows: Record<string, string[][]>;
  /** Cells written, by "TAB!row:column" (1-based row, 0-based column). */
  cells: Record<string, string>;
  /** Firestore documents written, by path ("athletes/DEMO-01"); null when deleted. */
  docs: Record<string, Fields | null>;
};

const emptyState = (): DemoState => ({ rows: {}, cells: {}, docs: {} });

export const DEMO_STATE_COOKIE = "lafabrica_demo";
// A few cookies of up to ~3 KB each keep the request headers well under servers' limits.
const CHUNK = 3000;
const MAX_CHUNKS = 3;

export const demoStateCookieNames = () => Array.from({ length: MAX_CHUNKS }, (_, i) => `${DEMO_STATE_COOKIE}${i}`);

export function encodeState(state: DemoState): string {
  return deflateRawSync(JSON.stringify(state)).toString("base64url");
}

/** The state in a cookie's text; an empty state for anything malformed (it's the visitor's own sandbox). */
export function decodeState(text: string): DemoState {
  if (!text) return emptyState();
  try {
    const parsed = JSON.parse(inflateRawSync(Buffer.from(text, "base64url")).toString("utf8"));
    const state = emptyState();
    const isRecord = (value: unknown): value is Record<string, unknown> => Boolean(value) && typeof value === "object" && !Array.isArray(value);
    if (isRecord(parsed.rows)) {
      for (const [tab, rows] of Object.entries(parsed.rows)) {
        if (Array.isArray(rows)) state.rows[tab] = rows.filter(Array.isArray).map((row: unknown[]) => row.map((cell) => String(cell ?? "")));
      }
    }
    if (isRecord(parsed.cells)) {
      for (const [key, value] of Object.entries(parsed.cells)) if (typeof value === "string") state.cells[key] = value;
    }
    if (isRecord(parsed.docs)) {
      for (const [path, fields] of Object.entries(parsed.docs)) if (fields === null || isRecord(fields)) state.docs[path] = fields as Fields | null;
    }
    return state;
  } catch {
    return emptyState();
  }
}

/**
 * The state in cookie-sized chunks. When it gets too big, the oldest rows the visitor added go
 * first (the made-up history stays); null if it still doesn't fit.
 */
export function chunkState(state: DemoState): string[] | null {
  const trimmed: DemoState = { ...state, rows: Object.fromEntries(Object.entries(state.rows).map(([tab, rows]) => [tab, [...rows]])) };
  for (;;) {
    const text = encodeState(trimmed);
    if (text.length <= CHUNK * MAX_CHUNKS) return Array.from({ length: Math.ceil(text.length / CHUNK) }, (_, i) => text.slice(i * CHUNK, (i + 1) * CHUNK));
    const longest = Object.values(trimmed.rows).sort((a, b) => b.length - a.length)[0];
    if (!longest?.length) return null;
    longest.splice(0, Math.max(1, Math.ceil(longest.length / 10)));
  }
}

const cookieOptions = {
  httpOnly: true,
  secure: process.env.NODE_ENV === "production",
  sameSite: "lax" as const,
  path: "/",
  maxAge: 24 * 60 * 60,
};

type CookieStore = Awaited<ReturnType<typeof cookies>>;
// The state as this request changed it (a request can write twice, e.g. a row and then cells).
const pending = new WeakMap<CookieStore, DemoState>();

async function load(): Promise<{ store: CookieStore; state: DemoState }> {
  const store = await cookies();
  let state = pending.get(store);
  if (!state) {
    state = decodeState(demoStateCookieNames().map((name) => store.get(name)?.value ?? "").join(""));
    pending.set(store, state);
  }
  return { store, state };
}

/**
 * Saves the state in the visitor's cookies. Only possible in a Server Action (a page that writes
 * while rendering, like Logros remembering badges, keeps the change for that page only).
 */
async function save(store: CookieStore, state: DemoState) {
  const chunks = chunkState(state);
  if (!chunks) throw new Error("La demo no tiene más lugar: tocá Reiniciar para empezar de nuevo.");
  try {
    demoStateCookieNames().forEach((name, i) => {
      if (chunks[i]) store.set(name, chunks[i], cookieOptions);
      else if (store.get(name)) store.delete(name);
    });
  } catch {
    // Rendering a page: cookies can't be set.
  }
}

/** Forgets everything the visitor saved (Reiniciar, and leaving the demo). */
export async function clearDemoState() {
  const store = await cookies();
  for (const name of demoStateCookieNames()) store.delete(name);
  pending.delete(store);
}

// --- Sheets ---

const columnIndex = (letters: string) => [...letters].reduce((n, c) => n * 26 + c.charCodeAt(0) - 64, 0) - 1;

/** "MI_PLANIFICACION!A3:Z", "'PLANIFICACIÓN'", "REGISTRO_PLANIFICACION!A:P" → its parts. */
export function parseA1(range: string): { tab: string; startRow: number; startCol: number; endRow?: number; endCol?: number } {
  const [rawTab, cells = ""] = range.includes("!") ? [range.slice(0, range.lastIndexOf("!")), range.slice(range.lastIndexOf("!") + 1)] : [range];
  const tab = rawTab.replace(/^'(.*)'$/, "$1").replace(/''/g, "'");
  const [start = "", end = ""] = cells.toUpperCase().split(":");
  const parse = (ref: string) => {
    const match = ref.match(/^([A-Z]*)(\d*)$/);
    return { col: match?.[1] ? columnIndex(match[1]) : undefined, row: match?.[2] ? Number(match[2]) : undefined };
  };
  const from = parse(start);
  const to = parse(end);
  return { tab, startRow: from.row ?? 1, startCol: from.col ?? 0, endRow: to.row ?? (end ? undefined : from.row), endCol: to.col ?? (end ? undefined : from.col) };
}

/** How Sheets shows a value typed by hand: numbers as text, a leading ' marks text. */
const displayed = (value: string | number) => (typeof value === "number" ? String(value) : value.replace(/^'/, ""));

function grid(state: DemoState, today: string, tab: string): string[][] {
  const rows = [...(demoWorkbook(today)[tab] ?? []), ...(state.rows[tab] ?? [])].map((row) => [...row]);
  for (const [key, value] of Object.entries(state.cells)) {
    const [cellTab, at] = [key.slice(0, key.lastIndexOf("!")), key.slice(key.lastIndexOf("!") + 1)];
    if (cellTab !== tab) continue;
    const [row, col] = at.split(":").map(Number);
    while (rows.length < row) rows.push([]);
    const cells = rows[row - 1];
    while (cells.length <= col) cells.push("");
    cells[col] = value;
  }
  return rows;
}

/** Like the Sheets API: the range's cells, without trailing empty cells or rows. */
export async function readRange(range: string): Promise<string[][]> {
  const { state } = await load();
  const { tab, startRow, startCol, endRow, endCol } = parseA1(range);
  const rows = grid(state, demoToday(), tab)
    .slice(startRow - 1, endRow)
    .map((row) => {
      const cells = row.slice(startCol, endCol === undefined ? undefined : endCol + 1);
      while (cells.length && !cells.at(-1)) cells.pop();
      return cells;
    });
  while (rows.length && !rows.at(-1)!.length) rows.pop();
  return rows;
}

export async function appendRows(range: string, rows: (string | number)[][]) {
  const { store, state } = await load();
  const { tab } = parseA1(range);
  state.rows[tab] = [...(state.rows[tab] ?? []), ...rows.map((row) => row.map(displayed))];
  await save(store, state);
}

export async function writeCells(data: { range: string; values: (string | number)[][] }[]) {
  const { store, state } = await load();
  for (const { range, values } of data) {
    const { tab, startRow, startCol } = parseA1(range);
    values.forEach((row, r) => row.forEach((value, c) => (state.cells[`${tab}!${startRow + r}:${startCol + c}`] = displayed(value))));
  }
  await save(store, state);
}

/** No hidden columns: the demo's CrossFit sheet only has the columns athletes see. */
export async function readHiddenColumns(): Promise<boolean[]> {
  return [];
}

/** The demo's CrossFit sheet is shared with the demo athlete, so both plans show up. */
export async function readSharing(): Promise<{ type: string }[]> {
  return [{ type: "anyone" }];
}

// --- Firestore (its REST API, as firestore.ts calls it) ---

const DOC_PREFIX = "projects/demo/databases/(default)/documents/";
const profilePath = `athletes/${DEMO_ATHLETE_ID}`;

/** A day of the demo's CrossFit plan as logged last Saturday: the back squat and the AMRAP. */
function seedCrossfitLog(today: string): CrossfitLog | undefined {
  const workout = parseCrossfitDays(demoWorkbook(today)["PLANIFICACIÓN"], []).find((w) => w.day === "DIA 2");
  if (!workout) return undefined;
  const at = `${dayOf(today, 1, 5)}T10:30:00`;
  const log: CrossfitLog = { key: crossfitLogKey(workout), week: workout.week, day: workout.day, entries: {} };
  for (const item of loggableItems(workout).values()) {
    if (item.kind === "lift") {
      const loads = [57.5, 60, 62.5, 62.5, 65];
      log.entries[item.id] = { kind: "lift", exercise: item.exercise, line: `${item.reps ?? 5} ${item.exercise}`, sets: loads.map((load, i) => ({ set: i + 1, load, reps: 5, at })) };
    } else {
      log.entries[item.id] = { kind: "wod", name: item.name, score: { type: "rounds", rounds: 6, reps: 14 }, rx: true, at };
    }
  }
  return log;
}

function crossfitFields(log: CrossfitLog): Fields {
  const entries: Record<string, Json> = {};
  for (const [id, entry] of Object.entries(log.entries)) {
    entries[id] =
      entry.kind === "lift"
        ? { kind: "lift", exercise: entry.exercise, line: entry.line, sets: Object.fromEntries(entry.sets.map((s) => [`s${s.set}`, { at: s.at, ...(s.load !== undefined && { load: s.load }), ...(s.reps !== undefined && { reps: s.reps }) }])) }
        : { kind: "wod", name: entry.name, at: entry.at, rx: entry.rx, score: Object.fromEntries(Object.entries(entry.score).filter(([, v]) => v !== undefined)) as Record<string, Json> };
  }
  return { week: toValue(log.week), day: toValue(log.day), entries: toValue(entries) };
}

/**
 * The made-up Firestore: goals, the CrossFit day logged, and the badges the made-up history
 * already earned (so the first visit to Logros only celebrates what the visitor earns).
 */
function seedDocs(today: string): Record<string, Fields> {
  const workbook = demoWorkbook(today);
  const log = seedCrossfitLog(today);
  const logs = log ? [log] : [];
  const records = [...parseHistoryRecords(workbook.REGISTRO_PLANIFICACION, DEMO_ATHLETE_ID), ...crossfitRecords(logs)];
  // As getTraining puts them together.
  const catalog = parseHistoryCatalog(workbook.CATALOGO_EJERCICIOS, "FUERZA");
  const history = buildHistory([...catalog, ...crossfitCatalog(logs, new Set(catalog.map((e) => e.key)))], records, undefined);
  const { badges } = buildAchievements({ records, history, goals: DEMO_GOALS, today });
  const earned = Object.fromEntries(badges.filter((b) => b.earned).map((b) => [b.id, dayOf(today, 1, 4)]));

  const docs: Record<string, Fields> = { [profilePath]: { goals: toValue(DEMO_GOALS), badges: toValue(earned) } };
  if (log) docs[`${profilePath}/crossfit/${encodeURIComponent(log.key)}`] = crossfitFields(log);
  return docs;
}

function documents(state: DemoState): Record<string, Fields> {
  const docs: Record<string, Fields> = { ...seedDocs(demoToday()) };
  for (const [path, fields] of Object.entries(state.docs)) {
    if (fields) docs[path] = fields;
    else delete docs[path];
  }
  return docs;
}

const isMap = (value: Value | undefined): value is { mapValue: { fields?: Fields } } => Boolean(value && "mapValue" in value);

function getPath(fields: Fields, path: string[]): Value | undefined {
  const [first, ...rest] = path;
  const value = fields[first];
  if (!rest.length) return value;
  return isMap(value) ? getPath(value.mapValue.fields ?? {}, rest) : undefined;
}

/** Sets (or, with undefined, deletes) a field path ("entries.l7.sets.s2"), creating maps on the way. */
function setPath(fields: Fields, path: string[], value: Value | undefined): Fields {
  const [first, ...rest] = path;
  const copy = { ...fields };
  if (!rest.length) {
    if (value === undefined) delete copy[first];
    else copy[first] = value;
    return copy;
  }
  const inner = isMap(copy[first]) ? (copy[first] as { mapValue: { fields?: Fields } }).mapValue.fields ?? {} : {};
  copy[first] = { mapValue: { fields: setPath(inner, rest, value) } };
  return copy;
}

/**
 * Firestore's REST API for the calls firestore.ts makes: GET a document or a collection, and
 * PATCH with an update mask (a field in the mask but not in the body is deleted).
 */
export async function firestoreRequest<T>(method: "GET" | "PATCH", path: string, body?: unknown, params?: URLSearchParams): Promise<T | undefined> {
  const { store, state } = await load();
  const docs = documents(state);
  if (method === "GET") {
    // Collections have an odd number of segments: athletes/{id}/crossfit.
    if (path.split("/").length % 2 === 1) {
      const prefix = `${path}/`;
      const children = Object.entries(docs).filter(([p]) => p.startsWith(prefix) && !p.slice(prefix.length).includes("/"));
      return { documents: children.map(([p, fields]) => ({ name: DOC_PREFIX + p, fields })) } as T;
    }
    return docs[path] ? ({ name: DOC_PREFIX + path, fields: docs[path] } as T) : undefined;
  }

  const update = ((body as { fields?: Fields } | undefined)?.fields ?? {}) as Fields;
  let fields = docs[path] ?? {};
  for (const fieldPath of params?.getAll("updateMask.fieldPaths") ?? Object.keys(update)) {
    const parts = fieldPath.split(".");
    fields = setPath(fields, parts, getPath(update, parts));
  }
  state.docs[path] = fields;
  await save(store, state);
  return {} as T;
}
