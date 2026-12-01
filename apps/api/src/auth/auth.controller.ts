import {
  Controller,
  Post,
  Get,
  Body,
  Req,
  Headers,
  UseGuards,
} from "@nestjs/common";
import { Throttle } from "@nestjs/throttler";
import { z } from "zod";
import { AuthService } from "./auth.service.js";
import { JwtGuard } from "./jwt.guard.js";
import { parse, name } from "../common/validation.js";
import { internal, type Request } from "../common/security.js";
const email = z.string().trim().email().max(254);
const credentials = z
  .object({ email, password: z.string().min(1).max(128) })
  .strict();
@Controller()
export class AuthController {
  constructor(private auth: AuthService) {}
  @Post("auth/register")
  @Throttle({ default: { limit: 10, ttl: 60000 } })
  register(@Body() b: unknown) {
    return this.auth.register(
      parse(
        credentials.extend({ name, password: z.string().min(10).max(128) }),
        b,
      ),
    );
  }
  @Post("auth/login") @Throttle({ default: { limit: 5, ttl: 60000 } }) login(
    @Body() b: unknown,
  ) {
    return this.auth.login(parse(credentials, b));
  }
  @Get("auth/me") @UseGuards(JwtGuard) me(@Req() r: Request) {
    return this.auth.me(r.user);
  }
  @Post("auth/ws-ticket") @UseGuards(JwtGuard) ticket(@Req() r: Request) {
    return this.auth.issue(r.user);
  }
  @Post("internal/ws-tickets/consume") consume(
    @Headers("authorization") header: string,
    @Body() b: unknown,
  ) {
    internal(header);
    return this.auth.consume(
      parse(z.object({ ticket: z.string().min(20).max(128) }).strict(), b)
        .ticket,
    );
  }
}
