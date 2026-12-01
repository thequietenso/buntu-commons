import { Module, Controller, Get } from "@nestjs/common";
import { APP_GUARD } from "@nestjs/core";
import { ThrottlerModule, ThrottlerGuard } from "@nestjs/throttler";
import { OutboxWorker } from "./events/outbox.worker.js";
import { PrismaModule } from "./prisma/prisma.module.js";
import { PrismaService } from "./prisma/prisma.service.js";
import { AuthModule } from "./auth/auth.module.js";
import { ResourcesModule } from "./resources/resources.module.js";
import { BookingsModule } from "./bookings/bookings.module.js";
import { UsersController } from "./users/users.controller.js";
@Controller("health")
class HealthController {
  constructor(private db: PrismaService) {}
  @Get("live") live() {
    return { status: "ok", service: "buntu-commons-api" };
  }
  @Get("ready") async ready() {
    await this.db.$queryRaw`SELECT 1`;
    return { status: "ok", database: "connected" };
  }
}
@Module({
  imports: [
    PrismaModule,
    AuthModule,
    ResourcesModule,
    BookingsModule,
    ThrottlerModule.forRoot([{ ttl: 60000, limit: 500 }]),
  ],
  controllers: [HealthController, UsersController],
  providers: [OutboxWorker, { provide: APP_GUARD, useClass: ThrottlerGuard }],
})
export class AppModule {}
