interface VenueEvent {
  id?: string;
  date: string;
  time: string;
  venue: string;
  status: string;
}

interface TimeRange {
  start: number;
  end: number;
}

export function parseTimeRange(value: string): TimeRange | null {
  const match = value.match(
    /^\s*(\d{1,2}):(\d{2})\s*(AM|PM)?\s*-\s*(\d{1,2}):(\d{2})\s*(AM|PM)?\s*$/i
  );
  if (!match) return null;

  const toMinutes = (hourText: string, minuteText: string, meridiem?: string) => {
    let hour = Number(hourText);
    const minute = Number(minuteText);
    if (minute > 59 || hour > (meridiem ? 12 : 23) || hour < 0 || (meridiem && hour === 0)) return null;
    if (meridiem) {
      hour %= 12;
      if (meridiem.toUpperCase() === 'PM') hour += 12;
    }
    return hour * 60 + minute;
  };

  const start = toMinutes(match[1], match[2], match[3]);
  const end = toMinutes(match[4], match[5], match[6]);
  if (start === null || end === null || start >= end) return null;
  return { start, end };
}

export function isVenueTimeAvailable(
  candidate: VenueEvent,
  events: VenueEvent[],
  excludeEventId?: string
): boolean {
  const requested = parseTimeRange(candidate.time);
  if (!requested) return false;

  const venue = candidate.venue.trim().toLocaleLowerCase();
  return !events.some((event) => {
    if (
      event.id === excludeEventId ||
      event.date !== candidate.date ||
      event.venue.trim().toLocaleLowerCase() !== venue ||
      !['PENDING', 'APPROVED', 'Pending', 'Approved'].includes(event.status)
    ) {
      return false;
    }

    const existing = parseTimeRange(event.time);
    return Boolean(existing && requested.start < existing.end && existing.start < requested.end);
  });
}
