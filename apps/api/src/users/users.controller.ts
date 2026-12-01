import {
  Controller,
  Get,
  Patch,
  Param,
  Body,
  Req,
  UseGuards,
} from "@nestjs/common";
import { z } from "zod";
import { PrismaService } from "../prisma/prisma.service.js";
import { JwtGuard } from "../auth/jwt.guard.js";
import { admin, type Request } from "../common/security.js";
import { parse, id } from "../common/validation.js";
@Controller("users")
@UseGuards(JwtGuard)
export class UsersController {
  constructor(private db: PrismaService) {}
  @Get() list(@Req() r: Request) {
    admin(r.user);
    return this.db.user.findMany({
      select: { id: true, name: true, email: true, role: true, active: true },
      orderBy: { createdAt: "desc" },
      take: 100,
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
          role: z.enum(["MEMBER", "STAFF", "ADMIN"]).optional(),
          active: z.boolean().optional(),
        })
        .strict(),
      b,
    );
    return this.db.$transaction(async (tx) => {
      const u = await tx.user.update({
        where: { id: id(key) },
        data,
        select: { id: true, name: true, email: true, role: true, active: true },
      });
      await tx.auditEntry.create({
        data: { actorId: r.user.id, entityId: u.id, action: "user.updated" },
      });
      return u;
    });
  }
}
