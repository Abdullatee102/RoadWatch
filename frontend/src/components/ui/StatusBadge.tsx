import {
  AlertTriangle,
  CheckCircle2,
  Clock,
  HelpCircle,
  ShieldAlert,
  ShieldCheck,
  XCircle,
} from "lucide-react";
import type {
  HazardLifecycleStatus,
  HazardSeverity,
  ReportModerationStatus,
} from "@roadwatch/shared";

const HAZARD_STATUS_STYLES: Record<
  HazardLifecycleStatus,
  { label: string; classes: string; Icon: typeof CheckCircle2 }
> = {
  unconfirmed: {
    label: "Unconfirmed",
    classes:
      "bg-amber-50 text-amber-800 border-amber-200 dark:bg-amber-950/60 dark:text-amber-300 dark:border-amber-800",
    Icon: HelpCircle,
  },
  corroborated: {
    label: "Corroborated",
    classes:
      "bg-teal-50 text-teal-800 border-teal-200 dark:bg-teal-950/60 dark:text-teal-300 dark:border-teal-800",
    Icon: CheckCircle2,
  },
  verified: {
    label: "Verified",
    classes:
      "bg-emerald-50 text-emerald-800 border-emerald-200 dark:bg-emerald-950/60 dark:text-emerald-300 dark:border-emerald-800",
    Icon: ShieldCheck,
  },
  disputed: {
    label: "Disputed",
    classes:
      "bg-red-50 text-red-800 border-red-200 dark:bg-red-950/60 dark:text-red-300 dark:border-red-800",
    Icon: ShieldAlert,
  },
  resolved: {
    label: "Resolved",
    classes:
      "bg-emerald-50 text-emerald-800 border-emerald-200 dark:bg-emerald-950/60 dark:text-emerald-300 dark:border-emerald-800",
    Icon: CheckCircle2,
  },
  expired: {
    label: "Expired",
    classes:
      "bg-slate-100 text-slate-700 border-slate-300 dark:bg-slate-800 dark:text-slate-300 dark:border-slate-700",
    Icon: Clock,
  },
};

const REPORT_STATUS_STYLES: Record<
  ReportModerationStatus,
  { label: string; classes: string; Icon: typeof Clock }
> = {
  pending_review: {
    label: "Pending review",
    classes:
      "bg-amber-50 text-amber-800 border-amber-200 dark:bg-amber-950/60 dark:text-amber-300 dark:border-amber-800",
    Icon: Clock,
  },
  approved: {
    label: "Approved",
    classes:
      "bg-emerald-50 text-emerald-800 border-emerald-200 dark:bg-emerald-950/60 dark:text-emerald-300 dark:border-emerald-800",
    Icon: CheckCircle2,
  },
  rejected: {
    label: "Rejected",
    classes:
      "bg-slate-100 text-slate-700 border-slate-300 dark:bg-slate-800 dark:text-slate-300 dark:border-slate-700",
    Icon: XCircle,
  },
  disputed: {
    label: "Disputed",
    classes:
      "bg-red-50 text-red-800 border-red-200 dark:bg-red-950/60 dark:text-red-300 dark:border-red-800",
    Icon: ShieldAlert,
  },
};

const SEVERITY_STYLES: Record<HazardSeverity, { label: string; classes: string }> = {
  low: {
    label: "Low severity",
    classes:
      "bg-slate-100 text-slate-800 border-slate-300 dark:bg-slate-800 dark:text-slate-200 dark:border-slate-700",
  },
  moderate: {
    label: "Moderate severity",
    classes:
      "bg-amber-50 text-amber-800 border-amber-200 dark:bg-amber-950/60 dark:text-amber-300 dark:border-amber-800",
  },
  high: {
    label: "High severity",
    classes:
      "bg-red-50 text-red-800 border-red-200 dark:bg-red-950/60 dark:text-red-300 dark:border-red-800",
  },
};

export function HazardStatusBadge({ status }: { status: HazardLifecycleStatus }) {
  const cfg = HAZARD_STATUS_STYLES[status];
  const Icon = cfg.Icon;
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-xs font-semibold ${cfg.classes}`}
    >
      <Icon className="h-3.5 w-3.5" strokeWidth={2} aria-hidden="true" />
      <span>{cfg.label}</span>
    </span>
  );
}

export function ReportStatusBadge({ status }: { status: ReportModerationStatus }) {
  const cfg = REPORT_STATUS_STYLES[status];
  const Icon = cfg.Icon;
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-xs font-semibold ${cfg.classes}`}
    >
      <Icon className="h-3.5 w-3.5" strokeWidth={2} aria-hidden="true" />
      <span>{cfg.label}</span>
    </span>
  );
}

export function SeverityBadge({ severity }: { severity: HazardSeverity }) {
  const cfg = SEVERITY_STYLES[severity];
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-xs font-semibold ${cfg.classes}`}
    >
      <AlertTriangle className="h-3.5 w-3.5" strokeWidth={2} aria-hidden="true" />
      <span>{cfg.label}</span>
    </span>
  );
}
