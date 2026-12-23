import { Link } from 'react-router-dom'
import {
  Activity,
  AlertTriangle,
  ArrowRight,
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

  const failed = meta.error || overview.error || stations.error
  const retryAll = () => {
    meta.retry()
    overview.retry()
    stations.retry()
    insights.retry()
  }

  const coverage = meta.data ? describeCoverage(meta.data) : null

  return (
    <div className="min-h-screen bg-white text-neutral-900 dark:bg-neutral-950 dark:text-neutral-100">
      {/* Hero */}
      <section className="relative isolate overflow-hidden bg-neutral-950 text-white">
        <video
          autoPlay
          loop
          muted
          playsInline
          aria-hidden
          className="absolute inset-0 -z-20 h-full w-full object-cover opacity-60 motion-reduce:hidden"
        >
          <source src="/videos/hero-video.mp4" type="video/mp4" />
        </video>
        <div className="absolute inset-0 -z-10 bg-gradient-to-b from-neutral-950/70 via-neutral-950/60 to-neutral-950" aria-hidden />

        <header className="mx-auto flex max-w-6xl items-center justify-between px-4 py-5 sm:px-6">
          <Link to="/" className="flex items-center gap-2.5">
            <BrandMark className="h-8 w-8" />
            <span className="text-sm font-semibold tracking-tight">Bihar Air Quality</span>
          </Link>
          <nav className="flex items-center gap-2">
            {signedIn ? (
              <Button asChild size="sm" className="bg-white text-neutral-900 hover:bg-neutral-200">
                <Link to="/dashboard">Open dashboard</Link>
              </Button>
            ) : (
              <>
                <Button asChild size="sm" variant="ghost" className="text-white hover:bg-white/10 hover:text-white">
                  <Link to="/login">Sign in</Link>
                </Button>
                <Button asChild size="sm" className="bg-white text-neutral-900 hover:bg-neutral-200">
                  <Link to="/register">Create account</Link>
                </Button>
              </>
            )}
          </nav>
        </header>

        <div className="mx-auto max-w-6xl px-4 pb-20 pt-16 sm:px-6 sm:pb-28 sm:pt-24">
          <p className="text-sm font-medium uppercase tracking-wider text-emerald-300">Air quality research &amp; analytics</p>
          <h1 className="mt-4 max-w-3xl text-4xl font-semibold leading-tight tracking-tight sm:text-5xl">
            Measured air quality across Bihar{coverage ? `, ${coverage.years}` : ''}, in one place
          </h1>
          <p className="mt-5 max-w-2xl text-lg leading-relaxed text-neutral-300">
            {coverage ? (
              <>
                Daily averages from {coverage.stations} continuous monitoring stations in {coverage.districts}, {coverage.years}.
                Explore AQI and pollutant trends, seasonal patterns, health-category exposure and district comparisons.
              </>
            ) : (
              <>Daily averages from continuous ambient air quality monitoring stations. Explore AQI and pollutant trends, seasonal patterns, health-category exposure and district comparisons.</>
            )}
          </p>
          <div className="mt-8 flex flex-wrap gap-3">
            <Button asChild size="lg" className="bg-emerald-600 text-white hover:bg-emerald-500">
              <Link to="/dashboard">
                Explore the dashboard
                <ArrowRight className="ml-2 h-4 w-4" aria-hidden />
              </Link>
            </Button>
            <Button asChild size="lg" variant="outline" className="border-white/30 bg-transparent text-white hover:bg-white/10 hover:text-white">
              <a href="#findings">See what the data shows</a>
            </Button>
          </div>
          {!signedIn && <p className="mt-3 text-sm text-neutral-400">The dashboard needs a free account.</p>}
        </div>
      </section>

      {/* At a glance */}
      <section className="border-b border-neutral-200 dark:border-neutral-800" aria-labelledby="glance-title">
        <div className="mx-auto max-w-6xl px-4 py-14 sm:px-6">
          <div className="flex flex-wrap items-end justify-between gap-2">
            <div>
              <h2 id="glance-title" className="text-2xl font-semibold tracking-tight">At a glance</h2>
              <p className="mt-1 text-sm text-neutral-500 dark:text-neutral-400">
                {overview.data?.counts.first_date
                  ? `All stations, ${fmtDate(overview.data.counts.first_date)} – ${fmtDate(overview.data.counts.last_date)}. Historical daily data, not a live feed.`
                  : 'All stations, full record. Historical daily data, not a live feed.'}
              </p>
            </div>
          </div>

          {failed ? (
            <div className="mt-6 flex flex-wrap items-center gap-3 rounded-lg border border-red-200 bg-red-50 p-4 text-sm text-red-800 dark:border-red-900/60 dark:bg-red-950/40 dark:text-red-200">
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
      <section id="findings" className="scroll-mt-4 border-b border-neutral-200 bg-neutral-50 dark:border-neutral-800 dark:bg-neutral-900/40" aria-labelledby="findings-title">
        <div className="mx-auto max-w-6xl px-4 py-14 sm:px-6">
          <h2 id="findings-title" className="text-2xl font-semibold tracking-tight">What the data shows</h2>
          <p className="mt-1 text-sm text-neutral-500 dark:text-neutral-400">Computed from the full record each time the data is updated; the method behind each finding is shown in the dashboard.</p>
          {insights.error ? (
            <p className="mt-6 text-sm text-red-700 dark:text-red-300">{insights.error}</p>
          ) : (
            <ul className="mt-6 grid gap-4 md:grid-cols-2">
              {insights.data
                ? insights.data.insights.slice(0, 6).map((insight) => (
                    <li key={insight.id} className="rounded-lg border border-neutral-200 bg-white p-5 dark:border-neutral-800 dark:bg-neutral-900">
                      <p className="font-medium">{insight.title}</p>
                      <p className="mt-1.5 text-sm leading-relaxed text-neutral-600 dark:text-neutral-400">{insight.detail}</p>
                    </li>
                  ))
                : Array.from({ length: 4 }, (_, i) => (
                    <li key={i} className="h-24 animate-pulse rounded-lg border border-neutral-200 bg-white dark:border-neutral-800 dark:bg-neutral-900" />
                  ))}
            </ul>
          )}
        </div>
      </section>

      {/* Features */}
      <section className="border-b border-neutral-200 dark:border-neutral-800" aria-labelledby="features-title">
        <div className="mx-auto max-w-6xl px-4 py-14 sm:px-6">
          <h2 id="features-title" className="text-2xl font-semibold tracking-tight">Inside the platform</h2>
          <p className="mt-1 text-sm text-neutral-500 dark:text-neutral-400">
            Every view shares one set of filters: date range, location, season and AQI category.
          </p>
          <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {FEATURES.map(({ to, icon: Icon, title, text }) => (
              <Link
                key={to}
                to={to}
                className="group rounded-lg border border-neutral-200 p-5 transition-colors hover:border-emerald-600/50 hover:bg-emerald-50/40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500 dark:border-neutral-800 dark:hover:border-emerald-500/40 dark:hover:bg-emerald-950/20"
              >
                <Icon className="h-5 w-5 text-emerald-700 dark:text-emerald-400" aria-hidden />
                <p className="mt-3 flex items-center gap-1 font-medium">
                  {title}
                  <ArrowRight className="h-3.5 w-3.5 opacity-0 transition-opacity group-hover:opacity-100" aria-hidden />
                </p>
                <p className="mt-1 text-sm leading-relaxed text-neutral-600 dark:text-neutral-400">{text}</p>
              </Link>
            ))}
          </div>
        </div>
      </section>

      {/* Data & method */}
      <section id="methodology" className="scroll-mt-4" aria-labelledby="method-title">
        <div className="mx-auto grid max-w-6xl gap-8 px-4 py-14 sm:px-6 lg:grid-cols-[1fr_2fr]">
          <div>
            <Database className="h-5 w-5 text-emerald-700 dark:text-emerald-400" aria-hidden />
            <h2 id="method-title" className="mt-3 text-2xl font-semibold tracking-tight">Data &amp; method</h2>
          </div>
          <dl className="grid gap-5 text-sm leading-relaxed sm:grid-cols-2">
            <div>
              <dt className="font-medium">Source</dt>
              <dd className="mt-1 text-neutral-600 dark:text-neutral-400">
                Daily averages from continuous ambient air quality monitoring stations operated by the Bihar State Pollution Control Board
                {coverage?.hasMpcb ? ', plus Maharashtra Pollution Control Board stations in Aurangabad (MH) that are in the same dataset' : ''}.
              </dd>
            </div>
            <div>
              <dt className="font-medium">AQI</dt>
              <dd className="mt-1 text-neutral-600 dark:text-neutral-400">
                CPCB National AQI sub-indices from 24-hour PM2.5, PM10, NO₂, SO₂ and NH₃; reported only when at least three pollutants, including PM2.5 or PM10, were measured. CO and O₃ need 8-hour maxima the daily data does not hold.
              </dd>
            </div>
            <div>
              <dt className="font-medium">Standards</dt>
              <dd className="mt-1 text-neutral-600 dark:text-neutral-400">
                Exceedance is counted against India's NAAQS 2009 24-hour limits and the WHO 2021 24-hour guidelines.
              </dd>
            </div>
            <div>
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
      note: category ? category : undefined,
      dot: category ? CATEGORY_COLOR[category] : undefined,
    },
    {
      label: 'Station-days Poor or worse',
      value: poor === undefined ? '—' : fmtPct(poor, 1),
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
    <div className="mt-6 space-y-8">
      <dl className="grid grid-cols-2 gap-x-6 gap-y-6 md:grid-cols-3 lg:grid-cols-5">
        {tiles.map((tile) => (
          <div key={tile.label} className="border-l-2 border-neutral-200 pl-4 dark:border-neutral-800">
            <dt className="text-xs font-medium uppercase tracking-wide text-neutral-500 dark:text-neutral-400">{tile.label}</dt>
            <dd className={cn('mt-1.5 truncate text-2xl font-semibold tabular-nums', !overview && 'animate-pulse text-neutral-300 dark:text-neutral-700')}>
              {overview ? tile.value : '000'}
            </dd>
            {tile.note && (
              <dd className="mt-0.5 flex items-center gap-1.5 truncate text-sm text-neutral-600 dark:text-neutral-400">
                {tile.dot && <span className="h-2.5 w-2.5 shrink-0 rounded-full" style={{ background: tile.dot }} aria-hidden />}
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
    <figure>
      <figcaption className="mb-2 text-sm font-medium">Share of station-days by CPCB AQI category</figcaption>
      <div className="flex h-4 w-full gap-[2px] overflow-hidden rounded" role="img" aria-label={rows.map((r) => `${r.name} ${fmtPct(r.share, 1)}`).join(', ')}>
        {rows
          .filter((r) => r.share > 0)
          .map((r) => (
            <div
              key={r.name}
              title={`${r.name} (${CATEGORY_RANGE[r.name]}): ${fmtPct(r.share, 1)}, ${fmtInt(r.count)} days`}
              style={{ width: `${r.share}%`, background: CATEGORY_COLOR[r.name] }}
            />
          ))}
      </div>
      <ul className="mt-3 flex flex-wrap gap-x-5 gap-y-1.5 text-sm">
        {rows.map((r) => (
          <li key={r.name} className="flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-sm" style={{ background: CATEGORY_COLOR[r.name] }} aria-hidden />
            <span className="text-neutral-700 dark:text-neutral-300">{r.name}</span>
            <span className="tabular-nums text-neutral-500 dark:text-neutral-400">{fmtPct(r.share, 1)}</span>
          </li>
        ))}
      </ul>
    </figure>
  )
}
