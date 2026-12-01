import { APP_NAME, APP_TAGLINE, INITIAL_PILOT_AREA } from "@roadwatch/shared";
import { env } from "@/lib/env";

export default function HomePage() {
  return (
    <main className="mx-auto flex min-h-screen max-w-3xl flex-col justify-center px-6 py-16">
      <div className="rounded-xl border border-slate-200 bg-white p-8 shadow-sm">
        <span className="inline-block rounded-full bg-[#123D56]/10 px-3 py-1 text-xs font-semibold text-[#123D56]">
          RW-02 Foundation Ready
        </span>
        <h1 className="mt-4 text-3xl font-bold tracking-tight text-[#123D56]">
          {env.NEXT_PUBLIC_APP_NAME || APP_NAME}
        </h1>
        <p className="mt-2 text-base text-slate-600">{APP_TAGLINE}</p>
        <p className="mt-4 text-sm text-slate-500">
          Initial Pilot Scope:{" "}
          <span className="font-medium text-slate-700">{INITIAL_PILOT_AREA}</span>
        </p>
      </div>
    </main>
  );
}
