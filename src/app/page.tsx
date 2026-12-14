import { AppShell, Message } from "@/components/AppShell";
import { CrossfitScreen } from "@/components/CrossfitScreen";
import { singleParams } from "@/components/format";
import { PersonalizedView } from "@/components/PersonalizedView";
import { PlanSwitcher } from "@/components/PlanSwitcher";
import { getAchievements } from "@/lib/achievements-data";
import { findAthleteByEmail } from "@/lib/athletes";
import { getGlossary } from "@/lib/glossary-data";
import { getPersonalizedPlan } from "@/lib/personalized";
import { getAvailablePlans, hasHistory } from "@/lib/plans";
import { getSavedPlan } from "@/lib/results";
import { getSession } from "@/lib/session";

/** The athlete's main plan, the one set in the master ATLETAS tab. */
export default async function HomePage({ searchParams }: PageProps<"/">) {
  const params = singleParams(await searchParams);

  // Re-checked on every visit: if the coach deactivates an athlete, access stops right away.
  const session = await getSession();
  const athlete = session ? await findAthleteByEmail(session.email) : null;

  if (!athlete) {
    return (
      <AppShell>
        <Message title="Tu cuenta no está activa">Pedile a tu coach que revise tu email en la lista de atletas.</Message>
      </AppShell>
    );
  }

  if (athlete.planType === "CROSSFIT") {
    // CrossFit results live in Firestore, so these athletes have a Historial and Logros too.
    return <CrossfitScreen athlete={athlete} params={params} path="/" nav={<PlanSwitcher plans={["CROSSFIT"]} active="CROSSFIT" history />} />;
  }

  const [plans, plan, achievements, glossary] = await Promise.all([
    getAvailablePlans(athlete),
    getPersonalizedPlan(athlete, { week: params.week, day: params.day }),
    // Badges are remembered on the Logros page, where they are celebrated.
    getAchievements(athlete, { remember: false }).catch((error) => {
      console.error("HomePage: achievements unavailable", { athleteId: athlete.id, error });
      return null;
    }),
    getGlossary(athlete),
  ]);
  // Every day's results at once: switching weeks and days happens on the phone, with no new load.
  const saved = plan
    ? await getSavedPlan(athlete, plan.weeks.flatMap((w) => w.days.map((day) => ({ week: w.week, day }))))
    : { days: {}, bestLoads: {} };
  return (
    <AppShell name={athlete.firstName} glossary={glossary} nav={<PlanSwitcher plans={plans} active="PERSONALIZED" history={hasHistory(athlete, plans)} />}>
      {plan ? (
        <PersonalizedView
          plan={plan}
          saved={saved}
          streak={
            achievements && {
              weeks: achievements.streak,
              days: achievements.thisWeek.days,
              goal: achievements.goals.weeklyDays,
              weekdays: achievements.thisWeek.weekdays,
              newBadges: achievements.fresh.length,
            }
          }
        />
      ) : (
        <Message title="Tu planificación todavía no está lista">Tu coach la está preparando. Volvé a mirar más tarde.</Message>
      )}
    </AppShell>
  );
}
