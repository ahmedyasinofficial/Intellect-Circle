const timezone = 'Asia/Karachi';

export function sessionStart(session) {
  const scheduled = session.scheduledAt || session.scheduled_at;
  if (scheduled) return Date.parse(scheduled);
  if (!session.date) return NaN;

  const day = new Date(session.date + ' UTC');
  if (!Number.isFinite(day.valueOf())) return NaN;
  const time = /^(\d{1,2}):(\d{2})(?:\s*(AM|PM))?/i.exec(session.time || '');
  if (!time) return NaN;

  const [, hours, minutes, period] = time;
  const hour = period ? Number(hours) % 12 + (period.toUpperCase() === 'PM' ? 12 : 0) : Number(hours);
  if (hour > 23 || Number(minutes) > 59) return NaN;
  return Date.parse(`${day.toISOString().slice(0, 10)}T${String(hour).padStart(2, '0')}:${minutes}:00+05:00`);
}

export function isUpcomingSession(session, now = Date.now()) {
  return (!session.status ? session.isUpcoming !== false : session.status === 'upcoming') &&
    sessionStart(session) > now;
}

export function sortPublicSessions(sessions, now = Date.now()) {
  const scheduled = sessions.filter(session => Number.isFinite(sessionStart(session)));
  const upcoming = scheduled.filter(session => isUpcomingSession(session, now))
    .sort((first, second) => sessionStart(first) - sessionStart(second));
  const archive = scheduled.filter(session => !isUpcomingSession(session, now))
    .sort((first, second) => sessionStart(second) - sessionStart(first));
  const undatedArchive = sessions.filter(session =>
    !Number.isFinite(sessionStart(session)) && (session.isUpcoming === false || ['completed', 'cancelled'].includes(session.status))
  );
  return { upcoming, archive: [...archive, ...undatedArchive] };
}

export function sessionDisplayDate(scheduledAt, options = {}) {
  return new Date(scheduledAt).toLocaleDateString('en-US', {
    year: 'numeric', month: 'long', day: 'numeric', ...options, timeZone: timezone
  });
}


export function scheduledSessionTime(scheduledAt) {
  const time = new Intl.DateTimeFormat('en-GB', {
    timeZone: timezone, hour: '2-digit', minute: '2-digit', hourCycle: 'h23'
  }).format(new Date(scheduledAt));
  return `${time} PKT`;
}

export function sessionInputValue(scheduledAt) {
  const local = new Date(scheduledAt).valueOf() + 5 * 60 * 60 * 1000;
  return Number.isFinite(local) ? new Date(local).toISOString().slice(0, 16) : '';
}
