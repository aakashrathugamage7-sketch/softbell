const bell = document.getElementById('bell');
const VOICE_DELAY = 1900;

chrome.runtime.onMessage.addListener((msg, _sender, reply) => {
  if (msg.to !== 'player') return;
  bell.volume = msg.volume;
  bell.currentTime = 0;
  bell.play().then(
    () => setTimeout(() => reply({ ok: true }), VOICE_DELAY),
    (e) => reply({ ok: false, error: String(e) })
  );
  return true;
});
