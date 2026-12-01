import { instant } from "../common/validation.js";
import { BadRequestException } from "@nestjs/common";
export function parseBookingInterval(
  startsAt: string,
  endsAt: string,
  now: Date,
) {
  const offset = { test: (v: string) => instant.safeParse(v).success };
  const s = new Date(startsAt),
    e = new Date(endsAt);
  if (
    !offset.test(startsAt) ||
    !offset.test(endsAt) ||
    !Number.isFinite(+s) ||
    !Number.isFinite(+e) ||
    +e <= +s ||
    +s <= +now
  )
    throw new BadRequestException(
      "Invalid future booking interval with explicit timezone required",
    );
  return { startsAt: s, endsAt: e };
}
