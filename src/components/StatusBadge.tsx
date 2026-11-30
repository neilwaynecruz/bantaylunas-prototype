import { AlertTriangle, CheckCircle2, CircleMinus, Info, WifiOff } from "lucide-react";
import type { ReactNode } from "react";
import type { BadgeTone } from "../types";

const BADGE_ICONS: Record<BadgeTone, ReactNode> = {
  success: <CheckCircle2 />,
  warning: <AlertTriangle />,
  critical: <CircleMinus />,
  info: <Info />,
  offline: <WifiOff />,
};

export function StatusBadge({ tone, children }: { tone: BadgeTone; children: ReactNode }) {
  return (
    <span className={`status-badge status-badge--${tone}`}>
      {BADGE_ICONS[tone]}
      {children}
    </span>
  );
}
