import { randomUUID } from "node:crypto";
import type { Prisma } from "../generated/prisma/client.js";
export async function appendResourceEvent(
  tx: Prisma.TransactionClient,
  resourceId: string,
) {
  const r = await tx.resource.update({
    where: { id: resourceId },
    data: { version: { increment: 1 } },
  });
  const event = {
    eventId: randomUUID(),
    schemaVersion: 1,
    resourceId: r.id,
    locationId: r.locationId,
    occurredAt: new Date().toISOString(),
    resourceVersion: r.version,
  };
  await tx.outboxEvent.create({ data: { id: event.eventId, payload: event } });
  return event;
}
export async function audit(
  tx: Prisma.TransactionClient,
  actorId: string,
  action: string,
  entityId: string,
) {
  await tx.auditEntry.create({ data: { actorId, action, entityId } });
}
