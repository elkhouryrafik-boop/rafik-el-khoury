"use client";

import { useEffect, useRef } from "react";
import { inProgress, projects } from "@/lib/projects";
import { AboutParagraphs } from "../About";
import { EarlierCard, items as earlierItems } from "../EarlierWork";
import { ProjectCard } from "../ProjectCard";

const FOCUSABLE =
  'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), video[controls], [tabindex]:not([tabindex="-1"])';

const mono = { fontFamily: "var(--font-mono)", fontSize: "var(--fs-micro)", letterSpacing: "0.14em", textTransform: "uppercase" as const };

/** What a door id opens: a project, an earlier-work entry, an in-progress item, or the About text. */
function resolve(id: string): { label: string; body: React.ReactNode } | null {
  if (id === "about") {
    return {
      label: "About me",
      body: (
        <div className="space-y-5 py-10" style={{ fontSize: "1.125rem", lineHeight: 1.65, color: "var(--ink-2)" }}>
          <h2 style={{ fontFamily: "var(--font-display)", fontSize: "var(--fs-h2)", lineHeight: 1.05, letterSpacing: "-0.03em", color: "var(--ink)" }}>About me</h2>
          <AboutParagraphs />
        </div>
      ),
    };
  }
  if (id.startsWith("p:")) {
    const p = projects.find((x) => x.id === id.slice(2));
    return p ? { label: `Project: ${p.name}`, body: <ProjectCard project={p} /> } : null;
  }
  if (id.startsWith("e:")) {
    const it = earlierItems[Number(id.slice(2))];
    return it ? { label: `${it.role}, ${it.org}`, body: <div className="py-10"><EarlierCard item={it} /></div> } : null;
  }
  if (id.startsWith("i:")) {
    const it = inProgress[Number(id.slice(2))];
    return it
      ? {
          label: it.name,
          body: (
            <div className="space-y-4 py-10">
              <p style={{ ...mono, color: "var(--accent)" }}>{it.status}</p>
              <h2 style={{ fontFamily: "var(--font-display)", fontSize: "var(--fs-h2)", lineHeight: 1.1, letterSpacing: "-0.02em" }}>{it.name}</h2>
              <p style={{ color: "var(--ink-2)", fontSize: "1.0625rem" }}>{it.line}</p>
              {it.image && (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={it.image.src} alt={it.image.caption} className="w-full border" style={{ borderColor: "var(--rule)" }} />
              )}
            </div>
          ),
        }
      : null;
  }
  return null;
}

/**
 * Right-hand panel that shows one door: a project (the site's existing ProjectCard), an earlier-work entry,
 * an in-progress item or the About text. Accessible dialog: focus moves in, Tab is trapped,
 * Esc and the backdrop close it. The caller locks page scroll and returns focus.
 */
export default function JourneyPanel({ doorId, onClose }: { doorId: string; onClose: () => void }) {
  const panelRef = useRef<HTMLDivElement>(null);
  const closeRef = useRef<HTMLButtonElement>(null);
  const closeLatest = useRef(onClose);
  useEffect(() => {
    closeLatest.current = onClose;
  });

  useEffect(() => {
    closeRef.current?.focus({ preventScroll: true });
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.preventDefault();
        closeLatest.current();
        return;
      }
      if (e.key !== "Tab") return;
      const panel = panelRef.current;
      if (!panel) return;
      const items = Array.from(panel.querySelectorAll<HTMLElement>(FOCUSABLE)).filter((el) => el.offsetParent !== null || el === document.activeElement);
      if (!items.length) return;
      const first = items[0];
      const last = items[items.length - 1];
      const active = document.activeElement as HTMLElement | null;
      if (!panel.contains(active)) {
        e.preventDefault();
        first.focus();
      } else if (e.shiftKey && active === first) {
        e.preventDefault();
        last.focus();
      } else if (!e.shiftKey && active === last) {
        e.preventDefault();
        first.focus();
      }
    };
    // Keyboard focus inside a native video's controls swallows Escape (Chrome), which would trap the user.
    // Videos in the panel are muted loops, so they are taken out of the Tab order, also when added later.
    const untab = () => panelRef.current?.querySelectorAll("video").forEach((v) => (v.tabIndex = -1));
    untab();
    const mo = new MutationObserver(untab);
    if (panelRef.current) mo.observe(panelRef.current, { childList: true, subtree: true });
    // Capture phase, so Escape is seen before anything inside the panel can stop it.
    document.addEventListener("keydown", onKey, true);
    return () => {
      mo.disconnect();
      document.removeEventListener("keydown", onKey, true);
    };
  }, []);

  const r = resolve(doorId);
  if (!r) return null;
  const projectIndex = doorId.startsWith("p:") ? projects.findIndex((p) => p.id === doorId.slice(2)) + 1 : 0;

  return (
    <>
      <div className="jy-backdrop" onClick={onClose} aria-hidden="true" />
      <div ref={panelRef} className="jy-panel" role="dialog" aria-modal="true" aria-label={r.label}>
        <div className="jy-panel-head">
          <span>{projectIndex ? `Project ${String(projectIndex).padStart(2, "0")} / ${String(projects.length).padStart(2, "0")}` : "Background"}</span>
          <button ref={closeRef} type="button" onClick={onClose} className="jy-close">
            Close <span aria-hidden="true">×</span>
          </button>
        </div>
        <div className="jy-panel-body">{r.body}</div>
      </div>
    </>
  );
}
