export type Role = "MEMBER" | "STAFF" | "ADMIN";
export type Actor = { id: string; role: Role };
export type UserDto = { id: string; name: string; email: string; role: Role };
export type AuthResponse = { accessToken: string; user: UserDto };
export type LocationDto = {
  id: string;
  name: string;
  timezone: string;
  active: boolean;
};
export type ResourceDto = {
  id: string;
  locationId: string;
  name: string;
  type: "DESK" | "MEETING_ROOM" | "TRAINING_SEAT";
  capacity: number;
  amenities: string[];
  status: "ACTIVE" | "OUT_OF_SERVICE" | "ARCHIVED";
  version: number;
  location?: LocationDto;
};
export type BookingStatus =
  "CONFIRMED" | "CHECKED_IN" | "COMPLETED" | "CANCELLED";
export type BookingDto = {
  id: string;
  resourceId: string;
  userId: string;
  startsAt: string;
  endsAt: string;
  status: BookingStatus;
  checkedInAt: string | null;
  actualEndAt: string | null;
  resource?: ResourceDto;
};
export type CreateBookingInput = {
  resourceId: string;
  startsAt: string;
  endsAt: string;
};
export type AvailabilityDto = {
  resource: ResourceDto;
  status: "AVAILABLE" | "RESERVED" | "CHECKED_IN" | "OUT_OF_SERVICE";
  nextChangeAt: string | null;
  upcomingStartsAt?: string | null;
  upcomingStatus?: BookingStatus | null;
};
export type Page<T> = {
  items: T[];
  page: number;
  pageSize: number;
  total: number;
};
export type { ResourceEvent } from "./events.js";
