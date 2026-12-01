import {
  Injectable,
  CanActivate,
  ExecutionContext,
  UnauthorizedException,
} from "@nestjs/common";
import { AuthService } from "./auth.service.js";
import type { Request } from "../common/security.js";
@Injectable()
export class JwtGuard implements CanActivate {
  constructor(private auth: AuthService) {}
  async canActivate(ctx: ExecutionContext) {
    const req = ctx.switchToHttp().getRequest<Request>();
    const h = req.headers.authorization;
    if (!h?.startsWith("Bearer "))
      throw new UnauthorizedException("Sign in required");
    req.user = await this.auth.authenticate(h.slice(7));
    return true;
  }
}
