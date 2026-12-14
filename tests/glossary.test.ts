import { describe, expect, it } from "vitest";
import { parseGlossary, translate } from "../src/lib/glossary";

// Same headers as the master's CATALOGO_EJERCICIOS, plus the ZH column.
const HEADER = ["EJERCICIO", "TIPO_EJERCICIO", "CATEGORIA", "TIPO_MEDICION", "UNIDAD", "MEJOR_RESULTADO", "PESO_CORPORAL", "E1RM", "REGISTRAR_HISTORIAL", "INCLUIR_INDICE", "ACTIVO", "ZH"];
const row = (name: string, zh = "") => [name, "FUERZA", "TREN INFERIOR", "CARGA_REPS", "KG", "MAYOR", "SI", "SI", "SI", "SI", "SI", zh];

describe("parseGlossary", () => {
  it("maps each exercise to its translation by normalized name", () => {
    const glossary = parseGlossary([HEADER, row(" back  squat ", " 深蹲 "), row("DEADLIFT", "硬拉"), row("HIP THRUST")], "ZH");
    expect(glossary).toEqual({ "BACK SQUAT": "深蹲", DEADLIFT: "硬拉" });
  });

  it("keeps the first translation of an exercise listed twice, even if only the second row has one", () => {
    expect(parseGlossary([HEADER, row("SNATCH"), row("SNATCH", "抓举"), row("SNATCH", "other")], "ZH")).toEqual({ SNATCH: "抓举" });
  });

  it("is empty when the sheet has no column for the language", () => {
    expect(parseGlossary([HEADER.slice(0, -1), row("BACK SQUAT", "深蹲")], "ZH")).toEqual({});
    expect(parseGlossary([], "ZH")).toEqual({});
  });
});

describe("translate", () => {
  const glossary = { "BACK SQUAT": "深蹲", "1DB SUMO SQUAT": "单哑铃相扑深蹲", 'MOVILIDAD CADERA "FROG"': "青蛙式髋关节灵活性" };

  it("finds the whole name, ignoring case and spaces", () => {
    expect(translate(glossary, "back   Squat")).toBe("深蹲");
    expect(translate(glossary, "1DB SUMO SQUAT")).toBe("单哑铃相扑深蹲");
    expect(translate(glossary, 'MOVILIDAD CADERA "FROG"')).toBe("青蛙式髋关节灵活性");
  });

  it("finds a CrossFit line by its lift, without counts, effort or links", () => {
    expect(translate(glossary, "4 BACK SQUAT (80%)")).toBe("深蹲");
    expect(translate(glossary, "A: 10 BACK SQUAT https://youtu.be/abc123")).toBe("深蹲");
  });

  it("is undefined for names it doesn't know, and for an empty glossary", () => {
    expect(translate(glossary, "FRONT SQUAT")).toBeUndefined();
    expect(translate({}, "BACK SQUAT")).toBeUndefined();
    expect(translate(glossary, "constructor")).toBeUndefined();
  });
});
