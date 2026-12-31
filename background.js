import { DEFAULTS, nextBell, timeInWords } from './time.js';

const ALARM = 'bell';
const TOO_LATE = 60000; // after sleep, skip a missed bell instead of saying an old time

const load = () => chrome.storage.local.get(DEFAULTS);

async function refresh(after = Date.now()) {
  const s = await load();
  const look = s.on ? 'on' : 'off';
  chrome.action.setIcon({ path: { 16: `icons/${look}-16.png`, 32: `icons/${look}-32.png`, 48: `icons/${look}-48.png` } });
  chrome.action.setTitle({ title: `Softbell: ${look}` });
  if (s.on) await chrome.alarms.create(ALARM, { when: nextBell(s, after) });
  else await chrome.alarms.clear(ALARM);
}

let opening = null;
async function ensurePlayer() {
  if (await chrome.offscreen.hasDocument()) return;
  opening ??= chrome.offscreen.createDocument({
    url: 'player.html',
    reasons: ['AUDIO_PLAYBACK'],
    justification: 'Play the bell sound'
  }).finally(() => { opening = null; });
  await opening;
}

async function ring(when) {
  const s = await load();
  chrome.tts.stop();
  if (s.bellVolume > 0) {
    try {
      await ensurePlayer();
      // Resolves once the bell has softened enough for the voice to come in.
      await chrome.runtime.sendMessage({ to: 'player', volume: s.bellVolume });
    } catch (e) {
      console.warn('Bell could not play', e);
    }
  }
  if (s.voiceOn && s.voiceVolume > 0) speak(timeInWords(new Date(when)), s);
}

function speak(text, s, useChosen = true) {
  const options = { rate: 0.88, volume: s.voiceVolume };
  if (useChosen && s.voiceName) options.voiceName = s.voiceName;
  else options.lang = 'en-US';
  chrome.tts.speak(text, options, () => {
    const err = chrome.runtime.lastError;
    if (err) console.warn('Voice could not play', err.message);
    // The chosen voice may have been uninstalled.
    if (err && useChosen && s.voiceName) speak(text, s, false);
  });
}

chrome.alarms.onAlarm.addListener(async (alarm) => {
  if (alarm.name !== ALARM) return;
  const now = Date.now();
  await refresh(Math.max(now, alarm.scheduledTime));
  if (now - alarm.scheduledTime < TOO_LATE) await ring(alarm.scheduledTime);
});

chrome.storage.onChanged.addListener((changes) => {
  if (changes.on || changes.interval || changes.onClock || changes.anchor) refresh();
});

chrome.commands.onCommand.addListener(async (command) => {
  if (command !== 'toggle-bell') return;
  const { on } = await load();
  await chrome.storage.local.set({ on: !on, anchor: Date.now() });
});

chrome.runtime.onMessage.addListener((msg, _sender, reply) => {
  if (msg.to !== 'background') return;
  ring(Date.now()).then(() => reply(true));
  return true;
});

chrome.runtime.onInstalled.addListener(() => refresh());
chrome.runtime.onStartup.addListener(() => refresh());
