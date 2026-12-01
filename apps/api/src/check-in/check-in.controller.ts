import { Controller, Post, Param, Req, Body, UseGuards } from "@nestjs/common";
import { z } from "zod";
import { JwtGuard } from "../auth/jwt.guard.js";
import type { Request } from "../common/security.js";
import { parse, id } from "../common/validation.js";
import { CheckInService } from "./check-in.service.js";
@Controller()
@UseGuards(JwtGuard)
export class CheckInController {
  constructor(private service: CheckInService) {}
  @Post("bookings/:id/check-in-token") issue(
    @Req() r: Request,
    @Param("id") key: string,
  ) {
    return this.service.issue(r.user, id(key));
  }
  @Post("check-in") scan(@Req() r: Request, @Body() b: unknown) {
    return this.service.scan(
      r.user,
      parse(z.object({ token: z.string().min(20).max(128) }).strict(), b).token,
    );
  }
}
