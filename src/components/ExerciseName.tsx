"use client";

import { useState } from "react";
import { liftName } from "@/lib/crossfit-log";
import { vibrate } from "@/lib/feedback";
import { useTranslate } from "./Glossary";
import { CopyIcon, SearchIcon } from "./icons";
import { Sheet } from "./Sheet";

const URLS = /https?:\/\/\S+/g;

/** What to copy or look up: "4 BACK SQUAT (80%)" → "BACK SQUAT"; names without counts stay as they are. */
export function searchName(text: string): string {
  const clean = text.replace(URLS, "").trim();
  return liftName(clean) || clean.replace(/\s+/g, " ");
}

/** Copies, also where the Clipboard API isn't allowed (an old WebView, plain http). */
async function copy(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    const area = document.createElement("textarea");
    area.value = text;
    area.setAttribute("readonly", "");
    area.style.cssText = "position:fixed;opacity:0";
    document.body.append(area);
    area.select();
    const done = document.execCommand("copy");
    area.remove();
    return done;
  }
}

/**
 * An exercise's name that opens Copiar / Buscar en Google / YouTube when tapped, so it's easy to
 * look it up. Links written in the line (videos) stay separate, as links. For an athlete who reads
 * another language, the translated name leads, with the original under it, and both can be copied
 * and searched.
 */
export function ExerciseName({ text, className }: { text: string; className?: string }) {
  const [open, setOpen] = useState(false);
  const [copied, setCopied] = useState("");
  const name = searchName(text);
  const translation = useTranslate()(text);
  const links = text.match(URLS) ?? [];
  const shown = text.replace(URLS, "").trim();

  return (
    <>
      <button
        type="button"
        onClick={() => {
          setCopied("");
          setOpen(true);
        }}
        className={`text-left select-text decoration-muted/50 decoration-dotted underline-offset-4 active:underline ${className ?? ""}`}
      >
        {translation ? <span lang="zh-Hans">{translation}</span> : shown}
        <SearchIcon className="ml-1.5 inline size-[0.7em] align-baseline text-muted/60" />
        {translation && <span className="block text-[0.75em] text-muted">{shown}</span>}
      </button>
      {links.map((url) => (
        <a key={url} href={url} target="_blank" rel="noopener noreferrer" className="ml-1.5 font-sans text-base font-semibold text-accent normal-case underline">
          {/youtu\.?be/.test(url) ? "Ver video" : "Abrir link"}
        </a>
      ))}

      {open && (
        <Sheet label={`Buscar ${name}`} onDismiss={() => setOpen(false)} className="gap-3 bg-background px-4 pt-4">
          <p className="font-display text-sm font-bold tracking-widest text-accent uppercase">Ejercicio</p>
          {/* Selectable too, to copy just a part of it. */}
          {translation && (
            <p lang="zh-Hans" className="text-3xl leading-tight font-bold select-text">
              {translation}
            </p>
          )}
          <p className={`font-display leading-tight font-bold uppercase select-text ${translation ? "text-xl text-muted" : "text-3xl"}`}>{name}</p>
          {shown.toUpperCase() !== name && <p className="text-sm text-muted select-text">{shown}</p>}
          {translation && (
            <LookUp
              name={translation}
              copied={copied === translation}
              onCopied={setCopied}
              labels={{ copy: "复制中文", copied: "已复制", search: "用中文搜索" }}
              bilibili
            />
          )}
          <LookUp
            name={name}
            copied={copied === name}
            onCopied={setCopied}
            labels={translation ? { copy: "复制原文", copied: "已复制", search: "用原文搜索" } : { copy: "Copiar", copied: "¡Copiado!" }}
            secondary={Boolean(translation)}
          />
        </Sheet>
      )}
    </>
  );
}

type LookUpLabels = { copy: string; copied: string; search?: string };

/** Copy a name and search it. With `bilibili`, also there (Google and YouTube are blocked in China). */
function LookUp({
  name,
  copied,
  onCopied,
  labels,
  bilibili = false,
  secondary = false,
}: {
  name: string;
  copied: boolean;
  onCopied: (name: string) => void;
  labels: LookUpLabels;
  bilibili?: boolean;
  secondary?: boolean;
}) {
  const query = encodeURIComponent(name);
  const sites = [
    { label: "Google", href: `https://www.google.com/search?q=${query}` },
    { label: "YouTube", href: `https://www.youtube.com/results?search_query=${query}` },
    ...(bilibili ? [{ label: "Bilibili", href: `https://search.bilibili.com/all?keyword=${query}` }] : []),
  ];
  return (
    <>
      <button
        type="button"
        onClick={async () => {
          if (await copy(name)) {
            onCopied(name);
            vibrate(20);
          }
        }}
        className={`mt-2 flex items-center justify-center gap-2 rounded-xl font-display text-xl font-extrabold tracking-wider uppercase ${
          secondary ? "h-12 border border-line" : "h-14 bg-accent text-background"
        }`}
      >
        <CopyIcon />
        {copied ? labels.copied : labels.copy}
      </button>
      {labels.search && <p className="text-sm text-muted">{labels.search}</p>}
      <div className={`grid gap-2 ${bilibili ? "grid-cols-3" : "grid-cols-2"}`}>
        {sites.map((site) => (
          <a
            key={site.label}
            href={site.href}
            target="_blank"
            rel="noopener noreferrer"
            className={`flex h-12 items-center justify-center gap-2 rounded-xl border border-line font-display font-bold tracking-wider uppercase ${
              bilibili ? "text-base" : "text-lg"
            }`}
          >
            <SearchIcon />
            {site.label}
          </a>
        ))}
      </div>
    </>
  );
}
