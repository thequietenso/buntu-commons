import { BadRequestException } from "@nestjs/common";
import { z } from "zod";
export function parse<T>(schema: z.ZodType<T>, value: unknown): T {
  const r = schema.safeParse(value);
  if (!r.success)
    throw new BadRequestException(
      r.error.issues.map((i) => i.path.join(".") + ": " + i.message).join("; "),
    );
  return r.data;
}
export const uuid = z.string().uuid();
export const name = z.string().trim().min(1).max(120);
export const pageSchema = z.object({
  search: z.string().trim().max(120).optional(),
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(100).default(30),
  locationId: uuid.optional(),
  type: z.enum(["DESK", "MEETING_ROOM", "TRAINING_SEAT"]).optional(),
  amenity: z.string().max(100).optional(),
});
export function id(value: string) {
  return parse(uuid, value);
}

export const instant = z.iso.datetime({ offset: true });
