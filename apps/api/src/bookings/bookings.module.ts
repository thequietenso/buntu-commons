import { Module } from "@nestjs/common";
import { BookingsService } from "./bookings.service.js";
import { BookingsController } from "./bookings.controller.js";
import { CheckInService } from "../check-in/check-in.service.js";
import { CheckInController } from "../check-in/check-in.controller.js";
@Module({
  controllers: [BookingsController, CheckInController],
  providers: [BookingsService, CheckInService],
  exports: [BookingsService],
})
export class BookingsModule {}
