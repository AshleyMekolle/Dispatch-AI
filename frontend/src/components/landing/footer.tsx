import Link from "next/link";
import { Logo } from "@/components/logo";
import { SITE } from "@/lib/site";

const external = { target: "_blank", rel: "noopener noreferrer" } as const;
const linkClass = "inline-block py-1 text-ink hover:text-blue hover:underline underline-offset-4";

export function Footer() {
  const { author } = SITE;
  return (
    <footer className="border-t border-line bg-surface">
      <div className="mx-auto grid max-w-6xl gap-8 px-4 py-10 sm:px-6 md:grid-cols-[2fr_1fr_1fr]">
        <div className="max-w-sm">
          <Logo />
          <p className="mt-2 text-detail text-muted">
            A portfolio project by {author.name}, {author.role} in {author.location}. It is not a
            commercial service.
          </p>
        </div>
        <nav aria-label="Dispatch" className="text-detail">
          <p className="mb-1 font-medium text-ink">Dispatch</p>
          <ul>
            <li><Link href="/demo" className={linkClass}>Try the demo</Link></li>
            <li><Link href="/case-study" className={linkClass}>Case study</Link></li>
            <li><Link href="/privacy" className={linkClass}>Privacy</Link></li>
            <li><Link href="/terms" className={linkClass}>Terms</Link></li>
            <li><Link href="/signup" className={linkClass}>Create account</Link></li>
          </ul>
        </nav>
        <nav aria-label="Contact the author" className="text-detail">
          <p className="mb-1 font-medium text-ink">Contact</p>
          <ul>
            <li><a href={author.portfolio} {...external} className={linkClass}>Portfolio</a></li>
            <li><a href={author.github} {...external} className={linkClass}>GitHub</a></li>
            <li><a href={SITE.repo} {...external} className={linkClass}>Source code</a></li>
            <li><a href={author.linkedin} {...external} className={linkClass}>LinkedIn</a></li>
            <li><a href={`mailto:${author.email}`} className={`${linkClass} break-all`}>{author.email}</a></li>
          </ul>
        </nav>
      </div>
    </footer>
  );
}
