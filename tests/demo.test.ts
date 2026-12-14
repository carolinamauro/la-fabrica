import { beforeEach, describe, expect, it, vi } from "vitest";
import { buildAchievements } from "../src/lib/achievements";
import { parseAthletes } from "../src/lib/athletes";
import { parseCrossfitDays, parseAnexo } from "../src/lib/crossfit";
import { DEMO_EMAIL, DEMO_GOALS, demoWorkbook } from "../src/lib/demo/data";
import { buildHistory, parseHistoryCatalog, parseHistoryRecords } from "../src/lib/history";
import { buildWorkout, listWeeks, parsePlanRows } from "../src/lib/personalized";
import { parseResults } from "../src/lib/results";

// A cookie jar standing in for the visitor's browser.
const jar = new Map<string, string>();
const store = {
  get: (name: string) => (jar.has(name) ? { name, value: jar.get(name)! } : undefined),
  set: (name: string, value: string) => void jar.set(name, value),
  delete: (name: string) => void jar.delete(name),
};
vi.mock("next/headers", () => ({ cookies: async () => store }));

const demo = await import("../src/lib/demo/store");
const TODAY = "2026-12-16"; // a Wednesday
const workbook = demoWorkbook(TODAY);

beforeEach(() => jar.clear());

describe("demo workbook", () => {
  it("has one active, made-up athlete with a personal file", () => {
    const [athlete, ...others] = parseAthletes(workbook.ATLETAS);
    expect(others).toEqual([]);
    expect(athlete).toMatchObject({ email: DEMO_EMAIL, planType: "PERSONALIZED", spreadsheetId: "demo-la-fabrica" });
    expect(DEMO_EMAIL.endsWith(".invalid")).toBe(true);
  });

  it("has a four-week plan with blocks, rest, videos and a WOD", () => {
    const rows = parsePlanRows(workbook.BASE_PLANIFICACION, "DEMO-01");
    expect(listWeeks(rows).map((w) => w.week)).toEqual(["SEMANA 1", "SEMANA 2", "SEMANA 3", "SEMANA 4"]);
    const day = buildWorkout(rows, "SEMANA 4", "DIA 1");
    expect(day.blocks.map((b) => b.title)).toEqual(["A", "B", "C", "D"]);
    expect(day.blocks[1].exercises[0]).toMatchObject({ name: "BACK SQUAT", rest: "2 MIN 30 SEG", video: { kind: "embed", source: "YouTube" } });
    expect(day.blocks[3].lines[0]).toBe("AMRAP 10 MIN:");
  });

  it("has three weeks logged, on Monday, Wednesday and Friday", () => {
    expect(parseResults(workbook.REGISTRO_PLANIFICACION, "DEMO-01", { week: "SEMANA 3", day: "DIA 1" })["BACK SQUAT"]).toHaveLength(4);
    const dates = new Set(parseHistoryRecords(workbook.REGISTRO_PLANIFICACION, "DEMO-01").map((r) => r.date));
    expect([...dates].sort()).toEqual([
      "2026-11-23", "2026-11-25", "2026-11-27",
      "2026-11-30", "2026-12-02", "2026-12-04",
      "2026-12-07", "2026-12-09", "2026-12-11",
    ]);
  });

  it("has a CrossFit plan and an Anexo", () => {
    const days = parseCrossfitDays(workbook["PLANIFICACIÓN"], []);
    expect(days.map((d) => d.day)).toEqual(["DIA 1", "DIA 2", "DIA 3"]);
    expect(days[0].week).toBe("SEMANA 2");
    expect(parseAnexo(workbook.ANEXO).plans.map((p) => p.title)).toEqual(["PLAN DE FUERZA", "PLAN DE GIMNASTICOS"]);
  });

  it("earns a streak and PRs from its history", () => {
    const records = parseHistoryRecords(workbook.REGISTRO_PLANIFICACION, "DEMO-01");
    const history = buildHistory(parseHistoryCatalog(workbook.CATALOGO_EJERCICIOS, "FUERZA"), records);
    const achievements = buildAchievements({ records, history, goals: DEMO_GOALS, today: TODAY });
    expect(achievements.streak).toBe(3);
    expect(achievements.records).toBeGreaterThan(0);
  });
});

describe("demo sheets", () => {
  it("parses A1 ranges", () => {
    expect(demo.parseA1("MI_PLANIFICACION!A3:Z")).toEqual({ tab: "MI_PLANIFICACION", startRow: 3, startCol: 0, endRow: undefined, endCol: 25 });
    expect(demo.parseA1("'PLANIFICACIÓN'")).toMatchObject({ tab: "PLANIFICACIÓN", startRow: 1, startCol: 0 });
    expect(demo.parseA1("MI_PLANIFICACION!I9:J9")).toMatchObject({ startRow: 9, startCol: 8, endRow: 9, endCol: 9 });
  });

  it("reads a range from its start row", async () => {
    const [selector] = await demo.readRange("MI_PLANIFICACION!A3:Z");
    expect(selector[1]).toBe("SEMANA 4");
  });

  it("keeps appended rows in the visitor's cookies, and forgets them on reset", async () => {
    const before = (await demo.readRange("REGISTRO_PLANIFICACION!A:P")).length;
    await demo.appendRows("REGISTRO_PLANIFICACION!A:P", [["2026-12-16 10:00:00", "DEMO-01", "SEMANA 4", "DIA 1", "BACK SQUAT", 1, 3, 72.5, 3, 72.5, "KG", "", 62, "", "", "'=nota"]]);
    expect(jar.size).toBeGreaterThan(0);

    // A new request reads them back from the cookies.
    const rows = await demo.readRange("REGISTRO_PLANIFICACION!A:P");
    expect(rows).toHaveLength(before + 1);
    expect(rows.at(-1)).toEqual(["2026-12-16 10:00:00", "DEMO-01", "SEMANA 4", "DIA 1", "BACK SQUAT", "1", "3", "72.5", "3", "72.5", "KG", "", "62", "", "", "=nota"]);

    await demo.clearDemoState();
    expect(jar.size).toBe(0);
  });

  it("writes cells", async () => {
    await demo.writeCells([{ range: "MI_PLANIFICACION!I9:J9", values: [[50, 8]] }]);
    const rows = await demo.readRange("MI_PLANIFICACION!A3:Z");
    expect(rows[6].slice(8, 10)).toEqual(["50", "8"]);
  });

  it("ignores malformed cookies", () => {
    expect(demo.decodeState("not-a-state")).toEqual({ rows: {}, cells: {}, docs: {} });
  });

  it("drops the visitor's oldest rows when the state outgrows its cookies", () => {
    const rows = Array.from({ length: 3000 }, (_, i) => [`2026-12-16 10:00:${i}`, "DEMO-01", `random ${Math.random()}`]);
    const chunks = demo.chunkState({ rows: { REGISTRO_PLANIFICACION: rows }, cells: {}, docs: {} });
    expect(chunks).not.toBeNull();
    const kept = demo.decodeState(chunks!.join("")).rows.REGISTRO_PLANIFICACION;
    expect(kept.length).toBeLessThan(rows.length);
    expect(kept.at(-1)).toEqual(rows.at(-1));
  });
});

describe("demo Firestore", () => {
  it("has goals and a logged CrossFit day", async () => {
    const profile = await demo.firestoreRequest<{ fields: Record<string, unknown> }>("GET", "athletes/DEMO-01");
    expect(Object.keys(profile!.fields)).toEqual(["goals", "badges"]);
    const list = await demo.firestoreRequest<{ documents: { name: string }[] }>("GET", "athletes/DEMO-01/crossfit");
    expect(list!.documents).toHaveLength(1);
  });

  it("patches field paths and deletes those missing from the body", async () => {
    const params = new URLSearchParams();
    params.append("updateMask.fieldPaths", "entries.l1.sets.s1");
    params.append("updateMask.fieldPaths", "entries.l1.sets.s2");
    const body = { fields: { entries: { mapValue: { fields: { l1: { mapValue: { fields: { sets: { mapValue: { fields: { s1: { integerValue: "5" } } } } } } } } } } } };
    await demo.firestoreRequest("PATCH", "athletes/DEMO-01/crossfit/X", body, params);
    const doc = await demo.firestoreRequest<{ fields: Record<string, unknown> }>("GET", "athletes/DEMO-01/crossfit/X");
    expect(doc!.fields).toEqual(body.fields);
    expect(await demo.firestoreRequest("GET", "athletes/DEMO-01/crossfit/missing")).toBeUndefined();
  });
});
