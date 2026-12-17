import { AlertTriangle, CheckCircle2, CircleAlert, Info, WifiOff } from "lucide-react";
import type { ReactNode } from "react";
import type { BadgeTone } from "../types";

const BADGE_ICONS = {
  success: CheckCircle2,
  warning: AlertTriangle,
  critical: CircleAlert,
  info: Info,
  offline: WifiOff,
} satisfies Record<BadgeTone, typeof CircleAlert>;

export function StatusBadge({ tone, children }: { tone: BadgeTone; children: ReactNode }) {
  const Icon = BADGE_ICONS[tone];
  return (
    <span className={`status-badge status-badge--${tone}`}>
      <Icon aria-hidden="true" />
      {children}
    </span>
  );
}
