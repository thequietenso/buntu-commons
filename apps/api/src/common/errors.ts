import {
  ArgumentsHost,
  Catch,
  ExceptionFilter,
  HttpException,
} from "@nestjs/common";
import { randomUUID } from "node:crypto";
@Catch()
export class Errors implements ExceptionFilter {
  catch(error: unknown, host: ArgumentsHost) {
    const e = error as {
      code?: string;
      meta?: { driverAdapterError?: { cause?: { originalCode?: string } } };
    };
    const overlap =
      e.code === "23P01" ||
      e.meta?.driverAdapterError?.cause?.originalCode === "23P01";
    let status =
      error instanceof HttpException
        ? error.getStatus()
        : overlap || e.code === "P2002"
          ? 409
          : e.code === "P2025"
            ? 404
            : e.code === "P2003"
              ? 400
              : 500;
    const message =
      error instanceof HttpException
        ? error.message
        : status === 409
          ? overlap
            ? "This interval is already reserved"
            : "Already exists"
          : status === 404
            ? "Not found"
            : status === 400
              ? "Invalid reference"
              : "Request could not be completed";
    host
      .switchToHttp()
      .getResponse()
      .status(status)
      .json({
        code:
          status === 409
            ? "CONFLICT"
            : status === 400
              ? "INVALID_INPUT"
              : status === 401
                ? "UNAUTHENTICATED"
                : status === 403
                  ? "FORBIDDEN"
                  : status === 404
                    ? "NOT_FOUND"
                    : status === 413
                      ? "PAYLOAD_TOO_LARGE"
                      : status === 429
                        ? "RATE_LIMITED"
                        : "INTERNAL_ERROR",
        message,
        requestId: randomUUID(),
      });
  }
}
