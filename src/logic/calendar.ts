// calendar.ts
// "Add to calendar" for a plan, so it shows up next to the rest of your life.
// Google Calendar: opens a ready-filled event in the browser or app.
// Apple Calendar (and Outlook): downloads a small .ics file that the phone
// offers to add to your calendar.

import { Linking, Platform } from 'react-native';

import { Plan } from './plans';

const HOUR = 60 * 60 * 1000;

function stamp(time: number): string {
  return new Date(time).toISOString().replace(/[-:]/g, '').replace(/\.\d{3}/, '');
}

function day(time: number): string {
  const d = new Date(time);
  return `${d.getFullYear()}${String(d.getMonth() + 1).padStart(2, '0')}${String(d.getDate()).padStart(2, '0')}`;
}

// Start and end of the event, in calendar format.
function span(plan: Plan): [string, string] {
  const start = plan.when ?? Date.now() + 24 * HOUR;
  if (plan.allDay || plan.when == null) return [day(start), day(start + 24 * HOUR)];
  return [stamp(start), stamp(start + HOUR)];
}

const NOTE = 'Added by Poga, your AI friend and journal.';

export function openGoogleCalendar(plan: Plan) {
  const [start, end] = span(plan);
  const url =
    'https://calendar.google.com/calendar/render?action=TEMPLATE' +
    `&text=${encodeURIComponent(plan.title)}&dates=${start}/${end}&details=${encodeURIComponent(NOTE)}`;
  Linking.openURL(url).catch(() => {});
}

function icsText(plan: Plan): string {
  const [start, end] = span(plan);
  const allDay = start.length === 8;
  const esc = (s: string) => s.replace(/([,;\\])/g, '\\$1');
  return [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//Poga//EN',
    'BEGIN:VEVENT',
    `UID:${plan.id}@poga`,
    `DTSTAMP:${stamp(Date.now())}`,
    allDay ? `DTSTART;VALUE=DATE:${start}` : `DTSTART:${start}`,
    allDay ? `DTEND;VALUE=DATE:${end}` : `DTEND:${end}`,
    `SUMMARY:${esc(plan.title)}`,
    `DESCRIPTION:${esc(NOTE)}`,
    'BEGIN:VALARM',
    'TRIGGER:-PT1H',
    'ACTION:DISPLAY',
    `DESCRIPTION:${esc(plan.title)}`,
    'END:VALARM',
    'END:VEVENT',
    'END:VCALENDAR',
  ].join('\r\n');
}

// Only works in a browser for now (that's where the website runs).
export const canDownloadIcs = Platform.OS === 'web';

export function downloadIcs(plan: Plan) {
  if (!canDownloadIcs || typeof document === 'undefined') return;
  const blob = new Blob([icsText(plan)], { type: 'text/calendar;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `${plan.title.replace(/[^\w ]+/g, '').trim() || 'plan'}.ics`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 5000);
}
