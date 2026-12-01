import { useState } from "react";
import { Link, useParams } from "react-router-dom";
import { QRCodeSVG } from "qrcode.react";
import type { BookingDto, Page } from "@buntu-commons/contracts";
import { useData, post } from "../../lib/api";
import { useAuth } from "../../app/auth";
import { formatTime } from "../../lib/time";
export function Bookings({ staff = false }: { staff?: boolean }) {
  const [page, setPage] = useState(1);
  const { data, error } = useData<Page<BookingDto>>("/bookings?page=" + page);
  return (
    <>
      <header className="page-heading">
        <span className="eyebrow">YOUR TIME, WELL SPENT</span>
        <h1>{staff ? "Front desk" : "My bookings"}</h1>
        <p className="muted">
          {staff
            ? "Help members arrive, settle in, and make room for the next person."
            : "A little planning. A lot of possibility."}
        </p>
      </header>
      {staff && (
        <Link className="button primary" to="/staff/check-in">
          Check in a member →
        </Link>
      )}
      {error && (
        <p role="alert" className="error">
          {error}
        </p>
      )}
      {!data && !error && <p>Loading bookings…</p>}
      {data?.items.length === 0 && (
        <div className="panel">
          <h2>No bookings yet</h2>
          <p>Find a desk or room that feels right.</p>
          <Link className="button" to="/spaces">
            Explore spaces
          </Link>
        </div>
      )}
      <div className="booking-list">
        {data?.items.map((b) => (
          <article className="panel booking-row" key={b.id}>
            <div>
              <span className="eyebrow">{b.status.replaceAll("_", " ")}</span>
              <h2>{b.resource?.name ?? "Reserved space"}</h2>
              <p className="muted small">
                {formatTime(b.startsAt, b.resource?.location?.timezone)} —{" "}
                {formatTime(b.endsAt, b.resource?.location?.timezone)}
              </p>
            </div>
            <Link className="button" to={"/bookings/" + b.id}>
              View booking →
            </Link>
          </article>
        ))}
      </div>
      {data && (
        <div className="pagination">
          <button disabled={page === 1} onClick={() => setPage((p) => p - 1)}>
            Previous
          </button>
          <span>
            Page {page} · {data.total} bookings
          </span>
          <button
            disabled={page * data.pageSize >= data.total}
            onClick={() => setPage((p) => p + 1)}
          >
            Next
          </button>
        </div>
      )}
    </>
  );
}
export function BookingDetails() {
  const { id } = useParams();
  const { user } = useAuth();
  const { data: b, error, refresh } = useData<BookingDto>("/bookings/" + id);
  const [qr, setQr] = useState<{ token: string; expiresAt: string } | null>(
      null,
    ),
    [message, setMessage] = useState(""),
    [pending, setPending] = useState(false);
  async function action(path: string) {
    setPending(true);
    setMessage("");
    try {
      await post(path);
      setQr(null);
      refresh();
      setMessage("Booking updated.");
    } catch (e) {
      setMessage((e as Error).message);
    } finally {
      setPending(false);
    }
  }
  if (error)
    return (
      <p role="alert" className="error">
        {error}
      </p>
    );
  if (!b) return <p>Loading booking…</p>;
  const isStaff = user?.role !== "MEMBER";
  return (
    <>
      <Link className="back" to="/bookings">
        ← Bookings
      </Link>
      <header className="page-heading">
        <span className="eyebrow">YOU HAVE A PLACE HERE</span>
        <h1>Booking details</h1>
      </header>
      <article className="panel booking-detail">
        <span
          className={
            "badge " +
            (b.status === "CONFIRMED"
              ? "reserved"
              : b.status === "CHECKED_IN"
                ? "checked_in"
                : "out_of_service")
          }
        >
          {b.status.replaceAll("_", " ")}
        </span>
        <h2>
          Your space is{" "}
          {b.status === "CANCELLED"
            ? "released"
            : b.status === "COMPLETED"
              ? "checked out"
              : "reserved"}
          .
        </h2>
        <p>
          From {formatTime(b.startsAt, b.resource?.location?.timezone)}
          <br />
          Until {formatTime(b.endsAt, b.resource?.location?.timezone)}
        </p>
        <p className="small muted">Booking reference: {b.id}</p>
        <div className="action-row">
          {b.status === "CONFIRMED" && b.userId === user?.id && (
            <button
              disabled={pending}
              onClick={async () => {
                setPending(true);
                setMessage("");
                try {
                  setQr(await post("/bookings/" + id + "/check-in-token"));
                } catch (e) {
                  setMessage((e as Error).message);
                } finally {
                  setPending(false);
                }
              }}
            >
              Show check-in QR
            </button>
          )}
          {(b.status === "CONFIRMED" ||
            (isStaff && b.status === "CHECKED_IN")) && (
            <button
              disabled={pending}
              onClick={() => action("/bookings/" + id + "/cancel")}
            >
              Cancel booking
            </button>
          )}
          {isStaff && b.status === "CHECKED_IN" && (
            <button
              className="primary"
              disabled={pending}
              onClick={() => action("/bookings/" + id + "/check-out")}
            >
              Check out & free space
            </button>
          )}
        </div>
        {message && (
          <p role="status" className="notice">
            {message}
          </p>
        )}
        {qr && (
          <div className="qr">
            <QRCodeSVG value={qr.token} size={180} />
            <p className="small">
              Show staff this QR. Expires{" "}
              {formatTime(qr.expiresAt, b.resource?.location?.timezone)}.
            </p>
            <label>
              Manual check-in token
              <input readOnly value={qr.token} />
            </label>
          </div>
        )}
        <p className="small muted">
          Check-in opens 15 minutes before your reservation and closes 30
          minutes after its start or at its end, whichever comes first. QR codes
          expire in at most five minutes.
        </p>
      </article>
    </>
  );
}
