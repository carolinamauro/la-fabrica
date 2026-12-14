import type { Athlete } from "./athletes";
import { parseGlossary, type Glossary } from "./glossary";
import { CATALOG_RANGE } from "./results";
import { getMasterSpreadsheetId, readRange } from "./sheets";

/**
 * Exercise names in the athlete's language, from the master's catalog (an athlete's own file lists
 * only some exercises). Empty, with nothing read, for athletes without one; and if it can't be
 * read, the app still works with the original names.
 */
export async function getGlossary(athlete: Athlete): Promise<Glossary> {
  if (!athlete.language) return {};
  try {
    return parseGlossary(await readRange(getMasterSpreadsheetId(), CATALOG_RANGE), athlete.language);
  } catch (error) {
    console.error("getGlossary: translations unavailable", { athleteId: athlete.id, error });
    return {};
  }
}
