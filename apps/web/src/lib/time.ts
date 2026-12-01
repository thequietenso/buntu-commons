import { Temporal } from "@js-temporal/polyfill";
export function toBookingInstant(value: string, timezone: string): string {
  return Temporal.PlainDateTime.from(value)
    .toZonedDateTime(timezone, { disambiguation: "reject" })
    .toInstant()
    .toString();
}
export function localInput(ms: number, timezone: string) {
  return Temporal.Instant.fromEpochMilliseconds(ms)
    .toZonedDateTimeISO(timezone)
    .toPlainDateTime()
    .toString()
    .slice(0, 16);
}
export function formatTime(iso: string, timezone = "Africa/Nairobi") {
  return (
    new Intl.DateTimeFormat("en", {
      timeZone: timezone,
      dateStyle: "medium",
      timeStyle: "short",
    }).format(new Date(iso)) +
    " (" +
    timezone +
    ")"
  );
}
