import {
  Controller,
  Get,
  Post,
  Patch,
  Delete,
  Param,
  Query,
  Body,
  Req,
  UseGuards,
  BadRequestException,
} from "@nestjs/common";
import { z } from "zod";
import { PrismaService } from "../prisma/prisma.service.js";
import { JwtGuard } from "../auth/jwt.guard.js";
import { admin, type Request } from "../common/security.js";
import {
  parse,
  id,
  name,
  uuid,
  pageSchema,
  instant,
} from "../common/validation.js";
import { ResourcesService } from "./resources.service.js";
const fields = {
  name,
  capacity: z.number().int().min(1).max(1000).default(1),
  amenities: z.array(z.string().trim().min(1).max(100)).max(20).default([]),
};
@Controller("resources")
@UseGuards(JwtGuard)
export class ResourcesController {
  constructor(
    private db: PrismaService,
    private service: ResourcesService,
  ) {}
  @Get("availability") availability(@Query() query: Record<string, string>) {
    const q = parse(pageSchema, query);
    const startsAt = query.startsAt ?? new Date().toISOString(),
      endsAt = query.endsAt ?? new Date(Date.now() + 1).toISOString();
    const s = new Date(startsAt),
      e = new Date(endsAt);
    if (
      !instant.safeParse(startsAt).success ||
      !instant.safeParse(endsAt).success ||
      !Number.isFinite(+s) ||
      !Number.isFinite(+e) ||
      +e <= +s
    )
      throw new BadRequestException("Valid offset interval required");
    return this.service.list(q, s, e);
  }
  @Get() list(@Query() q: unknown) {
    return this.service.list(parse(pageSchema, q));
  }
  @Get(":id") get(@Param("id") key: string) {
    return this.db.resource.findUniqueOrThrow({
      where: { id: id(key) },
      include: { location: true },
    });
  }
  @Post() create(@Req() r: Request, @Body() b: unknown) {
    admin(r.user);
    return this.service.create(
      r.user.id,
      parse(
        z
          .object({
            ...fields,
            locationId: uuid,
            type: z.enum(["DESK", "MEETING_ROOM", "TRAINING_SEAT"]),
          })
          .strict(),
        b,
      ),
    );
  }
  @Patch(":id") update(
    @Req() r: Request,
    @Param("id") key: string,
    @Body() b: unknown,
  ) {
    admin(r.user);
    return this.service.update(
      r.user.id,
      id(key),
      parse(
        z
          .object({
            name: name.optional(),
            capacity: fields.capacity.optional(),
            amenities: fields.amenities.optional(),
            status: z.enum(["ACTIVE", "OUT_OF_SERVICE", "ARCHIVED"]).optional(),
          })
          .strict(),
        b,
      ),
    );
  }
  @Delete(":id") archive(@Req() r: Request, @Param("id") key: string) {
    admin(r.user);
    return this.service.update(r.user.id, id(key), { status: "ARCHIVED" });
  }
}
