import { PackageX, Thermometer, WifiOff, type LucideIcon } from "lucide-react";
import { getAlertFamily } from "../logic/alerts";
import type { AlertFamily, AlertType } from "../types";

const ALERT_FAMILY_ICONS: Record<AlertFamily, LucideIcon> = {
  temperature: Thermometer,
  inventory: PackageX,
  connectivity: WifiOff,
};

export function getAlertIcon(type: AlertType): LucideIcon {
  return ALERT_FAMILY_ICONS[getAlertFamily(type)];
}
