import { describe, expect, it } from "vitest";

import {
  calendarAttendanceLabel,
  calendarAttendanceStatus,
  calendarCountsAsBusy,
  type GoogleCalendarEvent,
} from "@/lib/google-data";

function event(overrides: Partial<GoogleCalendarEvent> = {}): GoogleCalendarEvent {
  return {
    id: "event-1",
    start: { dateTime: "2026-07-14T09:00:00-03:00" },
    end: { dateTime: "2026-07-14T10:00:00-03:00" },
    ...overrides,
  };
}

describe("calendar attendance", () => {
  it("does not assume confirmation when the user's response is missing", () => {
    const meeting = event({
      attendees: [{ email: "guest@example.com", responseStatus: "accepted" }],
    });

    expect(calendarAttendanceStatus(meeting)).toBe("needsAction");
    expect(calendarAttendanceLabel(meeting)).toBe("Aguardando resposta");
    expect(calendarCountsAsBusy(meeting)).toBe(false);
  });

  it.each([
    ["accepted", true],
    ["tentative", true],
    ["declined", false],
    ["needsAction", false],
  ] as const)("respects the user's %s response", (responseStatus, countsAsBusy) => {
    const meeting = event({ attendees: [{ self: true, responseStatus }] });

    expect(calendarAttendanceStatus(meeting)).toBe(responseStatus);
    expect(calendarCountsAsBusy(meeting)).toBe(countsAsBusy);
  });

  it("keeps events organized by the user confirmed", () => {
    const meeting = event({ organizer: { self: true } });

    expect(calendarAttendanceStatus(meeting)).toBe("accepted");
    expect(calendarCountsAsBusy(meeting)).toBe(true);
  });

  it("does not treat creating an event as accepting its invitation", () => {
    const meeting = event({
      creator: { self: true },
      attendees: [{ self: true, responseStatus: "declined" }],
    });

    expect(calendarAttendanceStatus(meeting)).toBe("declined");
    expect(calendarCountsAsBusy(meeting)).toBe(false);
  });

  it("prioritizes the participant response over organizer metadata", () => {
    const meeting = event({
      organizer: { self: true },
      attendees: [{ self: true, responseStatus: "tentative" }],
    });

    expect(calendarAttendanceStatus(meeting)).toBe("tentative");
  });
});
