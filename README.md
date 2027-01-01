# We Communicate

We Communicate is a React 19/Vite frontend with a Node/Express/MongoDB backend.

## Local setup

1. Copy `backend/.env.example` to `backend/.env` and set `MONGO_URI`, `JWT_SECRET`,
   `PORT`, `ADMIN_EMAIL`, and `ADMIN_PASSWORD`.
2. Copy `frontend/.env.example` to `frontend/.env` and set `VITE_API_URL` to the
   backend URL (for example `http://localhost:5000/api`).
3. Run `npm install`, then `npm run start:backend` and
   `npm run build:frontend` (or the frontend dev script in `frontend/package.json`).

The backend needs its own host in deployment. The Vercel configuration covers only
the frontend; configure the Vercel project environment variable `VITE_API_URL` to
the deployed backend API, including the `/api` suffix (for example,
`https://your-backend-host.example/api`). Do not leave it unset in production,
because the frontend fallback points to localhost.

Uploaded files are stored on local disk in `backend/uploads`. Local disk is not
durable on most hosted platforms, so use persistent storage before deploying
uploads to production.

## Roles

Residents register with a community, block, and house/flat number and remain
pending until a block manager or community head approves them. Admin credentials
are seeded once from the backend environment variables when no admin exists.
Admins can create communities and create or assign Community Heads; other
administrative changes are restricted to their designated roles.

## Community hall bookings

The hall booking feature uses the existing `USER` resident and `COMMUNITY_HEAD`
roles. Public hall and availability reads expose only hall information and
unavailable time ranges; booking writes require an approved resident token. A
Community Head can manage their community details and halls, and can read
booking records only for their own community.

Community Heads can update their community location/contact name at
`PUT /api/communities/me` and use `/hall-management` to configure halls. Every
block can have one small hall (fixed capacity 500) and one big hall (capacity
entered by the Community Head). Hall creation is `POST /api/halls` with a
Community Head token and `blockId`, `hallType` (`SMALL` or `BIG`), `name`,
`location`, `capacity`, and optional image URLs. Halls are not seeded
automatically. The booking calendar displays availability from
`GET /api/halls/:hallId/availability?month=YYYY-MM`; dates with a confirmed
time range are marked red. Residents enter exact in-time and out-time values,
may add multiple non-overlapping ranges, and book only those selected periods.
They can review and cancel bookings, and head records are available at
`/hall-booking-records`.

Bookings are stored in an atomically updated hall/day ledger with a unique
hall/date index. The database condition rejects intersecting confirmed
intervals at the time of the write, including concurrent requests; cancelled
entries no longer block the time range. Event hosts can select a community hall
when creating an event; the event's date and exact start/end times are reserved
in the same ledger, so the hall calendar shows those periods as unavailable.
Selecting another venue does not create a hall reservation.

## Events, memories, and attendance

Events include a start and end time. The API derives `UPCOMING`, `LIVE`, or
`COMPLETED` status without deleting completed events or their registrations;
RSVP attempts to join after the start time are rejected. Timestamped
`EventRegistration` records complement the legacy `Event.attendees` list, and
each event/resident pair can be registered only once.

Any registered resident may add up to 10 JPG, PNG, or WEBP photos (5MB each)
after the event completes. Uploads require Cloudinary and are stored with the
uploader and a duplicate-photo checksum in `EventMemory`. Residents can view
the grouped galleries at `GET /api/events/memories`; only the event host or
matching Community Head can delete photos.

The event host can open the attendance dashboard from an event card or
`/events/:eventId/attendance`, see the registered residents, and mark them
present or absent. Present marks record a check-in time. `EventAttendance` is
independent of registration; Community Heads can view attendance for their
community, but only the event host can change it.
