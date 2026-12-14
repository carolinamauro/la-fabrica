"use client";

import { useFormStatus } from "react-dom";
import { startDemoAction } from "@/app/actions";

function Submit() {
  const { pending } = useFormStatus();
  return (
    <button
      type="submit"
      disabled={pending}
      className="h-14 w-full rounded-xl border border-line font-display text-xl font-extrabold tracking-wider text-foreground uppercase active:translate-y-px disabled:opacity-60"
    >
      {pending ? "Entrando…" : "Probar demo"}
    </button>
  );
}

/** Enters the app as a made-up athlete, to try it without an account (nothing touches real sheets). */
export function DemoButton() {
  return (
    <form action={startDemoAction} className="flex flex-col gap-2">
      <Submit />
      <p className="text-center text-sm text-muted">Sin cuenta: datos inventados que podés cargar y reiniciar.</p>
    </form>
  );
}
