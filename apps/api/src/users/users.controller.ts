import {
  Controller,
  Get,
  Patch,
  Param,
  Body,
  Req,
  UseGuards,
  Query,
} from "@nestjs/common";
import { z } from "zod";
import { PrismaService } from "../prisma/prisma.service.js";
import { JwtGuard } from "../auth/jwt.guard.js";
import { admin, type Request } from "../common/security.js";
import { parse, id, pageSchema } from "../common/validation.js";
@Controller("users")
@UseGuards(JwtGuard)
export class UsersController {
  constructor(private db: PrismaService) {}
  @Get() async list(@Req() r: Request, @Query() query: unknown) {
    admin(r.user);
    const q = parse(
      pageSchema.pick({ page: true, pageSize: true, search: true }),
      query,
    );
    const where = q.search
      ? {
          OR: [
            { name: { contains: q.search, mode: "insensitive" as const } },
            { email: { contains: q.search, mode: "insensitive" as const } },
          ],
        }
      : {};
    const [items, total] = await Promise.all([
      this.db.user.findMany({
        where,
        select: { id: true, name: true, email: true, role: true, active: true },
        orderBy: [{ createdAt: "desc" }, { id: "asc" }],
        skip: (q.page - 1) * q.pageSize,
        take: q.pageSize,
      }),
      this.db.user.count({ where }),
    ]);
    return { items, total, page: q.page, pageSize: q.pageSize };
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
