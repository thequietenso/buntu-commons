import {
  Controller,
  Get,
  Post,
  Patch,
  Delete,
  Param,
  Body,
  Req,
  UseGuards,
} from "@nestjs/common";
import { z } from "zod";
import { PrismaService } from "../prisma/prisma.service.js";
import { JwtGuard } from "../auth/jwt.guard.js";
import { admin, type Request } from "../common/security.js";
import { parse, id, name } from "../common/validation.js";
import { appendResourceEvent, audit } from "../events/event-factory.js";
const timezone = z
  .string()
  .max(100)
  .refine((v) => {
    try {
      new Intl.DateTimeFormat("en", { timeZone: v });
      return true;
    } catch {
      return false;
    }
  }, "IANA timezone required");
@Controller("locations")
@UseGuards(JwtGuard)
export class LocationsController {
  constructor(private db: PrismaService) {}
  @Get() list() {
    return this.db.location.findMany({ orderBy: { name: "asc" }, take: 100 });
  }
  @Get(":id") get(@Param("id") key: string) {
    return this.db.location.findUniqueOrThrow({ where: { id: id(key) } });
  }
  @Post() create(@Req() r: Request, @Body() b: unknown) {
    admin(r.user);
    return this.db.location.create({
      data: parse(z.object({ name, timezone }).strict(), b),
    });
  }
  @Patch(":id") async update(
    @Req() r: Request,
    @Param("id") key: string,
    @Body() b: unknown,
  ) {
    admin(r.user);
    const data = parse(
      z
        .object({
          name: name.optional(),
          timezone: timezone.optional(),
          active: z.boolean().optional(),
        })
        .strict(),
      b,
    );
    id(key);
    return this.db.$transaction(async (tx) => {
      await tx.$queryRaw`SELECT id FROM "Location" WHERE id=${key}::uuid FOR UPDATE`;
      const l = await tx.location.update({ where: { id: key }, data });
      for (const res of await tx.resource.findMany({
        where: { locationId: key },
        orderBy: { id: "asc" },
      })) {
        await tx.$queryRaw`SELECT id FROM "Resource" WHERE id=${res.id}::uuid FOR UPDATE`;
        await appendResourceEvent(tx, res.id);
      }
      await audit(tx, r.user.id, "location.updated", key);
      return l;
    });
  }
  @Delete(":id") archive(@Req() r: Request, @Param("id") key: string) {
    return this.update(r, key, { active: false });
  }
}
