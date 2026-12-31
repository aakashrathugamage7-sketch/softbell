import { DEFAULTS, MIN_GAP, MAX_GAP, nextBell, timeInWords, fitsClock } from './time.js';

const $ = (id) => document.getElementById(id);
let s = await chrome.storage.local.get(DEFAULTS);

function save(change) {
  Object.assign(s, change);
  chrome.storage.local.set(change);
  render();
}

function render() {
  const now = Date.now();
  document.body.classList.toggle('on', s.on);
  $('on').checked = s.on;
  $('power-label').textContent = s.on ? 'On' : 'Off';
  $('now-words').textContent = timeInWords(new Date(now));

  if (s.on) {
    const next = nextBell(s, now);
    const left = Math.ceil((next - now) / 60000);
    const clock = new Date(next).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });
    setText('lead', "Next, you'll hear");
    setText('words', timeInWords(new Date(next)));
    setText('meta', left <= 1 ? `At ${clock}, in under a minute` : `At ${clock}, in ${left} minutes`);
  } else {
    setText('lead', 'The bell is');
    setText('words', 'resting');
    setText('meta', 'Switch it on when you want to focus');
  }

  if (document.activeElement !== $('interval')) $('interval').value = s.interval;
  for (const chip of $('chips').children) chip.setAttribute('aria-pressed', Number(chip.dataset.gap) === s.interval);

  for (const id of ['bellVolume', 'voiceVolume']) {
    $(id).value = s[id];
    $(id).style.setProperty('--fill', `${s[id] * 100}%`);
    $(id + '-out').textContent = `${Math.round(s[id] * 100)}%`;
  }
  $('voiceOn').checked = s.voiceOn;
  $('voice-options').classList.toggle('dim', !s.voiceOn);
  $('onClock').checked = s.onClock;
  setText('clock-note', !s.onClock ? 'Counts from when you switch the bell on.'
    : fitsClock(s.interval) ? `Rings at tidy times, like ${examples()}.`
    : `${s.interval} minutes doesn't divide evenly into a day, so this gap counts from when you switch on.`);
}

// Avoid re-announcing unchanged text to screen readers every second.
function setText(id, text) {
  if ($(id).textContent !== text) $(id).textContent = text;
}

function examples() {
  const start = new Date(2025, 0, 1, 9);
  return [0, 1, 2].map((i) => {
    const d = new Date(start.getTime() + i * s.interval * 60000);
    return `${d.getHours() % 12 || 12}:${String(d.getMinutes()).padStart(2, '0')}`;
  }).join(', ');
}

function setGap(value) {
  const interval = Math.min(MAX_GAP, Math.max(MIN_GAP, Math.round(Number(value)) || s.interval));
  if (interval !== s.interval) save({ interval, anchor: Date.now() });
  $('interval').value = s.interval;
}

$('on').onchange = (e) => save({ on: e.target.checked, anchor: Date.now() });
$('interval').onchange = (e) => setGap(e.target.value);
$('interval').onkeydown = (e) => { if (e.key === 'Enter') e.target.blur(); };
$('less').onclick = () => setGap((Math.ceil(s.interval / 5) - 1) * 5 || MIN_GAP);
$('more').onclick = () => setGap((Math.floor(s.interval / 5) + 1) * 5);
$('chips').onclick = (e) => { if (e.target.dataset.gap) setGap(e.target.dataset.gap); };

for (const id of ['bellVolume', 'voiceVolume']) $(id).oninput = (e) => save({ [id]: Number(e.target.value) });
$('voiceOn').onchange = (e) => save({ voiceOn: e.target.checked });
$('voiceName').onchange = (e) => save({ voiceName: e.target.value });
$('onClock').onchange = (e) => save({ onClock: e.target.checked, anchor: Date.now() });

const ringButtons = document.querySelectorAll('[data-ring]');
for (const button of ringButtons) {
  button.onclick = async () => {
    ringButtons.forEach((b) => { b.disabled = true; });
    try { await chrome.runtime.sendMessage({ to: 'background' }); }
    finally { ringButtons.forEach((b) => { b.disabled = false; }); }
  };
}

$('theme').onclick = () => {
  const root = document.documentElement;
  root.dataset.theme = root.dataset.theme === 'dark' ? 'light' : 'dark';
  localStorage.setItem('theme', root.dataset.theme);
};

const tabs = [$('tab-bell'), $('tab-sound')];
function openTab(tab) {
  for (const t of tabs) {
    t.setAttribute('aria-selected', t === tab);
    t.tabIndex = t === tab ? 0 : -1;
    $(t.getAttribute('aria-controls')).hidden = t !== tab;
  }
}
for (const t of tabs) {
  t.onclick = () => openTab(t);
  t.onkeydown = (e) => {
    if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return;
    const other = tabs.find((x) => x !== t);
    openTab(other);
    other.focus();
  };
}

chrome.storage.onChanged.addListener(async () => {
  s = await chrome.storage.local.get(DEFAULTS);
  render();
});

render();
setInterval(render, 1000);

const voices = await chrome.tts.getVoices();
for (const v of voices.filter((v) => /^en/i.test(v.lang || ''))) {
  $('voiceName').add(new Option(v.voiceName.replace(/^(Microsoft|Google) /, ''), v.voiceName));
}
$('voiceName').value = s.voiceName;
if ($('voiceName').selectedIndex < 0) $('voiceName').value = '';
