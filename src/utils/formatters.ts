const PH_TIMEZONE = "Asia/Manila";
const PH_OFFSET_MS = 8 * 60 * 60_000;

const timeFormat = new Intl.DateTimeFormat("en-PH", {
  timeZone: PH_TIMEZONE,
  hour: "numeric",
  minute: "2-digit",
});

const dateTimeOptions = {
  timeZone: PH_TIMEZONE,
  month: "short",
  day: "numeric",
  year: "numeric",
  hour: "numeric",
  minute: "2-digit",
} as const;
const dateTimeFormat = new Intl.DateTimeFormat("en-PH", dateTimeOptions);

const preciseTimeFormat = new Intl.DateTimeFormat("en-PH", {
  timeZone: PH_TIMEZONE,
  hour: "numeric",
  minute: "2-digit",
  second: "2-digit",
});

const readingDateTimeFormat = new Intl.DateTimeFormat("en-PH", {
  ...dateTimeOptions,
  second: "2-digit",
});

const shortDateTimeFormat = new Intl.DateTimeFormat("en-PH", {
  timeZone: PH_TIMEZONE,
  month: "short",
  day: "numeric",
  hour: "numeric",
  minute: "2-digit",
});

const shortDateFormat = new Intl.DateTimeFormat("en-PH", {
  timeZone: PH_TIMEZONE,
  month: "short",
  day: "numeric",
});

export function formatTime(iso: string, showSeconds = false): string {
  return (showSeconds ? preciseTimeFormat : timeFormat).format(new Date(iso));
}

export function formatDateTime(iso: string): string {
  return dateTimeFormat.format(new Date(iso));
}

export function formatReadingDateTime(iso: string): string {
  return readingDateTimeFormat.format(new Date(iso));
}

export function formatShortDateTime(iso: string): string {
  return shortDateTimeFormat.format(new Date(iso));
}

export function formatShortDate(iso: string): string {
  return shortDateFormat.format(new Date(iso));
}

export function toPhIso(epochMs: number): string {
  const shifted = new Date(epochMs + PH_OFFSET_MS);
  const year = shifted.getUTCFullYear();
  const month = String(shifted.getUTCMonth() + 1).padStart(2, "0");
  const day = String(shifted.getUTCDate()).padStart(2, "0");
  const hour = String(shifted.getUTCHours()).padStart(2, "0");
  const minute = String(shifted.getUTCMinutes()).padStart(2, "0");
  const second = String(shifted.getUTCSeconds()).padStart(2, "0");

  return `${year}-${month}-${day}T${hour}:${minute}:${second}+08:00`;
}

export function addSecondsPh(iso: string, seconds: number): string {
  return toPhIso(Date.parse(iso) + seconds * 1000);
}

export function formatElapsed(seconds: number): string {
  return `${formatDuration(seconds)} ago`;
}

export function formatDuration(seconds: number): string {
  if (seconds < 60) return `${seconds}s`;

  const minutes = Math.floor(seconds / 60);
  const remainingSeconds = seconds % 60;
  if (minutes < 60) {
    return remainingSeconds > 0 ? `${minutes} min ${remainingSeconds}s` : `${minutes} min`;
  }

  const hours = Math.floor(minutes / 60);
  const remainingMinutes = minutes % 60;
  return remainingMinutes > 0 ? `${hours} hr ${remainingMinutes} min` : `${hours} hr`;
}

export function formatReadingInterval(seconds: number): string {
  const wholeMinutes = seconds % 60 === 0;
  const amount = wholeMinutes ? seconds / 60 : seconds;
  const unit = wholeMinutes ? "minute" : "second";
  return `${amount} ${unit}${amount === 1 ? "" : "s"}`;
}

// Only correct for timestamps already written in +08:00 form (see toPhIso).
export function getPhDateKey(iso: string): string {
  return iso.slice(0, 10);
}
