import { publications } from "@/lib/publications";
import { SectionLabel } from "./SectionLabel";

const mono = {
  fontFamily: "var(--font-mono)",
  fontSize: "var(--fs-micro)",
  letterSpacing: "0.14em",
  textTransform: "uppercase" as const,
};

/** Public GitHub repositories, oldest first. Plain list: no film, no script needed. */
export function Publications() {
  return (
    <section
      id="publications"
      className="mx-auto max-w-[1440px] px-6 py-24 md:px-10 md:py-32 lg:px-14"
    >
      <SectionLabel number="03">Publications</SectionLabel>
      <h2
        className="mt-6 max-w-[20ch]"
        style={{
          fontFamily: "var(--font-display)",
          fontSize: "var(--fs-h1)",
          lineHeight: 1.05,
          letterSpacing: "-0.03em",
        }}
      >
        Public repositories
      </h2>
      <p className="mt-4 max-w-[60ch]" style={{ color: "var(--ink-2)" }}>
        {publications.length} repositories on GitHub, in the order they were published.
      </p>

      <ol className="mt-10 border-t" style={{ borderColor: "var(--ink)" }}>
        {publications.map((pub) => (
          <li
            key={pub.name}
            className="grid grid-cols-12 gap-x-6 gap-y-1 border-b py-4"
            style={{ borderColor: "var(--rule)" }}
          >
            <span className="col-span-12 md:col-span-2" style={{ ...mono, color: "var(--ink-3)" }}>
              {pub.created}
            </span>
            <a
              href={pub.href}
              target="_blank"
              rel="noreferrer"
              className="col-span-12 break-words md:col-span-4"
              style={{ fontFamily: "var(--font-mono)", fontSize: "var(--fs-meta)", color: "var(--ink)", textDecoration: "underline", textUnderlineOffset: 4 }}
            >
              {pub.name} <span aria-hidden>↗</span>
            </a>
            <span className="col-span-12 md:col-span-6" style={{ color: "var(--ink-2)", lineHeight: 1.5 }}>
              {pub.description}
            </span>
          </li>
        ))}
      </ol>
    </section>
  );
}
