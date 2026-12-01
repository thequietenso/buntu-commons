import { useState } from "react";
import { Link } from "react-router-dom";
import type { BookingDto } from "@buntu-commons/contracts";
import { post } from "../../lib/api";
export function CheckIn() {
  const [token, setToken] = useState(""),
    [message, setMessage] = useState(""),
    [booking, setBooking] = useState<BookingDto | null>(null),
    [pending, setPending] = useState(false);
  return (
    <>
      <header className="page-heading">
        <span className="eyebrow">A WARM WELCOME</span>
        <h1>Member check-in</h1>
        <p className="muted">
          Verify an arrival with their one-time booking token.
        </p>
      </header>
      <form
        className="panel narrow"
        onSubmit={async (e) => {
          e.preventDefault();
          setPending(true);
          setMessage("");
          try {
            const r = await post<{
              booking: BookingDto;
              alreadyCheckedIn: boolean;
            }>("/check-in", { token: token.trim() });
            setBooking(r.booking);
            setMessage(
              r.alreadyCheckedIn
                ? "Already checked in — no duplicate created."
                : "Checked in. Welcome to the commons!",
            );
          } catch (e) {
            setMessage((e as Error).message);
            setBooking(null);
          } finally {
            setPending(false);
          }
        }}
      >
        <label>
          Check-in token
          <input
            required
            value={token}
            onChange={(e) => setToken(e.target.value)}
            autoComplete="off"
          />
        </label>
        <button className="primary" disabled={pending}>
          {pending ? "Verifying…" : "Verify & check in"}
        </button>
        <p className="small muted">
          Ask the member to copy the manual token below their QR code. Camera
          scanning is not required.
        </p>
        {message && (
          <p role="status" className="notice">
            {message}
          </p>
        )}
        {booking && (
          <Link className="button" to={"/bookings/" + booking.id}>
            View checked-in booking →
          </Link>
        )}
      </form>
    </>
  );
}
