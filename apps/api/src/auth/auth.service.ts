import { Injectable, UnauthorizedException } from "@nestjs/common";
import { JwtService } from "@nestjs/jwt";
import { randomBytes } from "node:crypto";
import { PrismaService } from "../prisma/prisma.service.js";
import { hashPassword, verifyPassword, digest } from "./password.js";
import type { Actor } from "../common/security.js";
@Injectable()
export class AuthService {
  private jwt = new JwtService({
    secret: process.env.JWT_SECRET,
    signOptions: {
      expiresIn: 900,
      issuer: "buntu-commons",
      audience: "buntu-commons-web",
    },
  });
  constructor(private db: PrismaService) {}
  safe(u: { id: string; name: string; email: string; role: string }) {
    return { id: u.id, name: u.name, email: u.email, role: u.role };
  }
  async response(u: { id: string; name: string; email: string; role: string }) {
    return {
      accessToken: await this.jwt.signAsync({ sub: u.id }),
      user: this.safe(u),
    };
  }
  async register(input: { name: string; email: string; password: string }) {
    const u = await this.db.user.create({
      data: {
        name: input.name,
        email: input.email.toLowerCase().trim(),
        passwordHash: await hashPassword(input.password),
      },
    });
    return this.response(u);
  }
  async login(input: { email: string; password: string }) {
    const u = await this.db.user.findUnique({
      where: { email: input.email.toLowerCase().trim() },
    });
    const valid = await verifyPassword(
      input.password,
      u?.passwordHash ?? "00000000000000000000000000000000:" + "0".repeat(128),
    );
    if (!u?.active || !valid)
      throw new UnauthorizedException("Invalid credentials");
    return this.response(u);
  }
  async authenticate(token: string): Promise<Actor> {
    try {
      const p = await this.jwt.verifyAsync(token, {
        issuer: "buntu-commons",
        audience: "buntu-commons-web",
      });
      const u = await this.db.user.findUnique({ where: { id: p.sub } });
      if (!u?.active) throw Error();
      return { id: u.id, role: u.role };
    } catch {
      throw new UnauthorizedException("Sign in required");
    }
  }
  async me(a: Actor) {
    return this.safe(
      await this.db.user.findUniqueOrThrow({ where: { id: a.id } }),
    );
  }
  async issue(a: Actor) {
    const ticket = randomBytes(32).toString("base64url");
    const expiresAt = new Date(Date.now() + 30000);
    await this.db.wsTicket.create({
      data: { hash: digest(ticket), userId: a.id, expiresAt },
    });
    return { ticket, expiresAt };
  }
  async consume(ticket: string) {
    return this.db.$transaction(async (tx) => {
      const hash = digest(ticket),
        now = new Date();
      const r = await tx.wsTicket.updateMany({
        where: {
          hash,
          consumedAt: null,
          expiresAt: { gt: now },
          user: { active: true },
        },
        data: { consumedAt: now },
      });
      if (r.count !== 1) throw new UnauthorizedException("Invalid ticket");
      const t = await tx.wsTicket.findUniqueOrThrow({ where: { hash } });
      return {
        userId: t.userId,
        connectionExpiresAt: new Date(+now + 60000).toISOString(),
      };
    });
  }
}
