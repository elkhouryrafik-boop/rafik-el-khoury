import { readFileSync } from "node:fs";
import { join } from "node:path";
import Link from "next/link";
import { Journey } from "@/components/journey/Journey";
import { About } from "@/components/About";
import { Contact } from "@/components/Contact";
import { EarlierWork } from "@/components/EarlierWork";
import { Footer } from "@/components/Footer";
import { Cursor } from "@/components/Cursor";
import { Nav } from "@/components/Nav";
import { Publications } from "@/components/Publications";
import { Work } from "@/components/Work";
import type { Manifest } from "@/lib/film";

/**
 * Pins the map flight unless the visitor asked for reduced motion or the browser has no WebGL.
 * Runs before first paint so the page never flashes the plain layout first. In every other case
 * (no JavaScript, reduced motion, no WebGL) the plain sections below are what the visitor sees.
 */
const MODE_SCRIPT = `try{var c=document.createElement("canvas");if(!matchMedia("(prefers-reduced-motion: reduce)").matches&&(c.getContext("webgl2")||c.getContext("webgl")))document.documentElement.classList.add("jy-pinned")}catch(e){}`;

export default function Home() {
  // Optional street-level dives. Read at build time from public/journey/manifest.json.
  const manifest = JSON.parse(
    readFileSync(join(process.cwd(), "public", "journey", "manifest.json"), "utf-8"),
  ) as Manifest;

  return (
    <>
      <Cursor />
      <script dangerouslySetInnerHTML={{ __html: MODE_SCRIPT }} />
      {/* The plain content: the whole site as ordinary sections. Hidden while the map flight runs. */}
      <div className="jy-plain-only">
        <Nav />
      </div>
      <main id="main">
        <Journey manifest={manifest} />
        <div className="jy-plain-only">
          <div id="top" />
          <header className="mx-auto max-w-[1440px] px-6 pt-10 md:px-10 lg:px-14">
            <h1
              style={{
                fontFamily: "var(--font-display)",
                fontSize: "var(--fs-h1)",
                lineHeight: 1.05,
                letterSpacing: "-0.03em",
              }}
            >
              Rafik El Khoury
            </h1>
            <p
              className="mt-3"
              style={{
                fontFamily: "var(--font-mono)",
                fontSize: "var(--fs-micro)",
                letterSpacing: "0.14em",
                textTransform: "uppercase",
                color: "var(--ink-2)",
              }}
            >
              Urbanist and AI strategist ·{" "}
              <Link href="/plain/" prefetch={false} style={{ textDecoration: "underline", textUnderlineOffset: 4 }}>
                Plain version
              </Link>{" "}
              ·{" "}
              <a href="/cv/rafik_el_khoury_cv.pdf" style={{ textDecoration: "underline", textUnderlineOffset: 4 }}>
                CV (PDF)
              </a>
            </p>
          </header>
          <About />
          <Work />
          <Publications />
          <EarlierWork />
        </div>
        <Contact />
      </main>
      <Footer />
    </>
  );
}
