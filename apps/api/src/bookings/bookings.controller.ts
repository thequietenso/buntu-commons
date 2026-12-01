import {
  Controller,
  Get,
  Post,
  Param,
  Query,
  Body,
  Req,
  UseGuards,
} from "@nestjs/common";
import { z } from "zod";
import { JwtGuard } from "../auth/jwt.guard.js";
import type { Request } from "../common/security.js";
import { parse, id, uuid, pageSchema } from "../common/validation.js";
import { BookingsService } from "./bookings.service.js";
@Controller("bookings")
@UseGuards(JwtGuard)
export class BookingsController {
  constructor(private service: BookingsService) {}
  @Get() list(@Req() r: Request, @Query() q: unknown) {
    return this.service.list(r.user, parse(pageSchema, q));
  }
  @Get(":id") get(@Req() r: Request, @Param("id") key: string) {
    return this.service.get(r.user, id(key));
  }
  @Post() create(@Req() r: Request, @Body() b: unknown) {
    return this.service.create(
      r.user,
      parse(
        z
          .object({
            resourceId: uuid,
            startsAt: z.string().max(50),
            endsAt: z.string().max(50),
          })
          .strict(),
        b,
      ),
    );
  }
  @Post(":id/cancel") cancel(@Req() r: Request, @Param("id") key: string) {
    return this.service.transition(r.user, id(key), "cancel");
  }
  @Post(":id/check-out") checkout(@Req() r: Request, @Param("id") key: string) {
    return this.service.transition(r.user, id(key), "checkout");
  }
}
