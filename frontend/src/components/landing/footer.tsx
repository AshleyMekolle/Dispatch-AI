import Link from "next/link";
import { Logo } from "@/components/logo";
import { SITE } from "@/lib/site";

const external = { target: "_blank", rel: "noopener noreferrer" } as const;

export function Footer() {
  const { author } = SITE;
  return (
    <footer className="border-t border-line bg-surface">
      <div className="mx-auto max-w-6xl px-6 py-14">
        <div className="grid gap-10 md:grid-cols-3">
          <div className="md:max-w-sm">
            <Logo />
            <p className="mt-4 text-[14px] leading-relaxed text-ink">
              Designed and built by{" "}
              <a
                href={author.portfolio}
                {...external}
                className="font-medium underline underline-offset-2 hover:text-primary"
              >
                {author.name}
              </a>
              .
            </p>
            <p className="mt-1 text-[13.5px] text-muted">
              {author.role}, {author.location}
            </p>
          </div>

          <nav aria-label="Product">
            <p className="mb-4 text-[13px] font-semibold text-ink">Product</p>
            <ul className="space-y-2.5 text-[13.5px] text-muted">
              <li><Link href="/#product" className="hover:text-ink">How it works</Link></li>
              <li><Link href="/#integrations" className="hover:text-ink">Integrations</Link></li>
              <li><Link href="/demo" className="hover:text-ink">Try the demo</Link></li>
              <li><Link href="/case-study" className="hover:text-ink">Case study</Link></li>
              <li><Link href="/privacy" className="hover:text-ink">Privacy</Link></li>
              <li><Link href="/terms" className="hover:text-ink">Terms</Link></li>
            </ul>
          </nav>

          <nav aria-label="Contact the author">
            <p className="mb-4 text-[13px] font-semibold text-ink">Find me</p>
            <ul className="space-y-2.5 text-[13.5px] text-muted">
              <li><a href={author.portfolio} {...external} className="hover:text-ink">Portfolio</a></li>
              <li><a href={author.github} {...external} className="hover:text-ink">GitHub</a></li>
              <li><a href={SITE.repo} {...external} className="hover:text-ink">Dispatch source code</a></li>
              <li><a href={author.linkedin} {...external} className="hover:text-ink">LinkedIn</a></li>
              <li><a href={`mailto:${author.email}`} className="hover:text-ink">{author.email}</a></li>
            </ul>
          </nav>
        </div>
        <p className="mt-12 border-t border-line pt-7 text-[13px] text-muted">
          © 2026 {author.name}. Dispatch is a portfolio project, not a commercial service.
        </p>
      </div>
    </footer>
  );
}
