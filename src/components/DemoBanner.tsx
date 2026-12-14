import { resetDemoAction } from "@/app/actions";
import { isDemoSession } from "@/lib/session";

/** Under the header in the public demo: says the data is made up, and offers to start over (the header's Salir leaves it). */
export async function DemoBanner() {
  if (!(await isDemoSession())) return null;
  return (
    <div
      role="note"
      className="flex items-center justify-between gap-2 border-t border-accent/30 bg-accent-soft pr-[max(1rem,env(safe-area-inset-right))] pl-[max(1rem,env(safe-area-inset-left))] text-sm"
    >
      <p className="min-w-0 py-1.5">
        <span className="font-display font-bold tracking-wider text-accent uppercase">Modo demo</span>
        <span className="text-muted"> · Datos inventados, se guardan solo en este navegador.</span>
      </p>
      <form action={resetDemoAction} className="shrink-0">
        <button type="submit" className="h-9 px-2 font-display font-bold tracking-wider text-accent uppercase">
          Reiniciar
        </button>
      </form>
    </div>
  );
}
