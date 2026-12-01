# HTTP API reference

All Nest routes below are prefixed `/api/v1`. Send JSON and `Authorization: Bearer <accessToken>` for signed-in routes. Mutation bodies reject unknown writable fields. IDs are UUIDs. Datetimes are explicit-offset ISO instants; responses serialize UTC.

## Common responses

- Resource/booking/location/user pages: `{items,page,pageSize,total}`; page defaults 1, pageSize 30, accepted range 1–100.
- Auth: `{accessToken,user:{id,name,email,role}}`; no password hash.
- Booking: `{id,resourceId,userId,startsAt,endsAt,status,checkedInAt,actualEndAt,createdAt}`. Detail/list also include resource/location where returned; mutation responses need not.
- Resource: `{id,locationId,name,type,capacity,amenities,status,version}`; read responses include location.
- Location: `{id,name,timezone,active}`.
- Errors: `{code,message,requestId}`. Common statuses: 400 invalid input, 401 sign-in/internal credential required, 403 wrong role/owner, 404 missing record, 409 conflict/invalid transition, 413 body limit, 429 throttled, 500 sanitized internal failure.
- POST success is 201; reads/PATCH/DELETE use 200. No DELETE physically erases historical records.

## Endpoints

| Method | Full route | Access | Request / response |
| --- | --- | --- | --- |
| POST | `/api/v1/auth/register` | Guest | name, email, password (10–128 characters); creates MEMBER → AuthResponse. 409 duplicate email. |
| POST | `/api/v1/auth/login` | Guest | email,password → AuthResponse; generic 401 on invalid credentials; five attempts/minute/IP. |
| GET | `/api/v1/auth/me` | Signed in | Current safe user; disabled users rejected. |
| POST | `/api/v1/auth/ws-ticket` | Signed in | Empty body → ticket,expiresAt; single-use 30-second credential. |
| POST | `/api/v1/internal/ws-tickets/consume` | Internal secret | ticket → userId,connectionExpiresAt; atomic consume and active-account check. Not a browser mutation endpoint. |
| GET | `/api/v1/users` | ADMIN | page,pageSize,search (name/email) → safe user page with active status; stable createdAt/id ordering. |
| PATCH | `/api/v1/users/:id` | ADMIN | Optional role,active → safe updated user; audit recorded. |
| GET | `/api/v1/locations` | Signed in | page,pageSize,search (name) → location page with stable name/id ordering. |
| GET | `/api/v1/locations/:id` | Signed in | One location. |
| POST | `/api/v1/locations` | ADMIN | name,timezone (valid IANA) → location. |
| PATCH | `/api/v1/locations/:id` | ADMIN | Optional name,timezone,active → updated location and resource invalidations. |
| DELETE | `/api/v1/locations/:id` | ADMIN | Deactivates location; existing bookings retained. |
| GET | `/api/v1/resources` | Signed in | page,pageSize,search (name),locationId,type,amenity filters → resource page. |
| GET | `/api/v1/resources/availability` | Signed in | Same filters plus startsAt,endsAt; defaults current instant → page of resource,status,nextChangeAt,upcomingStartsAt,upcomingStatus. No member data. |
| GET | `/api/v1/resources/:id` | Signed in | Resource and location. |
| POST | `/api/v1/resources` | ADMIN | locationId,name,type; capacity default 1, amenities default [] → resource. |
| PATCH | `/api/v1/resources/:id` | ADMIN | Optional name,capacity,amenities,status. Type/location are immutable here. Status ACTIVE/OUT_OF_SERVICE/ARCHIVED. |
| DELETE | `/api/v1/resources/:id` | ADMIN | Archives resource, keeps history and reservations. |
| GET | `/api/v1/bookings` | Owner / STAFF / ADMIN | page,pageSize; MEMBER sees own records only, staff/admin see venue-wide bookings. |
| GET | `/api/v1/bookings/:id` | Owner / STAFF / ADMIN | Booking detail with resource/location for venue timezone. |
| POST | `/api/v1/bookings` | Signed in | resourceId,startsAt,endsAt; books for current user only; 409 overlap/inactive resource. |
| POST | `/api/v1/bookings/:id/cancel` | Owner or STAFF/ADMIN | Owner may cancel CONFIRMED before start only; staff may cancel CHECKED_IN as audited exception. Revokes tokens. |
| POST | `/api/v1/bookings/:id/check-out` | STAFF / ADMIN | CHECKED_IN → COMPLETED, actualEndAt; preserves scheduled bounds. Repeated completed check-out returns current record. |
| POST | `/api/v1/bookings/:id/check-in-token` | Owner | Empty body → token,expiresAt. Window-bound, hashed in DB, previous token revoked. |
| POST | `/api/v1/check-in` | STAFF / ADMIN | token → booking,alreadyCheckedIn. Atomic single transition; eligible repeat scan is idempotent. |
| GET | `/api/v1/health/live` | Public | Process service/status response; not a database readiness promise. |
| GET | `/api/v1/health/ready` | Public | Database SELECT 1 → status/database connected; fails safely when DB unavailable. |

## Rust HTTP/WebSocket boundary

| Method | Route | Access / behavior |
| --- | --- | --- |
| GET | `/health/live` | Local process liveness. |
| POST | `/internal/events` | Bearer internal secret; strict v1 invalidation envelope; 16 KiB max; 200 accepted, 401 bad secret, 400 invalid envelope. |
| GET (upgrade) | `/ws` | Exact browser Origin, no query credentials; first frame authenticate/ticket within five seconds. Ready frame precedes invalidations. Connection bounded to at most 60 seconds. |

Native WebSocket, not Socket.IO. Event: `{eventId,schemaVersion:1,resourceId,locationId,occurredAt,resourceVersion}`. Frames: authenticate, ready, resource.changed. Resource events invalidate a REST snapshot; they are not private booking DTOs.

## Important limitations

No public logout endpoint: the client discards its memory token. Refresh tokens, self-check-in/kiosk mode, recurring reservations, automatic no-show policy, group participant lists and per-location staff grants are outside this release. Staff camera decoding is deferred; manual token entry from the generated QR screen is implemented and browser-tested.
