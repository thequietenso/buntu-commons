import {
  Injectable,
  BadRequestException,
  NotFoundException,
} from "@nestjs/common";
import { PrismaService } from "../prisma/prisma.service.js";
import { appendResourceEvent, audit } from "../events/event-factory.js";
import type { Prisma } from "../generated/prisma/client.js";
export async function lockResource(tx: Prisma.TransactionClient, key: string) {
  const old = await tx.resource.findUnique({ where: { id: key } });
  if (!old) throw new NotFoundException("Resource not found");
  await tx.$queryRaw`SELECT id FROM "Location" WHERE id=${old.locationId}::uuid FOR UPDATE`;
  await tx.$queryRaw`SELECT id FROM "Resource" WHERE id=${key}::uuid FOR UPDATE`;
  return tx.resource.findUniqueOrThrow({
    where: { id: key },
    include: { location: true },
  });
}
@Injectable()
export class ResourcesService {
  constructor(private db: PrismaService) {}
  async list(
    q: {
      page: number;
      pageSize: number;
      locationId?: string;
      type?: "DESK" | "MEETING_ROOM" | "TRAINING_SEAT";
      amenity?: string;
      search?: string;
    },
    s?: Date,
    e?: Date,
  ) {
    const where = {
      ...(q.search
        ? { name: { contains: q.search, mode: "insensitive" as const } }
        : {}),
      ...(q.locationId ? { locationId: q.locationId } : {}),
      ...(q.type ? { type: q.type } : {}),
      ...(q.amenity ? { amenities: { has: q.amenity } } : {}),
    };
    const [rows, total] = await Promise.all([
      this.db.resource.findMany({
        where,
        include: {
          location: true,
          bookings: {
            where: {
              status: { in: ["CONFIRMED", "CHECKED_IN"] },
              endsAt: { gt: s ?? new Date() },
            },
            orderBy: { startsAt: "asc" },
            take: 1,
          },
        },
        orderBy: [{ name: "asc" }, { id: "asc" }],
        skip: (q.page - 1) * q.pageSize,
        take: q.pageSize,
      }),
      this.db.resource.count({ where }),
    ]);
    return {
      items: rows.map(({ bookings, location, ...r }) => {
        if (!s || !e) return { ...r, location };
        const next = bookings[0];
        const current = next && +next.startsAt < +e ? next : undefined;
        return {
          resource: { ...r, location },
          status:
            r.status !== "ACTIVE" || !location.active
              ? "OUT_OF_SERVICE"
              : current
                ? current.status === "CHECKED_IN"
                  ? "CHECKED_IN"
                  : "RESERVED"
                : "AVAILABLE",
          nextChangeAt: current?.endsAt ?? next?.startsAt ?? null,
          upcomingStartsAt: !current ? (next?.startsAt ?? null) : null,
          upcomingStatus: !current ? (next?.status ?? null) : null,
        };
      }),
      page: q.page,
      pageSize: q.pageSize,
      total,
    };
  }
  async create(
    actorId: string,
    data: {
      locationId: string;
      name: string;
      type: "DESK" | "MEETING_ROOM" | "TRAINING_SEAT";
      capacity: number;
      amenities: string[];
    },
  ) {
    return this.db.$transaction(async (tx) => {
      await tx.$queryRaw`SELECT id FROM "Location" WHERE id=${data.locationId}::uuid FOR UPDATE`;
      const l = await tx.location.findUnique({
        where: { id: data.locationId },
      });
      if (!l?.active) throw new BadRequestException("Active location required");
      const r = await tx.resource.create({ data });
      await appendResourceEvent(tx, r.id);
      await audit(tx, actorId, "resource.created", r.id);
      return tx.resource.findUniqueOrThrow({ where: { id: r.id } });
    });
  }
  async update(
    actorId: string,
    key: string,
    data: {
      name?: string;
      capacity?: number;
      amenities?: string[];
      status?: "ACTIVE" | "OUT_OF_SERVICE" | "ARCHIVED";
    },
  ) {
    return this.db.$transaction(async (tx) => {
      await lockResource(tx, key);
      await tx.resource.update({ where: { id: key }, data });
      await appendResourceEvent(tx, key);
      await audit(tx, actorId, "resource.updated", key);
      return tx.resource.findUniqueOrThrow({ where: { id: key } });
    });
  }
}
