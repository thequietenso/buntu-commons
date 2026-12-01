import { useState } from "react";
import { useParams, useNavigate, Link } from "react-router-dom";
import type { ResourceDto, BookingDto } from "@buntu-commons/contracts";
import { post, useData } from "../../lib/api";
import { toBookingInstant, localInput } from "../../lib/time";
export function SpaceDetails() {
  const { id } = useParams(),
    navigate = useNavigate();
  const { data: r, error } = useData<ResourceDto>("/resources/" + id);
  const [start, setStart] = useState(""),
    [end, setEnd] = useState(""),
    [message, setMessage] = useState(""),
    [pending, setPending] = useState(false);
  if (error) return <p role="alert">{error}</p>;
  if (!r) return <p>Loading space…</p>;
  const tz = r.location?.timezone ?? "Africa/Nairobi";
  return (
    <>
      <Link className="back" to="/spaces">
        ← All spaces
      </Link>
      <header className="page-heading">
        <span className="eyebrow">MAKE ROOM FOR YOUR DAY</span>
        <h1>{r.name}</h1>
        <p>
          {r.type.replaceAll("_", " ")} · {r.capacity} people ·{" "}
          {r.location?.name}
        </p>
      </header>
      <div className="detail-grid">
        <div className="panel">
          <h2>A space that works for you.</h2>
          <p className="muted">
            Book this{" "}
            {r.type === "MEETING_ROOM"
              ? "entire meeting room"
              : "individual space"}{" "}
            for your next session.
          </p>
          <div className="amenities">
            {r.amenities.map((a) => (
              <span key={a}>{a}</span>
            ))}
          </div>
          <p>Status: {r.status.replaceAll("_", " ")}</p>
          <p className="small muted">
            Times below are in <strong>{tz}</strong>, not your browser timezone.
            Arrive with your booking QR and staff will check you in.
          </p>
        </div>
        <form
          className="panel"
          onSubmit={async (e) => {
            e.preventDefault();
            setMessage("");
            setPending(true);
            try {
              const b = await post<BookingDto>("/bookings", {
                resourceId: r.id,
                startsAt: toBookingInstant(
                  start || localInput(Date.now() + 3600000, tz),
                  tz,
                ),
                endsAt: toBookingInstant(
                  end || localInput(Date.now() + 7200000, tz),
                  tz,
                ),
              });
              navigate("/bookings/" + b.id);
            } catch (e) {
              setMessage((e as Error).message);
            } finally {
              setPending(false);
            }
          }}
        >
          <h2>Reserve your spot</h2>
          <label>
            Start time ({tz})
            <input
              type="datetime-local"
              required
              value={start || localInput(Date.now() + 3600000, tz)}
              onChange={(e) => setStart(e.target.value)}
            />
          </label>
          <label>
            End time ({tz})
            <input
              type="datetime-local"
              required
              value={end || localInput(Date.now() + 7200000, tz)}
              onChange={(e) => setEnd(e.target.value)}
            />
          </label>
          <p className="small muted">
            Adjacent reservations are allowed. Availability is checked again
            when you confirm.
          </p>
          {message && (
            <p className="error" role="alert">
              {message}
            </p>
          )}
          <button
            className="primary"
            disabled={pending || r.status !== "ACTIVE" || !r.location?.active}
          >
            {pending ? "Reserving…" : "Confirm reservation"}
          </button>
        </form>
      </div>
    </>
  );
}
