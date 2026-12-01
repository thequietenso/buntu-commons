import { Global, Module } from "@nestjs/common";
import { AuthService } from "./auth.service.js";
import { JwtGuard } from "./jwt.guard.js";
import { AuthController } from "./auth.controller.js";
@Global()
@Module({
  controllers: [AuthController],
  providers: [AuthService, JwtGuard],
  exports: [AuthService, JwtGuard],
})
export class AuthModule {}
