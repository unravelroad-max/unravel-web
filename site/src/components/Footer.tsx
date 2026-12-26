import { formatINR } from '@/lib/pricing';
import { SITE } from '@/lib/site';

const links = [
  { href: '#how-we-earn', label: 'How we earn' },
  { href: '#trips', label: 'Trips' },
  { href: '#trust', label: 'Why trust us' },
];

// Short on purpose. The bottom padding keeps the floating WhatsApp button off the last line, and from sm to xl
// the links stand 56px in from the right, clear of the column the button scrolls over.
export function Footer() {
  return (
    <footer className="on-deep bg-deep pb-24 pt-10">
      <div className="container-road sm:flex sm:items-start sm:justify-between sm:gap-12">
        <div className="max-w-md">
          <p className="font-display text-2xl font-bold">{SITE.name}</p>
          <p className="mt-2">
            Door to door trips. You pay us {formatINR(0)}. Prices are the same as booking direct, and every trip shows
            what partners pay us.
          </p>
          <p className="mt-4 text-sm text-ink-muted">{SITE.domain}</p>
        </div>

        <nav aria-label="Footer" className="mt-4 sm:mr-14 sm:mt-0 xl:mr-0">
          <ul className="-mx-3 flex flex-wrap sm:-mt-1 sm:flex-col sm:items-end">
            {links.map((link) => (
              <li key={link.href}>
                <a
                  href={link.href}
                  className="inline-flex min-h-11 items-center whitespace-nowrap rounded-control px-3 font-semibold text-ink-muted underline-offset-4 transition-colors duration-micro ease-out hover:text-ink hover:underline"
                >
                  {link.label}
                </a>
              </li>
            ))}
          </ul>
        </nav>
      </div>
    </footer>
  );
}
