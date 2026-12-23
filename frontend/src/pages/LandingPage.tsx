import { useRef } from 'react'
import { Link } from 'react-router-dom'
import {
  Activity,
  AlertTriangle,
  ArrowRight,
  ArrowUpRight,
  Database,
  Download,
  FlaskConical,
  HeartPulse,
  LayoutDashboard,
  Map as MapIcon,
  RefreshCw,
} from 'lucide-react'
import { Button } from '@/components/ui/button'
import { BrandMark } from '@/components/layout/BrandMark'
import Footer from '@/components/layout/Footer'
import { authUtils } from '@/lib/utils/auth'
import { useAnalytics } from '@/lib/analytics/useAnalytics'
import type { Insights, Meta, Overview, Stations } from '@/lib/analytics/types'
import {
  CATEGORY_COLOR,
  CATEGORY_INK,
  CATEGORY_ORDER,
  CATEGORY_RANGE,
  categoryOf,
  fmt,
  fmtDate,
  fmtInt,
  fmtPct,
  pollutantName,
} from '@/lib/analytics/format'
import { cn } from '@/lib/utils'
import { EASE, gsap, prefersReducedMotion, useGSAP, useReveal } from '@/lib/motion'
import { SplitText } from '@/components/reactbits/SplitText'
import { SpotlightCard } from '@/components/reactbits/SpotlightCard'
import { Magnet } from '@/components/reactbits/Magnet'
import { TiltCard } from '@/components/motion/TiltCard'
import { CountUp } from '@/components/motion/CountUp'
import { SeverityChip } from '@/components/analytics/PageParts'

const NO_QUERY = {}

const FEATURES = [
  {
    to: '/dashboard',
    icon: LayoutDashboard,
    title: 'Overview',
    text: 'Network-wide AQI, pollutant summaries against NAAQS, station ranking and computed insights for any period.',
  },
  {
    to: '/aqi',
    icon: Activity,
    title: 'AQI analytics',
    text: 'Daily to yearly trends with anomaly markers, calendar and seasonal heatmaps, distributions and box plots.',
  },
  {
    to: '/pollutants',
    icon: FlaskConical,
    title: 'Pollutants & weather',
    text: 'PM2.5, PM10, NO₂, SO₂, CO, O₃ and NH₃ by station, Spearman correlations and links with temperature, humidity and wind.',
  },
  {
    to: '/health',
    icon: HeartPulse,
    title: 'Health & exposure',
    text: 'Days in each CPCB health category, WHO 2021 and NAAQS exceedance, and multi-day pollution episodes.',
  },
  {
    to: '/map',
    icon: MapIcon,
    title: 'District map',
    text: 'Monitored districts plotted at verified town-centre coordinates, coloured by AQI category or concentration.',
  },
  {
    to: '/export',
    icon: Download,
    title: 'Data export',
    text: 'Download the filtered daily station records as CSV, with a column dictionary and units.',
  },
]

export function LandingPage() {
  const signedIn = authUtils.isAuthenticated()
  const meta = useAnalytics<Meta>('meta', NO_QUERY)
  const overview = useAnalytics<Overview>('overview', NO_QUERY)
  const stations = useAnalytics<Stations>('stations', { metric: 'aqi' })
  const insights = useAnalytics<Insights>('insights', { metric: 'aqi' })
  const pageRef = useRef<HTMLDivElement>(null)
  const heroRef = useRef<HTMLElement>(null)

  useReveal(pageRef, { y: 24, stagger: 0.07 })

  // Hero: staged entrance, then the video and the snapshot cards drift at
  // different rates as the page scrolls (depth without a 3D library)
  useGSAP(
    () => {
      if (prefersReducedMotion()) return
      gsap
        .timeline({ defaults: { ease: EASE.out } })
        .from('[data-hero-fade]', { autoAlpha: 0, y: 18, duration: 0.8, stagger: 0.09, clearProps: 'transform,opacity,visibility' }, 0.35)
        .from('[data-hero-card]', { autoAlpha: 0, y: 36, rotateX: 10, duration: 1.1, ease: EASE.expo, clearProps: 'opacity,visibility' }, 0.5)
        .from('[data-hero-card-back]', { autoAlpha: 0, y: 24, duration: 1, ease: EASE.expo }, 0.62)
      const scrub = { trigger: heroRef.current, start: 'top top', end: 'bottom top', scrub: 0.6 }
      gsap.to('[data-hero-video]', { yPercent: 16, scale: 1.08, ease: 'none', scrollTrigger: scrub })
      gsap.to('[data-hero-copy]', { y: -48, ease: 'none', scrollTrigger: scrub })
      gsap.to('[data-hero-stack]', { y: -90, ease: 'none', scrollTrigger: scrub })
      gsap.to('[data-hero-card-back]', { y: -40, ease: 'none', scrollTrigger: scrub })
    },
    { scope: heroRef }
  )

  const failed = meta.error || overview.error || stations.error
  const retryAll = () => {
    meta.retry()
    overview.retry()
    stations.retry()
    insights.retry()
  }

  const coverage = meta.data ? describeCoverage(meta.data) : null

  return (
    <div ref={pageRef} className="min-h-screen bg-background text-neutral-900 dark:text-neutral-100">
      {/* Hero */}
      <section ref={heroRef} className="grain relative isolate overflow-hidden bg-[#08110d] text-white">
        <video
          autoPlay
          loop
          muted
          playsInline
          aria-hidden
          data-hero-video
          className="absolute inset-0 -z-20 h-full w-full origin-top object-cover opacity-55 motion-reduce:hidden"
        >
          <source src="/videos/hero-video.mp4" type="video/mp4" />
        </video>
        <div className="absolute inset-0 -z-10 bg-[linear-gradient(180deg,rgb(8_17_13/0.72)_0%,rgb(8_17_13/0.55)_42%,rgb(13_17_16/0.92)_82%,rgb(13_17_16/1)_94%)]" aria-hidden />
        <div className="absolute inset-0 -z-10 bg-[radial-gradient(900px_420px_at_12%_100%,rgb(43_138_100/0.28),transparent_70%)] [mask-image:linear-gradient(to_bottom,black_55%,transparent_98%)]" aria-hidden />

        <header className="relative mx-auto flex max-w-6xl items-center justify-between gap-4 px-4 py-5 sm:px-6">
          <Link to="/" className="flex items-center gap-2.5 rounded-lg outline-none focus-visible:ring-2 focus-visible:ring-white/60">
            <BrandMark className="h-8 w-8" />
            <span className="font-display text-[17px] font-medium tracking-tight">Bihar Air Quality</span>
          </Link>
          <nav className="flex items-center gap-1 rounded-full border border-white/10 bg-white/[0.06] p-1 backdrop-blur-md">
            <a href="#findings" className="hidden rounded-full px-3 py-1.5 text-sm text-white/75 transition-colors hover:bg-white/10 hover:text-white md:block">
              Findings
            </a>
            <a href="#platform" className="hidden rounded-full px-3 py-1.5 text-sm text-white/75 transition-colors hover:bg-white/10 hover:text-white md:block">
              Platform
            </a>
            <a href="#methodology" className="hidden rounded-full px-3 py-1.5 text-sm text-white/75 transition-colors hover:bg-white/10 hover:text-white md:block">
              Method
            </a>
            {signedIn ? (
              <Button asChild size="sm" className="rounded-full bg-white text-neutral-900 hover:bg-neutral-100">
                <Link to="/dashboard">Open dashboard</Link>
              </Button>
            ) : (
              <>
                <Button asChild size="sm" variant="ghost" className="rounded-full text-white hover:bg-white/10 hover:text-white">
                  <Link to="/login">Sign in</Link>
                </Button>
                <Button asChild size="sm" className="rounded-full bg-white text-neutral-900 hover:bg-neutral-100">
                  <Link to="/register">Create account</Link>
                </Button>
              </>
            )}
          </nav>
        </header>

        <div className="relative mx-auto grid max-w-6xl items-center gap-12 px-4 pb-24 pt-14 sm:px-6 sm:pb-32 sm:pt-20 lg:grid-cols-[minmax(0,7fr)_minmax(0,5fr)]">
          <div data-hero-copy>
            <p data-hero-fade className="inline-flex items-center gap-2 rounded-full border border-white/10 bg-white/[0.05] px-3 py-1 text-xs font-medium uppercase tracking-[0.16em] text-mint-200">
              <span className="h-1.5 w-1.5 rounded-full bg-mint-300" aria-hidden />
              Air quality research &amp; analytics
            </p>
            <SplitText
              tag="h1"
              text="Measured air quality across Bihar, in one place"
              splitType="words"
              delay={0.15}
              stagger={0.06}
              duration={1}
              className="mt-6 max-w-3xl font-display text-[44px] font-normal leading-[1.04] tracking-[-0.02em] text-white sm:text-6xl lg:text-[68px]"
            />
            <p data-hero-fade className="mt-6 max-w-2xl text-lg leading-relaxed text-neutral-300">
              {coverage ? (
                <>
                  Daily averages from {coverage.stations} continuous monitoring stations in {coverage.districts}, {coverage.years}.
                  Explore AQI and pollutant trends, seasonal patterns, health-category exposure and district comparisons.
                </>
              ) : (
                <>Daily averages from continuous ambient air quality monitoring stations. Explore AQI and pollutant trends, seasonal patterns, health-category exposure and district comparisons.</>
              )}
            </p>
            <div data-hero-fade className="mt-9 flex flex-wrap items-center gap-3">
              <Magnet padding={50} strength={6} maxOffset={8}>
                <Button
                  asChild
                  size="lg"
                  className="group h-12 rounded-full bg-mint-200 px-6 text-[15px] font-semibold text-forest-950 shadow-[0_12px_30px_-12px_rgb(142_220_187/0.6),inset_0_1px_0_rgb(255_255_255/0.6)] hover:bg-mint-100"
                >
                  <Link to="/dashboard">
                    Explore the dashboard
                    <ArrowRight className="ml-2 h-4 w-4 transition-transform duration-base ease-out group-hover:translate-x-0.5" aria-hidden />
                  </Link>
                </Button>
              </Magnet>
              <Magnet padding={40} strength={7} maxOffset={6}>
                <Button asChild size="lg" variant="outline" className="h-12 rounded-full border-white/20 bg-white/[0.04] px-6 text-[15px] text-white backdrop-blur-sm hover:bg-white/10 hover:text-white">
                  <a href="#findings">See what the data shows</a>
                </Button>
              </Magnet>
            </div>
            {!signedIn && (
              <p data-hero-fade className="mt-4 text-sm text-neutral-400">
                The dashboard needs a free account.
              </p>
            )}
          </div>

          <div data-hero-stack className="relative mx-auto w-full max-w-md [perspective:1200px] lg:mx-0">
            {/* back layer: depth for the snapshot card */}
            <div
              data-hero-card-back
              className="absolute inset-x-6 -bottom-5 top-6 -z-10 rounded-[26px] border border-white/[0.07] bg-white/[0.03] backdrop-blur-sm"
              aria-hidden
            />
            <div data-hero-card>
              <Snapshot overview={overview.data} failed={Boolean(failed)} />
            </div>
          </div>
        </div>
      </section>

      {/* At a glance */}
      <section className="border-b border-neutral-200/80 dark:border-white/[0.06]" aria-labelledby="glance-title">
        <div className="mx-auto max-w-6xl px-4 py-20 sm:px-6">
          <div data-reveal className="flex flex-wrap items-end justify-between gap-2">
            <div>
              <p className="eyebrow">Full record</p>
              <h2 id="glance-title" className="mt-2 font-display text-[34px] font-normal leading-tight tracking-[-0.015em]">
                At a glance
              </h2>
              <p className="mt-1 text-sm text-neutral-500 dark:text-neutral-400">
                {overview.data?.counts.first_date
                  ? `All stations, ${fmtDate(overview.data.counts.first_date)} – ${fmtDate(overview.data.counts.last_date)}. Historical daily data, not a live feed.`
                  : 'All stations, full record. Historical daily data, not a live feed.'}
              </p>
            </div>
          </div>

          {failed ? (
            <div className="mt-6 flex flex-wrap items-center gap-3 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-800 dark:border-red-900/60 dark:bg-red-950/40 dark:text-red-200">
              <AlertTriangle className="h-4 w-4 shrink-0" aria-hidden />
              <span>{failed}</span>
              <Button size="sm" variant="outline" onClick={retryAll} className="ml-auto">
                <RefreshCw className="mr-1.5 h-3.5 w-3.5" aria-hidden />
                Retry
              </Button>
            </div>
          ) : (
            <Glance overview={overview.data} stations={stations.data} />
          )}
        </div>
      </section>

      {/* Findings */}
      <section
        id="findings"
        className="scroll-mt-4 border-b border-neutral-200/80 bg-neutral-100/50 dark:border-white/[0.06] dark:bg-[#0b0f0d]"
        aria-labelledby="findings-title"
      >
        <div className="mx-auto max-w-6xl px-4 py-20 sm:px-6">
          <div data-reveal>
            <p className="eyebrow">Computed, not curated</p>
            <h2 id="findings-title" className="mt-2 font-display text-[34px] font-normal leading-tight tracking-[-0.015em]">
              What the data shows
            </h2>
            <p className="mt-1 max-w-2xl text-sm text-neutral-500 dark:text-neutral-400">
              Computed from the full record each time the data is updated; the method behind each finding is shown in the dashboard.
            </p>
          </div>
          {insights.error ? (
            <p className="mt-6 text-sm text-red-700 dark:text-red-300">{insights.error}</p>
          ) : (
            <ul className="mt-8 grid gap-4 md:grid-cols-2">
              {insights.data
                ? insights.data.insights.slice(0, 6).map((insight) => (
                    <SpotlightCard as="li" key={insight.id} className="surface surface-interactive p-5">
                      <div className="flex items-start gap-3">
                        <SeverityChip severity={insight.severity} />
                        <div className="min-w-0">
                          <p className="font-medium leading-snug">{insight.title}</p>
                          <p className="mt-1.5 text-sm leading-relaxed text-neutral-600 dark:text-neutral-400">{insight.detail}</p>
                        </div>
                      </div>
                    </SpotlightCard>
                  ))
                : Array.from({ length: 4 }, (_, i) => <li key={i} className="h-28 animate-pulse rounded-card border border-neutral-200 bg-white dark:border-white/[0.06] dark:bg-neutral-900" />)}
            </ul>
          )}
        </div>
      </section>

      {/* Features */}
      <section id="platform" className="scroll-mt-4 border-b border-neutral-200/80 dark:border-white/[0.06]" aria-labelledby="features-title">
        <div className="mx-auto max-w-6xl px-4 py-20 sm:px-6">
          <div data-reveal>
            <p className="eyebrow">Six connected views</p>
            <h2 id="features-title" className="mt-2 font-display text-[34px] font-normal leading-tight tracking-[-0.015em]">
              Inside the platform
            </h2>
            <p className="mt-1 text-sm text-neutral-500 dark:text-neutral-400">
              Every view shares one set of filters: date range, location, season and AQI category.
            </p>
          </div>
          <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {FEATURES.map(({ to, icon: Icon, title, text }) => (
              <Link
                key={to}
                to={to}
                data-reveal
                className="surface surface-interactive group block p-5 hover:-translate-y-0.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-forest-500"
              >
                <span className="grid h-9 w-9 place-items-center rounded-xl bg-forest-50 text-forest-700 ring-1 ring-inset ring-forest-100 transition-colors duration-base group-hover:bg-forest-700 group-hover:text-white dark:bg-forest-900/40 dark:text-forest-300 dark:ring-forest-800/50 dark:group-hover:bg-forest-400 dark:group-hover:text-neutral-950">
                  <Icon className="h-[18px] w-[18px]" aria-hidden />
                </span>
                <p className="mt-4 flex items-center gap-1 font-medium">
                  {title}
                  <ArrowUpRight
                    className="h-3.5 w-3.5 -translate-x-1 opacity-0 transition-[opacity,transform] duration-base ease-out group-hover:translate-x-0 group-hover:opacity-100"
                    aria-hidden
                  />
                </p>
                <p className="mt-1 text-sm leading-relaxed text-neutral-600 dark:text-neutral-400">{text}</p>
              </Link>
            ))}
          </div>
        </div>
      </section>

      {/* Data & method */}
      <section id="methodology" className="scroll-mt-4" aria-labelledby="method-title">
        <div className="mx-auto grid max-w-6xl gap-10 px-4 py-20 sm:px-6 lg:grid-cols-[1fr_2fr]">
          <div data-reveal>
            <span className="grid h-9 w-9 place-items-center rounded-xl bg-forest-50 text-forest-700 ring-1 ring-inset ring-forest-100 dark:bg-forest-900/40 dark:text-forest-300 dark:ring-forest-800/50">
              <Database className="h-[18px] w-[18px]" aria-hidden />
            </span>
            <h2 id="method-title" className="mt-4 font-display text-[34px] font-normal leading-tight tracking-[-0.015em]">
              Data &amp; method
            </h2>
            <p className="mt-2 max-w-xs text-sm leading-relaxed text-neutral-500 dark:text-neutral-400">
              What is measured, how the index is computed, and what the figures can and cannot tell you.
            </p>
          </div>
          <dl className="grid gap-x-8 gap-y-7 text-sm leading-relaxed sm:grid-cols-2">
            <div data-reveal className="border-t border-neutral-200 pt-4 dark:border-white/[0.08]">
              <dt className="font-medium">Source</dt>
              <dd className="mt-1 text-neutral-600 dark:text-neutral-400">
                Daily averages from continuous ambient air quality monitoring stations operated by the Bihar State Pollution Control Board
                {coverage?.hasMpcb ? ', plus Maharashtra Pollution Control Board stations in Aurangabad (MH) that are in the same dataset' : ''}.
              </dd>
            </div>
            <div data-reveal className="border-t border-neutral-200 pt-4 dark:border-white/[0.08]">
              <dt className="font-medium">AQI</dt>
              <dd className="mt-1 text-neutral-600 dark:text-neutral-400">
                CPCB National AQI sub-indices from 24-hour PM2.5, PM10, NO₂, SO₂ and NH₃; reported only when at least three pollutants, including PM2.5 or PM10, were measured. CO and O₃ need 8-hour maxima the daily data does not hold.
              </dd>
            </div>
            <div data-reveal className="border-t border-neutral-200 pt-4 dark:border-white/[0.08]">
              <dt className="font-medium">Standards</dt>
              <dd className="mt-1 text-neutral-600 dark:text-neutral-400">
                Exceedance is counted against India's NAAQS 2009 24-hour limits and the WHO 2021 24-hour guidelines.
              </dd>
            </div>
            <div data-reveal className="border-t border-neutral-200 pt-4 dark:border-white/[0.08]">
              <dt className="font-medium">Coverage</dt>
              <dd className="mt-1 text-neutral-600 dark:text-neutral-400">
                {overview.data
                  ? `${fmtPct(overview.data.counts.completeness_pct, 0)} of station-days carry at least one measurement. Gaps are shown as gaps; nothing is interpolated or filled.`
                  : 'Gaps are shown as gaps; nothing is interpolated or filled.'}
              </dd>
            </div>
          </dl>
        </div>
      </section>

      <Footer />
    </div>
  )
}

function describeCoverage(meta: Meta) {
  const bihar = meta.states.find((s) => s.name === 'Bihar')
  const districts = bihar?.districts.length ?? 0
  const hasMpcb = meta.states.some((s) => s.name !== 'Bihar')
  const firstYear = meta.years[0]
  const lastYear = meta.years[meta.years.length - 1]
  return {
    stations: fmtInt(meta.totals.stations),
    districts: `${districts} districts of Bihar${hasMpcb ? ' (and Aurangabad, Maharashtra)' : ''}`,
    years: firstYear === lastYear ? `${firstYear}` : `${firstYear}–${lastYear}`,
    hasMpcb,
  }
}

/** Hero card: the network's headline numbers from the live API, tilting in 3D */
function Snapshot({ overview, failed }: { overview?: Overview; failed: boolean }) {
  const aqi = overview?.metrics.aqi
  const category = categoryOf(aqi?.mean)
  const poor = overview?.categories.filter((c) => ['Poor', 'Very Poor', 'Severe'].includes(c.category)).reduce((sum, c) => sum + (c.share ?? 0), 0)
  const top = overview?.dominant_pollutants[0]

  return (
    <TiltCard
      max={6}
      lift={10}
      className="rounded-[26px] border border-white/[0.12] bg-[linear-gradient(160deg,rgb(255_255_255/0.12),rgb(255_255_255/0.04))] p-6 text-white shadow-[0_40px_80px_-30px_rgb(0_0_0/0.7),inset_0_1px_0_rgb(255_255_255/0.15)] backdrop-blur-md [--glare:rgb(190_255_222/0.16)]"
    >
      <div className="flex items-center justify-between gap-3">
        <p className="text-[11px] font-medium uppercase tracking-[0.16em] text-white/60">Network snapshot</p>
        <span className="rounded-full border border-white/10 bg-white/[0.06] px-2 py-0.5 text-[11px] text-white/70">All stations</span>
      </div>
      {failed ? (
        <p className="mt-6 text-sm text-white/70">Figures are unavailable right now.</p>
      ) : !overview ? (
        <div className="mt-6 space-y-3" aria-label="Loading">
          <div className="h-12 w-32 animate-pulse rounded-lg bg-white/10" />
          <div className="h-3 w-full animate-pulse rounded-full bg-white/10" />
          <div className="h-10 w-full animate-pulse rounded-lg bg-white/[0.06]" />
        </div>
      ) : (
        <>
          <div className="tilt-depth mt-5 flex items-end gap-3">
            <p className="text-[56px] font-semibold leading-none tracking-[-0.03em] tabular-nums">
              <CountUp text={fmt(aqi?.mean, 0)} duration={1.4} />
            </p>
            <div className="pb-1.5">
              <p className="text-xs text-white/60">Mean AQI</p>
              {category && (
                <span
                  className="mt-1 inline-block rounded-md px-1.5 py-0.5 text-[11px] font-semibold"
                  style={{ background: CATEGORY_COLOR[category], color: CATEGORY_INK[category] }}
                >
                  {category}
                </span>
              )}
            </div>
          </div>
          <CategoryStrip categories={overview.categories} className="mt-6" />
          <dl className="mt-5 grid grid-cols-2 gap-3">
            <div className="rounded-2xl border border-white/[0.08] bg-white/[0.04] px-3.5 py-3">
              <dt className="text-[11px] text-white/55">Poor or worse</dt>
              <dd className="mt-0.5 text-xl font-semibold tabular-nums">{poor === undefined ? '—' : <CountUp text={fmtPct(poor, 1)} />}</dd>
            </div>
            <div className="rounded-2xl border border-white/[0.08] bg-white/[0.04] px-3.5 py-3">
              <dt className="text-[11px] text-white/55">Sets the AQI most often</dt>
              <dd className="mt-0.5 text-xl font-semibold">{top ? pollutantName(top.pollutant) : '—'}</dd>
            </div>
          </dl>
          <p className="mt-4 text-[11px] leading-snug text-white/45">
            {fmtInt(aqi?.n)} station-days with an AQI · CPCB method · historical daily data
          </p>
        </>
      )}
    </TiltCard>
  )
}

/** Thin share-of-days strip in CPCB colours; segments grow in once on view */
function CategoryStrip({ categories, className }: { categories: Overview['categories']; className?: string }) {
  const ref = useRef<HTMLDivElement>(null)
  const byName = new Map(categories.map((c) => [c.category, c]))
  const rows = CATEGORY_ORDER.map((name) => ({ name, share: byName.get(name)?.share ?? 0, count: byName.get(name)?.count ?? 0 })).filter((r) => r.share > 0)

  useGSAP(
    () => {
      if (prefersReducedMotion() || !ref.current) return
      gsap.from(ref.current.children, {
        scaleX: 0,
        transformOrigin: 'left center',
        duration: 0.8,
        ease: EASE.out,
        stagger: 0.07,
        scrollTrigger: { trigger: ref.current, start: 'top 92%', once: true },
      })
    },
    { scope: ref }
  )

  return (
    <div
      ref={ref}
      className={cn('flex h-2.5 w-full gap-[3px] overflow-hidden rounded-full', className)}
      role="img"
      aria-label={rows.map((r) => `${r.name} ${fmtPct(r.share, 1)}`).join(', ')}
    >
      {rows.map((r) => (
        <div
          key={r.name}
          className="h-full first:rounded-l-full last:rounded-r-full"
          title={`${r.name} (${CATEGORY_RANGE[r.name]}): ${fmtPct(r.share, 1)}, ${fmtInt(r.count)} days`}
          style={{ width: `${r.share}%`, background: CATEGORY_COLOR[r.name] }}
        />
      ))}
    </div>
  )
}

function Glance({ overview, stations }: { overview?: Overview; stations?: Stations }) {
  const aqi = overview?.metrics.aqi
  const category = categoryOf(aqi?.mean)
  const ranked = (stations?.stations ?? []).filter((s) => s.ranked && s.mean !== null).sort((a, b) => (b.mean ?? 0) - (a.mean ?? 0))
  const highest = ranked[0]
  const lowest = ranked[ranked.length - 1]
  const poor = overview?.categories.filter((c) => ['Poor', 'Very Poor', 'Severe'].includes(c.category)).reduce((sum, c) => sum + (c.share ?? 0), 0)
  const topPollutant = overview?.dominant_pollutants[0]

  const tiles = [
    {
      label: 'Mean AQI',
      value: fmt(aqi?.mean, 0),
      count: true,
      note: category ? category : undefined,
      dot: category ? CATEGORY_COLOR[category] : undefined,
    },
    {
      label: 'Station-days Poor or worse',
      value: poor === undefined ? '—' : fmtPct(poor, 1),
      count: true,
      note: aqi ? `of ${fmtInt(aqi.n)} days with an AQI` : undefined,
    },
    {
      label: 'Highest mean AQI',
      value: highest ? highest.district : '—',
      note: highest ? `${highest.short_name} · ${fmt(highest.mean, 0)}` : undefined,
    },
    {
      label: 'Lowest mean AQI',
      value: lowest ? lowest.district : '—',
      note: lowest ? `${lowest.short_name} · ${fmt(lowest.mean, 0)}` : undefined,
    },
    {
      label: 'Most frequent dominant pollutant',
      value: topPollutant ? pollutantName(topPollutant.pollutant) : '—',
      note: topPollutant ? `${fmtPct(topPollutant.share, 0)} of AQI days` : undefined,
    },
  ]

  return (
    <div className="mt-8 space-y-10">
      <dl className="grid grid-cols-2 gap-x-6 gap-y-8 md:grid-cols-3 lg:grid-cols-5">
        {tiles.map((tile) => (
          <div key={tile.label} data-reveal className="relative pl-4">
            <span className="absolute inset-y-0 left-0 w-px bg-gradient-to-b from-forest-500/70 via-neutral-200 to-transparent dark:from-forest-400/60 dark:via-white/10" aria-hidden />
            {/* two label lines reserved so the figures line up across the row */}
            <dt className="min-h-[2.5em] text-[13px] font-medium leading-[1.25] text-neutral-500 dark:text-neutral-400">{tile.label}</dt>
            <dd className={cn('mt-1.5 truncate text-[28px] font-semibold leading-tight tracking-tight tabular-nums', !overview && 'animate-pulse text-neutral-300 dark:text-neutral-700')}>
              {overview ? tile.count && tile.value !== '—' ? <CountUp text={tile.value} /> : tile.value : '000'}
            </dd>
            {tile.note && (
              <dd className="mt-1 flex items-start gap-1.5 text-sm leading-snug text-neutral-600 dark:text-neutral-400">
                {tile.dot && <span className="mt-[5px] h-2.5 w-2.5 shrink-0 rounded-full" style={{ background: tile.dot }} aria-hidden />}
                {tile.note}
              </dd>
            )}
          </div>
        ))}
      </dl>

      {overview && <CategoryBar categories={overview.categories} />}
      {ranked.length > 0 && (
        <p className="text-xs text-neutral-500 dark:text-neutral-400">
          Station ranking uses stations with at least {stations?.min_days_for_ranking ?? 30} days of AQI. Stations measured mostly in one season can rank higher or lower than a full-year mean would.
        </p>
      )}
    </div>
  )
}

function CategoryBar({ categories }: { categories: Overview['categories'] }) {
  const byName = new Map(categories.map((c) => [c.category, c]))
  const rows = CATEGORY_ORDER.map((name) => ({ name, share: byName.get(name)?.share ?? 0, count: byName.get(name)?.count ?? 0 }))

  return (
    <figure data-reveal className="surface p-5">
      <figcaption className="mb-3 text-sm font-medium">Share of station-days by CPCB AQI category</figcaption>
      <CategoryStrip categories={categories} className="h-4 rounded-lg" />
      <ul className="mt-4 flex flex-wrap gap-x-5 gap-y-1.5 text-sm">
        {rows.map((r) => (
          <li key={r.name} className="flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-[3px]" style={{ background: CATEGORY_COLOR[r.name] }} aria-hidden />
            <span className="text-neutral-700 dark:text-neutral-300">{r.name}</span>
            <span className="tabular-nums text-neutral-500 dark:text-neutral-400">{fmtPct(r.share, 1)}</span>
          </li>
        ))}
      </ul>
    </figure>
  )
}
