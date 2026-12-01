# DOM and page structure — proposed

Status: design approved by Kennedy on 2026-12-01, including the product rename to Buntu Commons. Implemented routes and real-browser captures are documented in verification.md. Buntu Commons is both the product name and the fictional demonstration venue.

## Shared semantic shell

```text
body
  a.skip-link → #main-content
  header
    venue/product identity
    nav[aria-label="Primary"]
    account menu
  main#main-content
    h1 (unique page title)
    page content
  footer
  status region[aria-live="polite"] (brief updates, not the entire board)
```

## Routes and page content

| Route | Audience | Main content |
| --- | --- | --- |
| /login, /register | Guests | Labelled forms, inline errors, submit status |
| /spaces | Signed-in users | Location and time filters; resource list; availability; pagination |
| /spaces/:id | Signed-in users | Resource details, amenities, capacity, interval picker, booking confirmation |
| /bookings | Member | Upcoming/past bookings; cancel action; details links |
| /bookings/:id | Owner or staff/admin | Booking status, interval, QR display when eligible; accessible token fallback |
| /board | Signed-in users | Live connection indicator, current availability grid/list, upcoming reservation indicators |
| /staff | Staff/admin | Arrival list, booking lookup, cancel/check-out actions |
| /staff/check-in | Staff/admin | Manual token entry first; optional camera scanner; result status |
| /admin/locations | Admin | Location list and create/edit forms |
| /admin/resources | Admin | Resources, types, amenities, active/out-of-service setting |
| /admin/users | Admin | Account activation and role management |

## Live board DOM

```text
section[aria-labelledby="availability-heading"]
  h2#availability-heading
  form (location and resource-type filters)
  p (connection state and last synchronized time)
  ul
    li
      article
        h3 (resource name)
        p (type, capacity, amenities)
        span (text status + non-color-only badge)
        p (next reservation when relevant)
        a (resource details / book)
```

Available now and available for a selected future interval are different queries and must have explicit labels. Show reserved, checked in and out of service distinctly; do not label a reservation as physical occupancy. Do not broadcast member names or QR tokens to the shared board.

## Accessibility and UI defaults

Proposed by builder: responsive list/grid, keyboard-accessible controls, visible focus, associated form labels, errors linked to inputs, modal focus restoration if dialogs are used, text equivalents for status colors. Loading, empty, permission-denied, disconnected and error states are designed explicitly. UI route protection is convenience; API authorization is authoritative. No floor-map editor in the first release. Visual styling remains a builder decision subject to later user feedback.
