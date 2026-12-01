import Link from "next/link";
import { ArrowRight, Camera, CheckCircle2, MapPin, ShieldCheck, Users } from "lucide-react";
import { APP_TAGLINE, INITIAL_PILOT_AREA } from "@roadwatch/shared";
import { CATEGORY_VISUALS } from "@/lib/categoryAssets";

const MVP_CATEGORIES = [
  {
    slug: "potholes",
    name: "Potholes",
    description: "Surface cavities, broken asphalt, or deep road depressions.",
  },
  {
    slug: "flooding-waterlogging",
    name: "Flooding and waterlogging",
    description: "Standing water, blocked drainage overflow, or submerged road sections.",
  },
  {
    slug: "road-erosion-surface-damage",
    name: "Road erosion and surface damage",
    description: "Washed-out shoulders, gullies, crumbling edges, or severe surface wear.",
  },
  {
    slug: "bridge-structural-damage",
    name: "Bridge and structural damage",
    description: "Damaged culverts, bridge decking, guardrails, or structural collapse.",
  },
  {
    slug: "road-obstructions",
    name: "Road obstructions",
    description: "Fallen trees, abandoned vehicles, debris, or unannounced blockages.",
  },
];

const WORKFLOW_STEPS = [
  {
    title: "1. Capture evidence",
    description:
      "Registered road users submit GPS or map-pinned observations with supporting photographs.",
    Icon: Camera,
  },
  {
    title: "2. Moderator review",
    description:
      "Submissions stay private until moderators inspect evidence and check for duplicates.",
    Icon: ShieldCheck,
  },
  {
    title: "3. Public hazard map",
    description:
      "Approved hazards appear on the Ogbomoso map with privacy-safe approximate coordinates.",
    Icon: MapPin,
  },
  {
    title: "4. Community confirmations",
    description:
      "Drivers and residents confirm active hazards or flag repairs for moderator verification.",
    Icon: Users,
  },
];

export default function LandingPage() {
  return (
    <div className="space-y-16 pb-16">
      {/* Hero Section */}
      <section className="border-b border-[var(--border-default)] bg-gradient-to-b from-[#123D56] to-[#0D2E42] text-white">
        <div className="mx-auto max-w-7xl px-4 py-14 sm:px-6 lg:py-20">
          <div className="max-w-3xl">
            <span className="inline-flex items-center gap-2 rounded-full border border-[#24B6A5]/40 bg-[#24B6A5]/15 px-3 py-1 text-xs font-semibold text-[#6EE7B7]">
              Active Pilot: {INITIAL_PILOT_AREA}
            </span>
            <h1 className="mt-4 text-3xl font-bold tracking-tight sm:text-5xl">{APP_TAGLINE}</h1>
            <p className="mt-4 text-base leading-relaxed text-slate-200 sm:text-lg">
              RoadWatch is a community-powered road-condition intelligence platform helping drivers,
              commuters, and residents in Ogbomoso discover verified road hazards before and during
              their journeys.
            </p>
            <div className="mt-8 flex flex-col gap-3 sm:flex-row">
              <Link
                href="/map"
                className="inline-flex min-h-[48px] items-center justify-center gap-2 rounded-lg bg-[#24B6A5] px-6 py-3 text-sm font-semibold text-[#06201D] hover:bg-[#1fa394]"
              >
                Explore Ogbomoso map
                <ArrowRight className="h-4 w-4" strokeWidth={2} />
              </Link>
              <Link
                href="/report"
                className="inline-flex min-h-[48px] items-center justify-center rounded-lg border border-white/30 bg-white/10 px-6 py-3 text-sm font-semibold text-white hover:bg-white/20"
              >
                Report a road hazard
              </Link>
            </div>
          </div>
        </div>
      </section>

      {/* How RoadWatch Works */}
      <section className="mx-auto max-w-7xl px-4 sm:px-6">
        <div className="max-w-2xl">
          <h2 className="text-2xl font-bold text-[var(--text-primary)] sm:text-3xl">
            How two-stage verification works
          </h2>
          <p className="mt-2 text-sm text-[var(--text-secondary)] sm:text-base">
            Every submission passes through evidence checks and human moderation before appearing on
            the public Ogbomoso map.
          </p>
        </div>

        <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {WORKFLOW_STEPS.map(({ title, description, Icon }) => (
            <div
              key={title}
              className="rounded-xl border border-[var(--border-default)] bg-[var(--bg-card)] p-5"
            >
              <div className="inline-flex h-10 w-10 items-center justify-center rounded-lg bg-[#123D56]/10 text-[#123D56] dark:bg-[#24B6A5]/15 dark:text-[#24B6A5]">
                <Icon className="h-5 w-5" strokeWidth={2} />
              </div>
              <h3 className="mt-4 text-base font-semibold text-[var(--text-primary)]">{title}</h3>
              <p className="mt-1.5 text-sm leading-relaxed text-[var(--text-secondary)]">
                {description}
              </p>
            </div>
          ))}
        </div>
      </section>

      {/* Five Approved Hazard Categories */}
      <section className="mx-auto max-w-7xl px-4 sm:px-6">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <h2 className="text-2xl font-bold text-[var(--text-primary)] sm:text-3xl">
              Five tracked hazard categories
            </h2>
            <p className="mt-2 text-sm text-[var(--text-secondary)] sm:text-base">
              Illustrative categories monitored across Ogbomoso corridors such as Under-G Road,
              LAUTECH Gate, Takie Square, Sabo, and Oja Igbo.
            </p>
          </div>
          <Link
            href="/map"
            className="inline-flex min-h-[44px] items-center gap-1.5 text-sm font-semibold text-[#198E80] hover:underline dark:text-[#24B6A5]"
          >
            Filter on live map
            <ArrowRight className="h-4 w-4" />
          </Link>
        </div>

        <div className="mt-8 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {MVP_CATEGORIES.map((cat) => {
            const visual = CATEGORY_VISUALS[cat.slug];
            return (
              <article
                key={cat.slug}
                className="overflow-hidden rounded-xl border border-[var(--border-default)] bg-[var(--bg-card)]"
              >
                <div className="aspect-[16/10] w-full overflow-hidden bg-[var(--bg-subtle)]">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={visual.imagePath}
                    alt={visual.alt}
                    className="h-full w-full object-cover"
                    loading="lazy"
                  />
                </div>
                <div className="p-5">
                  <h3 className="text-base font-semibold text-[var(--text-primary)]">{cat.name}</h3>
                  <p className="mt-1.5 text-sm text-[var(--text-secondary)]">{cat.description}</p>
                </div>
              </article>
            );
          })}
        </div>
      </section>

      {/* CTA Banner */}
      <section className="mx-auto max-w-7xl px-4 sm:px-6">
        <div className="flex flex-col items-start justify-between gap-6 rounded-2xl border border-[var(--border-default)] bg-[var(--bg-card)] p-8 sm:flex-row sm:items-center">
          <div>
            <div className="flex items-center gap-2 text-sm font-semibold text-[#198E80] dark:text-[#24B6A5]">
              <CheckCircle2 className="h-4 w-4" />
              <span>Free public safety access</span>
            </div>
            <h2 className="mt-2 text-xl font-bold text-[var(--text-primary)] sm:text-2xl">
              Help keep Ogbomoso road users informed
            </h2>
            <p className="mt-1 text-sm text-[var(--text-secondary)]">
              Create an account to submit hazard reports, upload photo evidence, and confirm active
              conditions.
            </p>
          </div>
          <div className="flex flex-wrap gap-3">
            <Link
              href="/auth/register"
              className="inline-flex min-h-[44px] items-center justify-center rounded-lg bg-[#123D56] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[#0D2E42] dark:bg-[#24B6A5] dark:text-[#06201D]"
            >
              Create an account
            </Link>
            <Link
              href="/auth/login"
              className="inline-flex min-h-[44px] items-center justify-center rounded-lg border border-[var(--border-strong)] px-5 py-2.5 text-sm font-semibold text-[var(--text-primary)] hover:bg-[var(--bg-subtle)]"
            >
              Sign in
            </Link>
          </div>
        </div>
      </section>
    </div>
  );
}
