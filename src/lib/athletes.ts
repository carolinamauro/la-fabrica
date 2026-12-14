import { getMasterSpreadsheetId, readRange } from "./sheets";

export type PlanType = "PERSONALIZED" | "CROSSFIT";

/** Also the header of its column in the master CATALOGO_EJERCICIOS. ZH: Simplified Chinese. */
export type Language = "ZH";

export type Athlete = {
  id: string;
  firstName: string;
  lastName: string;
  email: string;
  planType: PlanType;
  /** Personal spreadsheet (from the `Archivo` column). Only personalized athletes have one. */
  spreadsheetId?: string;
  /** From the `Peso` column; stored with each result as PESO_CORPORAL. */
  bodyWeightKg?: number;
  /** From the `Idioma` column: exercise names are also shown in it. Empty (Spanish) for most. */
  language?: Language;
};

const ATHLETES_RANGE = "ATLETAS!A:Z";

const PLAN_TYPES: Record<string, PlanType> = {
  FUERZA: "PERSONALIZED",
  CROSSFIT: "CROSSFIT",
};

const normalize = (value: string | undefined) => (value ?? "").trim().toUpperCase();

export const normalizeEmail = (email: string) => email.trim().toLowerCase();

export function spreadsheetIdFromUrl(url: string): string | undefined {
  return url.match(/\/spreadsheets\/d\/([\w-]+)/)?.[1];
}

/**
 * Turns the master `ATLETAS` tab into active athletes.
 * Columns are located by header name so the coach can add or reorder columns.
 */
export function parseAthletes(rows: string[][]): Athlete[] {
  const [header = [], ...data] = rows;
  const col = (name: string) => header.findIndex((h) => normalize(h) === name);
  const idx = {
    id: col("ID"),
    firstName: col("NOMBRE"),
    lastName: col("APELLIDO"),
    email: col("MAIL"),
    type: col("TIPO"),
    status: col("ESTADO"),
    file: col("ARCHIVO"),
    weight: col("PESO"),
    language: col("IDIOMA"),
  };
  if (idx.id < 0 || idx.email < 0 || idx.type < 0 || idx.status < 0) {
    throw new Error("ATLETAS tab is missing one of the columns ID, Mail, Tipo, Estado");
  }

  return data.flatMap((row) => {
    const id = row[idx.id]?.trim();
    const email = row[idx.email]?.trim();
    const planType = PLAN_TYPES[normalize(row[idx.type])];
    if (!id || !email || !planType || normalize(row[idx.status]) !== "ACTIVO") return [];
    const weight = Number((row[idx.weight] ?? "").replace(",", "."));

    return [
      {
        id,
        firstName: row[idx.firstName]?.trim() ?? "",
        lastName: row[idx.lastName]?.trim() ?? "",
        email: normalizeEmail(email),
        planType,
        spreadsheetId: spreadsheetIdFromUrl(row[idx.file] ?? ""),
        bodyWeightKg: weight > 0 ? weight : undefined,
        language: normalize(row[idx.language]) === "ZH" ? "ZH" : undefined,
      },
    ];
  });
}

/** Active athlete for a login email, or null if the coach hasn't enabled that email. */
export async function findAthleteByEmail(email: string): Promise<Athlete | null> {
  const rows = await readRange(getMasterSpreadsheetId(), ATHLETES_RANGE);
  const target = normalizeEmail(email);
  return parseAthletes(rows).find((athlete) => athlete.email === target) ?? null;
}
