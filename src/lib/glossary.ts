import { liftName } from "./crossfit-log";
import { resultKey } from "./types";

/**
 * Exercise names in an athlete's language, only to show and to search: results are always saved
 * under the name the coach wrote. Pure functions (also for the phone); reading the sheet lives in
 * glossary-data.ts.
 */

/** Translation by exercise key ("BACK SQUAT" → "深蹲"). Empty for athletes without a language. */
export type Glossary = Record<string, string>;

const URLS = /https?:\/\/\S+/g;

/** Column `language` (e.g. "ZH") of the master's CATALOGO_EJERCICIOS, found by its header. */
export function parseGlossary(rows: string[][], language: string): Glossary {
  const [header = [], ...data] = rows;
  const col = (name: string) => header.findIndex((h) => resultKey(h) === name);
  const nameIdx = col("EJERCICIO");
  const translationIdx = col(language);
  const glossary: Glossary = {};
  if (nameIdx < 0 || translationIdx < 0) return glossary;
  for (const row of data) {
    const key = resultKey(row[nameIdx]);
    const translation = row[translationIdx]?.trim();
    // An exercise can be listed twice, with the translation in only one of its rows.
    if (key && translation) glossary[key] ??= translation;
  }
  return glossary;
}

/** The whole name ("1DB SUMO SQUAT"), else without its counts ("4 BACK SQUAT (80%)" → BACK SQUAT). */
export function translate(glossary: Glossary, text: string): string | undefined {
  const name = text.replace(URLS, "");
  return [resultKey(name), liftName(name)].map((key) => (Object.hasOwn(glossary, key) ? glossary[key] : undefined)).find(Boolean);
}
