/**
 * Public GitHub repositories, oldest first (the order the lights come on).
 * Descriptions and creation dates were read with `gh repo view` on 2026-12-07.
 * Private repositories are deliberately not listed.
 */
export type Publication = {
  name: string;
  /** ISO date the repository was created on GitHub. */
  created: string;
  description: string;
  href: string;
};

export const publications: Publication[] = [
  {
    name: "earn-the-data",
    created: "2026-05-01",
    description: "Claude Code skill that enforces the discipline of earning the right to use data — for environmental, urban, biodiversity, climate, and remote-sensing research.",
    href: "https://github.com/elkhouryrafik-boop/earn-the-data",
  },
  {
    name: "task-dissect",
    created: "2026-05-25",
    description: "Claude Code skill: Socratic one-task-at-a-time resolution loop over a backlog",
    href: "https://github.com/elkhouryrafik-boop/task-dissect",
  },
  {
    name: "v2c-protocol",
    created: "2026-05-25",
    description: "V2C — Vibe-to-Code Protocol: 4-step adversarial multi-agent pipeline (Visionary, Architect, Adversary, Synthesizer) that stress-tests a raw idea into a Phase 1 execution brief.",
    href: "https://github.com/elkhouryrafik-boop/v2c-protocol",
  },
  {
    name: "IFC2Solar",
    created: "2026-05-29",
    description: "Read IFC building models and generate a solar analysis HTML report with interactive Plotly charts. Uses IfcOpenShell + pvlib.",
    href: "https://github.com/elkhouryrafik-boop/IFC2Solar",
  },
  {
    name: "InFraRed-Hackathon-2026",
    created: "2026-06-01",
    description: "CoolSpend — budget-constrained street-tree placement to cool Barcelona, validated on live Infrared.city UTCI. Infrared.city Buildathon 2026.",
    href: "https://github.com/elkhouryrafik-boop/InFraRed-Hackathon-2026",
  },
  {
    name: "cinematic-doc-film",
    created: "2026-06-16",
    description: "Claude Code skill: make cinematic, research-grounded documentary films — real assets + your own voice + one AI generation pass. The proven pipeline.",
    href: "https://github.com/elkhouryrafik-boop/cinematic-doc-film",
  },
  {
    name: "chillout-skill",
    created: "2026-06-22",
    description: "Claude Code skill: clean session handoff via HANDOFF.md",
    href: "https://github.com/elkhouryrafik-boop/chillout-skill",
  },
  {
    name: "revit-mcp-hardened",
    created: "2026-08-03",
    description: "Hardened MCP server for Autodesk Revit via pyRevit Routes: token auth, capability profiles, gated code execution, strict MCP error contract. Works with Claude, Copilot, Codex, Cursor.",
    href: "https://github.com/elkhouryrafik-boop/revit-mcp-hardened",
  },
  {
    name: "revit-model-mcp",
    created: "2026-09-28",
    description: "MCP server for live Autodesk Revit models: query, aggregate and inspect by default, act only behind opt-in gates",
    href: "https://github.com/elkhouryrafik-boop/revit-model-mcp",
  },
  {
    name: "crisp-for-data-free",
    created: "2026-10-16",
    description: "Free CRISP-DM Phase 1 skill for any coding agent: twelve decision artifacts forced onto disk before any data is touched. Full Phases 0-6 suite on Agensi.",
    href: "https://github.com/elkhouryrafik-boop/crisp-for-data-free",
  },
  {
    name: "field-report-pipeline",
    created: "2026-10-18",
    description: "WhatsApp field export (chat, photos, voice notes, pins) to a Word report and a reviewer sheet. faster-whisper, profiles, synthetic demo.",
    href: "https://github.com/elkhouryrafik-boop/field-report-pipeline",
  },
  {
    name: "microclimate-studio",
    created: "2026-10-19",
    description: "IFC model to 8 microclimate analyses (UTCI, wind comfort, solar, daylight, sky view) on the Infrared City SDK. FastAPI + React/deck.gl, EPW provenance library, zero-key fake engine.",
    href: "https://github.com/elkhouryrafik-boop/microclimate-studio",
  },
  {
    name: "archai-compliance",
    created: "2026-10-21",
    description: "Urban-regulation compliance checking: regulation PDF to rule graph, Rhino 8 geometry to metrics, cited PASS/FAIL report. Invented regulation corpus.",
    href: "https://github.com/elkhouryrafik-boop/archai-compliance",
  },
  {
    name: "cgate",
    created: "2026-10-21",
    description: "Deterministic tender compliance checking: compile a solicitation, lint it for planted-defect classes, quote every finding verbatim. No LLM in the review path.",
    href: "https://github.com/elkhouryrafik-boop/cgate",
  },
  {
    name: "render-studio",
    created: "2026-10-21",
    description: "AI rendering studio for architects: sketches, massing, plans and CAD (DXF/IFC) to renders on fal.ai. Bring your own FAL_KEY; fake engine for a zero-key demo.",
    href: "https://github.com/elkhouryrafik-boop/render-studio",
  },
  {
    name: "ushade",
    created: "2026-10-27",
    description: "Climate-aware shade placement for mass outdoor events: UTCI heat grid x crowd-density demand, maximal-covering placement with an optimality certificate, provenance tier on every number. Synthetic operator data.",
    href: "https://github.com/elkhouryrafik-boop/ushade",
  },
];
