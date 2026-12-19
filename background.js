import { languageOf, translator } from './i18n.js';

// Shows a notification when the timer ends, even if no TellyTab page is open.
chrome.alarms.onAlarm.addListener(async (alarm) => {
  if (alarm.name !== 'timer') return;
  const { timer, settings } = await chrome.storage.local.get(['timer', 'settings']);
  if (!timer?.endsAt) return;
  const t = translator(languageOf(settings));
  await chrome.storage.local.set({ timer: { minutes: timer.minutes, done: true } });
  await chrome.notifications.create('timer', {
    type: 'basic',
    iconUrl: 'icons/128.png',
    title: t("Time's up"),
    message: t('Your {n}-minute timer has finished.', { n: timer.minutes }),
  });
});
