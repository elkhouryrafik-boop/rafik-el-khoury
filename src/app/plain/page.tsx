import type { Metadata } from "next";
import Link from "next/link";
import { Nav } from "@/components/Nav";
import { Work } from "@/components/Work";
import { About } from "@/components/About";
import { Publications } from "@/components/Publications";
import { EarlierWork } from "@/components/EarlierWork";
import { Contact } from "@/components/Contact";
import { Footer } from "@/components/Footer";
import { Cursor } from "@/components/Cursor";

export const metadata: Metadata = {
  title: "Rafik El Khoury · Plain CV",
  description:
    "The same work as the home page, as an ordinary page with no film: about, work, publications, earlier work and contact.",
  alternates: { canonical: "/plain/" },
};

export default function Plain() {
  return (
    <>
      <Cursor />
      <Nav />
      <main id="main">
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
            <Link href="/" prefetch={false} style={{ textDecoration: "underline", textUnderlineOffset: 4 }}>
              See the film version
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
        <Contact />
      </main>
      <Footer />
    </>
  );
}
