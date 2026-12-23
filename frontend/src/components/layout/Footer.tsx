import { Link } from 'react-router-dom'
import { BrandMark } from './BrandMark'
import { visibleNav } from './nav'
import { useAuthStore } from '@/store/authStore'

const REFERENCES = [
  { href: 'https://cpcb.nic.in/National-Air-Quality-Index/', label: 'CPCB National Air Quality Index' },
  { href: 'https://cpcb.nic.in/air-quality-standard/', label: 'NAAQS 2009 (CPCB)' },
  { href: 'https://www.who.int/publications/i/item/9789240034228', label: 'WHO Air Quality Guidelines 2021' },
  { href: 'https://www.openstreetmap.org/copyright', label: 'Map data © OpenStreetMap' },
]

export default function Footer() {
  const user = useAuthStore((s) => s.user)
  // Same rule as the sidebar: only pages this account can open, Django pages excluded
  const links = visibleNav(user)
    .flatMap((group) => group.items)
    .filter((item) => !item.external)
  return (
    <footer className="border-t border-neutral-200/80 bg-neutral-100/60 text-sm dark:border-white/[0.06] dark:bg-[#0b0f0d]">
      <div className="mx-auto grid max-w-6xl gap-8 px-4 py-10 sm:px-6 md:grid-cols-[1.4fr_1fr_1.4fr_1fr]">
        <div>
          <div className="flex items-center gap-2">
            <BrandMark className="h-7 w-7" />
            <span className="font-display text-[17px] font-medium text-neutral-900 dark:text-neutral-100">Bihar Air Quality</span>
          </div>
          <p className="mt-3 leading-relaxed text-neutral-600 dark:text-neutral-400">
            Research and analytics on measured air quality for policy, research and public awareness.
          </p>
        </div>

        <nav aria-label="Platform">
          <h3 className="text-xs font-semibold uppercase tracking-wider text-neutral-500 dark:text-neutral-400">Platform</h3>
          <ul className="mt-3 space-y-2">
            {links.map((link) => (
              <li key={link.href}>
                <Link to={link.href} className="text-neutral-700 transition-colors hover:text-forest-700 dark:text-neutral-300 dark:hover:text-forest-300">
                  {link.name}
                </Link>
              </li>
            ))}
          </ul>
        </nav>

        <nav aria-label="References">
          <h3 className="text-xs font-semibold uppercase tracking-wider text-neutral-500 dark:text-neutral-400">References</h3>
          <ul className="mt-3 space-y-2">
            {REFERENCES.map((link) => (
              <li key={link.href}>
                <a
                  href={link.href}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-neutral-700 transition-colors hover:text-forest-700 dark:text-neutral-300 dark:hover:text-forest-300"
                >
                  {link.label}
                </a>
              </li>
            ))}
          </ul>
        </nav>

        <div>
          <h3 className="text-xs font-semibold uppercase tracking-wider text-neutral-500 dark:text-neutral-400">Contact</h3>
          <address className="mt-3 not-italic leading-relaxed text-neutral-700 dark:text-neutral-300">
            ADRI-CSEC
            <br />
            Patna, Bihar
          </address>
        </div>
      </div>
      <div className="border-t border-neutral-200/80 dark:border-white/[0.06]">
        <p className="mx-auto max-w-6xl px-4 py-4 text-xs text-neutral-500 sm:px-6 dark:text-neutral-400">
          © {new Date().getFullYear()} Bihar Air Quality, ADRI-CSEC. Historical monitoring data; not a real-time alert service.
        </p>
      </div>
    </footer>
  )
}
