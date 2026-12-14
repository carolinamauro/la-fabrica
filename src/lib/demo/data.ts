/**
 * The public demo's made-up data, laid out exactly like the real sheets (same tabs, headers and
 * cell formats), so the app reads it with the same parsers. Everything here is invented: the
 * athlete, the plan, the loads and the CrossFit programming. No real athlete's data belongs here.
 *
 * Dates are relative to today, so the demo always looks like a plan in progress: three weeks
 * done (Monday, Wednesday, Friday) and the fourth one starting this week.
 */

export const DEMO_EMAIL = "visitante@demo.invalid";
export const DEMO_ATHLETE_ID = "DEMO-01";
const DEMO_FILE = "https://docs.google.com/spreadsheets/d/demo-la-fabrica/edit";
const BODY_WEIGHT = 62;
const TIME_ZONE = "America/Argentina/Buenos_Aires";

const VIDEOS = {
  backSquat: "https://www.youtube.com/watch?v=dsCuiccYNGs",
  cossack: "https://www.youtube.com/watch?v=dhDjKmTX8tU",
  rdl: "https://www.youtube.com/watch?v=3VXmecChYYM",
  bench: "https://www.youtube.com/watch?v=vthMCtgVtFw",
  pullUp: "https://www.youtube.com/watch?v=rVRiy_HVz2g",
  deadlift: "https://www.youtube.com/watch?v=p2OPUi4xGrM",
  hipThrust: "https://www.youtube.com/watch?v=pUdIL5x0fWg",
};

// --- Master: ATLETAS and CATALOGO_EJERCICIOS ---

const ATLETAS = [
  ["ID", "NOMBRE", "APELLIDO", "MAIL", "TIPO", "ESTADO", "ARCHIVO", "PESO", "IDIOMA"],
  [DEMO_ATHLETE_ID, "Visitante", "Demo", DEMO_EMAIL, "FUERZA", "ACTIVO", DEMO_FILE, String(BODY_WEIGHT), ""],
];

const CATALOG_HEADER = ["EJERCICIO", "TIPO_ATLETA", "CATEGORIA", "TIPO_MEDICION", "UNIDAD", "MEJOR_RESULTADO", "PESO_CORPORAL", "E1RM", "REGISTRAR_HISTORIAL", "ZH"];
const CATALOGO = [
  CATALOG_HEADER,
  ["BACK SQUAT", "FUERZA", "PIERNAS", "CARGA_REPS", "KG", "MAYOR", "SI", "SI", "SI", "杠铃后蹲"],
  ["ROMANIAN DEADLIFT", "FUERZA", "CADENA POSTERIOR", "CARGA_REPS", "KG", "MAYOR", "SI", "SI", "SI", "罗马尼亚硬拉"],
  ["WALKING LUNGES", "FUERZA", "PIERNAS", "CARGA", "KG", "MAYOR", "NO", "NO", "SI", "行走弓步"],
  ["BENCH PRESS", "FUERZA", "EMPUJE", "CARGA_REPS", "KG", "MAYOR", "SI", "SI", "SI", "卧推"],
  ["STRICT PULL UP", "FUERZA", "TRACCIÓN", "REPS", "REPS", "MAYOR", "NO", "NO", "SI", "严格引体向上"],
  ["DB SHOULDER PRESS", "FUERZA", "EMPUJE", "CARGA_REPS", "KG", "MAYOR", "NO", "NO", "SI", "哑铃肩推"],
  ["DEADLIFT", "FUERZA", "CADENA POSTERIOR", "CARGA_REPS", "KG", "MAYOR", "SI", "SI", "SI", "硬拉"],
  ["HIP THRUST", "FUERZA", "CADENA POSTERIOR", "CARGA_REPS", "KG", "MAYOR", "SI", "SI", "SI", "臀推"],
  ["BACK SQUAT", "CROSSFIT", "HALTEROFILIA", "CARGA_REPS", "KG", "MAYOR", "SI", "SI", "SI", "杠铃后蹲"],
  ["POWER CLEAN", "CROSSFIT", "HALTEROFILIA", "CARGA_REPS", "KG", "MAYOR", "SI", "SI", "SI", "力量翻"],
];

// --- The athlete's file: BASE_PLANIFICACION, MI_PLANIFICACION, REGISTRO_PLANIFICACION ---

const WEEKS = 4;
type Line = { order: string; name: string; sets: string; reps: string; target?: string; rest?: string; interval?: string; notes?: string; link?: string };

/** One day of the plan; `w` is the week (1–4): reps go down and effort up as the weeks go by. */
function dayLines(day: number, w: number): Line[] {
  const rpe = ["RPE 7", "RPE 7.5", "RPE 8", "RPE 8.5"][w - 1];
  if (day === 1) {
    return [
      { order: "A1", name: "MOVILIDAD DE TOBILLO EN PARED", sets: "2", reps: "10+10" },
      { order: "A2", name: "COSSACK SQUAT", sets: "2", reps: "6+6", link: VIDEOS.cossack },
      { order: "B", name: "BACK SQUAT", sets: "4", reps: ["5", "5", "4", "3"][w - 1], target: rpe, rest: "00:02:30", link: VIDEOS.backSquat },
      { order: "C1", name: "ROMANIAN DEADLIFT", sets: "3", reps: "8", target: "RPE 7", rest: "00:02:00", link: VIDEOS.rdl },
      { order: "C2", name: "WALKING LUNGES", sets: "3", reps: "10+10", notes: "CON MANCUERNAS, CARGÁ EL PESO DE CADA UNA" },
      { order: "D", name: "WOD", sets: "", reps: "", notes: "AMRAP 10 MIN:\n10 KB SWINGS (16KG)\n10 BOX JUMPS (50CM)\n200M RUN" },
    ];
  }
  if (day === 2) {
    return [
      { order: "A1", name: "BAND PULL APART", sets: "2", reps: "15" },
      { order: "A2", name: "MOVILIDAD TORÁCICA EN CUADRUPEDIA", sets: "2", reps: "8+8" },
      { order: "B", name: "BENCH PRESS", sets: "4", reps: ["6", "5", "4", "3"][w - 1], target: rpe, rest: "00:02:00", link: VIDEOS.bench },
      { order: "C1", name: "STRICT PULL UP", sets: "4", reps: "6", rest: "00:01:30", notes: "SI HACÉS MÁS DE 8, SUMÁ UN DISCO", link: VIDEOS.pullUp },
      { order: "C2", name: "DB SHOULDER PRESS", sets: "3", reps: "10", target: "RPE 7", rest: "00:01:30" },
      { order: "D1", name: "FACE PULL", sets: "3", reps: "15", interval: "E1MOM" },
      { order: "D2", name: "PLANCHA FRONTAL", sets: "3", reps: "40 SEG" },
    ];
  }
  return [
    { order: "A1", name: "GLUTE BRIDGE", sets: "2", reps: "12" },
    { order: "A2", name: "DEAD BUG", sets: "2", reps: "8+8" },
    { order: "B", name: "DEADLIFT", sets: "4", reps: ["5", "4", "3", "3"][w - 1], target: rpe, rest: "00:03:00", link: VIDEOS.deadlift },
    { order: "C1", name: "HIP THRUST", sets: "3", reps: ["10", "8", "8", "6"][w - 1], target: "RPE 8", rest: "00:02:00", link: VIDEOS.hipThrust },
    { order: "C2", name: "COPENHAGEN PLANK", sets: "3", reps: "20 SEG" },
    { order: "D", name: "WOD", sets: "", reps: "", notes: "EMOM 12 MIN:\nMIN 1: 12 CAL ROW\nMIN 2: 10 WALL BALLS (6KG)\nMIN 3: 30 SEG HOLLOW HOLD" },
  ];
}

const PLAN_HEADER = ["ID", "SEMANA", "DIA", "ORDEN", "EJERCICIO", "SERIES", "REPETICIONES", "OBJETIVO", "DESCANSO", "INTERVALO", "NOTAS", "LINKS"];

function basePlanificacion(): string[][] {
  const rows = [PLAN_HEADER];
  for (let w = 1; w <= WEEKS; w++) {
    for (const day of [1, 2, 3]) {
      for (const l of dayLines(day, w)) {
        rows.push([DEMO_ATHLETE_ID, `SEMANA ${w}`, `DIA ${day}`, l.order, l.name, l.sets, l.reps, l.target ?? "", l.rest ?? "", l.interval ?? "", l.notes ?? "", l.link ?? ""]);
      }
    }
  }
  return rows;
}

/** What was lifted in each of the three weeks done: [load, reps] per series (load 0: bodyweight). */
const DONE: Record<string, { day: number; weeks: [number, number][][] }> = {
  "BACK SQUAT": { day: 1, weeks: [[[60, 5], [60, 5], [62.5, 5], [62.5, 5]], [[62.5, 5], [65, 5], [65, 5], [65, 4]], [[67.5, 4], [67.5, 4], [70, 4], [70, 3]]] },
  "ROMANIAN DEADLIFT": { day: 1, weeks: [[[50, 8], [50, 8], [50, 8]], [[52.5, 8], [52.5, 8], [52.5, 8]], [[55, 8], [55, 8], [57.5, 7]]] },
  "WALKING LUNGES": { day: 1, weeks: [[[10, 20], [10, 20], [10, 20]], [[12, 20], [12, 20], [12, 18]], [[12, 20], [12, 20], [12, 20]]] },
  "BENCH PRESS": { day: 2, weeks: [[[40, 6], [40, 6], [40, 6], [40, 5]], [[42.5, 5], [42.5, 5], [42.5, 5], [42.5, 5]], [[45, 4], [45, 4], [47.5, 4], [47.5, 3]]] },
  "STRICT PULL UP": { day: 2, weeks: [[[0, 5], [0, 5], [0, 4], [0, 4]], [[0, 6], [0, 5], [0, 5], [0, 5]], [[0, 6], [0, 6], [0, 6], [0, 5]]] },
  "DB SHOULDER PRESS": { day: 2, weeks: [[[12, 10], [12, 10], [12, 9]], [[12, 10], [12, 10], [12, 10]], [[14, 10], [14, 9], [14, 8]]] },
  DEADLIFT: { day: 3, weeks: [[[80, 5], [80, 5], [85, 5], [85, 5]], [[85, 4], [90, 4], [90, 4], [90, 4]], [[95, 3], [97.5, 3], [100, 3], [100, 3]]] },
  "HIP THRUST": { day: 3, weeks: [[[70, 10], [70, 10], [70, 10]], [[80, 8], [80, 8], [80, 8]], [[85, 8], [85, 8], [90, 7]]] },
};
const NOTES: Record<string, string> = {
  "SEMANA 3|DIA 1|BACK SQUAT": "La última serie costó, pero salió con buena técnica.",
  "SEMANA 2|DIA 3|DEADLIFT": "Probar con straps la semana que viene.",
};
const WITH_E1RM = new Set(CATALOGO.slice(1).filter((row) => row[7] === "SI").map((row) => row[0]));

const REGISTRO_HEADER = ["FECHA", "ID_ATLETA", "SEMANA", "DIA", "EJERCICIO", "SERIE", "REPS_PRESCRIPTAS", "CARGA", "REPS_REALES", "RESULTADO", "UNIDAD", "OBJETIVO", "PESO_CORPORAL", "E1RM", "RATIO_BW", "NOTA"];

const round = (value: number, decimals: number) => Math.round(value * 10 ** decimals) / 10 ** decimals;
const DAY_MS = 86_400_000;

/** "2026-12-14" (Argentina) → the Monday of `weeksAgo` weeks before, plus `plusDays`. */
export function dayOf(today: string, weeksAgo: number, plusDays: number): string {
  const time = Date.UTC(Number(today.slice(0, 4)), Number(today.slice(5, 7)) - 1, Number(today.slice(8, 10)));
  const weekday = (new Date(time).getUTCDay() + 6) % 7;
  return new Date(time - (weekday + weeksAgo * 7 - plusDays) * DAY_MS).toISOString().slice(0, 10);
}

/** The demo's training days: week w (1–3) of the plan was `4 - w` weeks ago; DIA 1, 2, 3 on Mon, Wed, Fri. */
export const trainingDay = (today: string, week: number, day: number) => dayOf(today, WEEKS - week, (day - 1) * 2);

function registro(today: string): string[][] {
  const rows = [REGISTRO_HEADER];
  for (let w = 1; w < WEEKS; w++) {
    for (const day of [1, 2, 3]) {
      const lines = dayLines(day, w);
      const date = trainingDay(today, w, day);
      let minute = 0;
      for (const [name, done] of Object.entries(DONE)) {
        if (done.day !== day) continue;
        const line = lines.find((l) => l.name === name)!;
        const note = NOTES[`SEMANA ${w}|DIA ${day}|${name}`] ?? "";
        done.weeks[w - 1].forEach(([load, reps], i) => {
          minute += 4;
          const at = `${date} 19:${String(minute).padStart(2, "0")}:00`;
          const e1rm = WITH_E1RM.has(name) && load ? round(load * (1 + reps / 30), 1) : undefined;
          rows.push([
            at,
            DEMO_ATHLETE_ID,
            `SEMANA ${w}`,
            `DIA ${day}`,
            name,
            String(i + 1),
            line.reps,
            load ? String(load) : "",
            String(reps),
            String(load || reps),
            load ? "KG" : "REPS",
            line.target ?? "",
            String(BODY_WEIGHT),
            e1rm ? String(e1rm) : "",
            e1rm ? String(round(e1rm / BODY_WEIGHT, 2)) : "",
            note,
          ]);
        });
      }
    }
  }
  return rows;
}

// MI_PLANIFICACION: only the week/day selector (B3, D3), which opens the plan on the current week.
const MI_PLANIFICACION = [[], [], ["SEMANA", `SEMANA ${WEEKS}`, "DIA", "DIA 1"]];

// --- The shared CrossFit file: PLANIFICACIÓN and ANEXO ---

const SIDE = ["", "", "", "SERIES", "REPS", "RPE", "% (PORCENTAJE)"];
const PLANIFICACION = [
  [],
  ["", "", "DIA 1", "SEMANA 2"],
  SIDE,
  ["", "ENTRADA EN CALOR", "MOVILIDAD GENERAL (TOBILLOS, CADERA, HOMBROS) Y 2 RONDAS DE 10 AIR SQUATS + 10 PVC PASS THROUGH"],
  ["", "BLOQUE 1:", "A. E2MO2M X 5 RONDAS:"],
  ["", "", "3 POWER CLEAN", "5", "3", "", "70%"],
  ["", "", "B. 3 RONDAS:"],
  ["", "", "10 DB BENT OVER ROW"],
  ["", "", "8 PUSH UPS"],
  ["", "BLOQUE 2:", "C. FOR TIME (CAP 12 MIN):"],
  ["", "", "21-15-9"],
  ["", "", "THRUSTERS (30/20KG)"],
  ["", "", "PULL UPS"],
  [],
  ["", "", "DIA 2", "SEMANA 2"],
  SIDE,
  ["", "ENTRADA EN CALOR", "3 RONDAS: 200M RUN + 10 WALKING LUNGES + 5 INCHWORMS"],
  ["", "BLOQUE 1:", "A. FUERZA:"],
  ["", "", "5 BACK SQUAT", "5", "5", "8", "75%"],
  ["", "BLOQUE 2:", "B. AMRAP 14 MIN:"],
  ["", "", "12 WALL BALLS (9/6KG)"],
  ["", "", "10 TOES TO BAR"],
  ["", "", "8 BOX JUMP OVER (60/50CM)"],
  [],
  ["", "", "DIA 3", "SEMANA 2"],
  SIDE,
  ["", "ENTRADA EN CALOR", "MOVILIDAD DE HOMBROS CON BANDA Y 2 RONDAS DE 5 STRICT PRESS CON BARRA VACÍA"],
  ["", "BLOQUE 1:", "A. EMOM X 12 MIN:"],
  ["", "", "A: 2 SPLIT JERK (RPE7)"],
  ["", "", "B: 30 SEG HOLLOW HOLD"],
  ["", "BLOQUE 2:", "B. 4 RONDAS FOR TIME:"],
  ["", "", "400M RUN"],
  ["", "", "15 KB SWINGS (24/16KG)"],
  ["", "", "10 BURPEES"],
];

const ANEXO_WEEKS = ["", "EJERCICIOS", "SEMANA 1", "", "", "", "SEMANA 2", "", "", "", "SEMANA 3", "", "", "", "SEMANA 4"];
const ANEXO_COLUMNS = ["", "", ...Array(4).fill(["SERIES", "REPETICIONES", "RPE", "PORCENTAJE"]).flat()];
const ANEXO = [
  [],
  ["", "Trabajo extra para sumar los días que te indique tu coach."],
  ["", "Elegí FUERZA o GIMNÁSTICOS según lo que quieras mejorar, y sostenelo las 4 semanas del ciclo."],
  [],
  ["", "PLAN DE FUERZA"],
  ANEXO_WEEKS,
  ANEXO_COLUMNS,
  ["DIA 1", "FRONT SQUAT", "4", "6", "7", "", "4", "5", "7", "", "5", "4", "8", "", "3", "3", "8", ""],
  ["", "PENDLAY ROW", "3", "10", "7", "", "3", "8", "8", "", "4", "8", "8", "", "3", "6", "8", ""],
  ["DIA 2", "PUSH PRESS", "4", "6", "7", "", "4", "5", "7", "", "5", "4", "8", "", "3", "3", "8", ""],
  ["", "BULGARIAN SPLIT SQUAT", "3", "8", "7", "", "3", "10", "7", "", "3", "12", "8", "", "2", "10", "8", ""],
  [],
  ["", "PLAN DE GIMNASTICOS"],
  ANEXO_WEEKS,
  ANEXO_COLUMNS,
  ["DIA 1", "STRICT HSPU", "4", "5", "7", "", "5", "5", "7", "", "5", "6", "8", "", "3", "5", "7", ""],
  ["", "CHEST TO BAR", "6", "5", "", "EN EMOM", "7", "5", "", "EN EMOM", "8", "6", "", "EN EMOM", "5", "5", "", "EN EMOM"],
  ["DIA 2", "DOUBLE UNDERS", "", "10 MIN", "", "", "", "12 MIN", "", "", "", "12 MIN", "", "", "", "8 MIN", "", ""],
  ["", "TOES TO BAR", "5", "8", "7", "", "5", "10", "7", "", "6", "10", "8", "", "4", "8", "7", ""],
];

// --- Firestore: goals, and when each badge was earned ---

/** Goals as an athlete would set them: one load already within reach, one further away. */
export const DEMO_GOALS = { weeklyDays: 3, lifts: [{ exercise: "BACK SQUAT", targetKg: 72.5 }, { exercise: "DEADLIFT", targetKg: 110 }] };

/** Today in Argentina, "2026-12-14". */
export const demoToday = (now = new Date()) => now.toLocaleString("sv-SE", { timeZone: TIME_ZONE }).slice(0, 10);

/** Every tab of the demo, by name (the demo has one workbook: master, athlete file and CrossFit file at once). */
export function demoWorkbook(today: string): Record<string, string[][]> {
  return {
    ATLETAS,
    CATALOGO_EJERCICIOS: CATALOGO,
    BASE_PLANIFICACION: basePlanificacion(),
    MI_PLANIFICACION,
    REGISTRO_PLANIFICACION: registro(today),
    PLANIFICACIÓN: PLANIFICACION,
    ANEXO,
  };
}
