import { Injectable, OnModuleDestroy, OnModuleInit } from "@nestjs/common";
import { PrismaClient } from "../generated/prisma/client.js";
import { PrismaPg } from "@prisma/adapter-pg";
@Injectable()
export class PrismaService
  extends PrismaClient
  implements OnModuleInit, OnModuleDestroy
{
  constructor() {
    super({
      adapter: new PrismaPg({
        connectionString: process.env.DATABASE_URL,
        options: "-c timezone=UTC",
      }),
    });
  }
  async onModuleInit() {
    await this.$connect();
    const [row] = await this.$queryRaw<
      { zone: string }[]
    >`SELECT current_setting('TimeZone') AS zone`;
    if (row?.zone !== "UTC")
      throw new Error(
        "PostgreSQL application connections must use UTC; check startup options/pooler settings",
      );
  }
  async onModuleDestroy() {
    await this.$disconnect();
  }
}
