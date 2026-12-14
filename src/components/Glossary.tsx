"use client";

import { createContext, useContext, type ReactNode } from "react";
import { translate, type Glossary } from "@/lib/glossary";

const GlossaryContext = createContext<Glossary>({});

export function GlossaryProvider({ glossary, children }: { glossary: Glossary; children: ReactNode }) {
  return <GlossaryContext value={glossary}>{children}</GlossaryContext>;
}

/** Looks up an exercise's name in the athlete's language; undefined without one. */
export function useTranslate() {
  const glossary = useContext(GlossaryContext);
  return (text: string) => translate(glossary, text);
}

/** The translated name with the original under it, or just the original. */
export function BilingualName({ name }: { name: string }) {
  const translation = useTranslate()(name);
  if (!translation) return name;
  return (
    <>
      <span lang="zh-Hans" className="block">
        {translation}
      </span>
      <span className="block text-[0.7em] text-muted">{name}</span>
    </>
  );
}

/** The first exercises of a block, on its header. */
export function NamesPreview({ names }: { names: string[] }) {
  const translated = useTranslate();
  return names.map((name) => translated(name) ?? name).join(" · ");
}
