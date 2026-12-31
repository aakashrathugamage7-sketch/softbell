// Shared by the popup and the background worker.

export const DEFAULTS = {
  on: false,
  interval: 15,       // minutes between bells
  onClock: true,      // true: :00 :15 :30 :45, false: counted from switching on
  anchor: 0,          // when the bell was switched on or the gap last changed
  bellVolume: 0.5,
  voiceOn: true,
  voiceVolume: 0.8,
  voiceName: ''
};

export const MIN_GAP = 1;
export const MAX_GAP = 240;
const MINUTE = 60000;

const ONES = ['', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten',
  'eleven', 'twelve', 'thirteen', 'fourteen', 'fifteen', 'sixteen', 'seventeen', 'eighteen', 'nineteen'];
const TENS = ['', '', 'twenty', 'thirty', 'forty', 'fifty'];

export function timeInWords(date) {
  const h = ONES[date.getHours() % 12 || 12];
  const m = date.getMinutes();
  if (m === 0) return `${h} o'clock`;
  if (m < 10) return `${h} oh ${ONES[m]}`;
  if (m < 20) return `${h} ${ONES[m]}`;
  return `${h} ${TENS[Math.floor(m / 10)]}${m % 10 ? '-' + ONES[m % 10] : ''}`;
}

// A gap can only sit on fixed clock times if it divides evenly into a day.
export const fitsClock = (interval) => 1440 % interval === 0;

// The first bell strictly after `after` (ms), returned in ms.
export function nextBell({ interval, onClock, anchor }, after) {
  if (onClock && fitsClock(interval)) {
    const d = new Date(after);
    const minutes = d.getHours() * 60 + d.getMinutes();
    d.setHours(0, (Math.floor(minutes / interval) + 1) * interval, 0, 0);
    return d.getTime();
  }
  const gap = interval * MINUTE;
  const start = anchor || after;
  return start + (Math.floor(Math.max(0, after - start) / gap) + 1) * gap;
}
