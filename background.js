// Zamanlayıcı bittiğinde, Ana Ekran sekmesi kapalı olsa bile bildirim gösterir.
chrome.alarms.onAlarm.addListener(async (alarm) => {
  if (alarm.name !== 'timer') return;
  const { timer } = await chrome.storage.local.get('timer');
  if (!timer?.endsAt) return;
  await chrome.storage.local.set({ timer: { minutes: timer.minutes, done: true } });
  await chrome.notifications.create('timer', {
    type: 'basic',
    iconUrl: 'icons/128.png',
    title: 'Süre doldu',
    message: `${timer.minutes} dakikalık zamanlayıcı bitti.`,
  });
});
