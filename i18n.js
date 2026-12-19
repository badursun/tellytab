// The English text is the key; a missing translation falls back to English.
const TR = {
  'Search the web': "Web'de ara",
  'New photo': 'Başka fotoğraf',
  'Settings': 'Ayarlar',
  'Widgets': "Widget'lar",
  'Weather': 'Hava durumu',
  'Calendar': 'Takvim',
  'To-do': 'Yapılacaklar',
  'Timer': 'Zamanlayıcı',
  'Previous month': 'Önceki ay',
  'Next month': 'Sonraki ay',
  'Add a task': 'Yeni iş ekle',
  'New task': 'Yeni iş',
  'Add task': 'İşi ekle',
  'Reset': 'Sıfırla',
  'Bookmarks': 'Yer imleri',
  'Select to edit. Drag or press Shift + arrow keys to move.': 'Düzenlemek için seç, taşımak için sürükle ya da Shift + ok tuşlarını kullan.',
  'Edit': 'Düzenle',
  'Done': 'Bitti',
  'Photo:': 'Fotoğraf:',
  'Made by': 'Yapan:',
  'Address': 'Adres',
  'example.com': 'ornek.com',
  'Name': 'Ad',
  'Taken from the address if left empty': 'Boş bırakırsan adresten alınır',
  'Delete': 'Sil',
  'Cancel': 'Vazgeç',
  'Save': 'Kaydet',
  'Your name': 'Adın',
  'Shown in the greeting': 'Selamlamada görünür',
  'Weather city': 'Hava durumu şehri',
  'Find a city': 'Şehir ara',
  'Search': 'Ara',
  'Language': 'Dil',
  'Automatic': 'Otomatik',
  'Clock': 'Saat',
  '24-hour': '24 saat',
  '12-hour': '12 saat',
  'Temperature': 'Sıcaklık',
  'Background': 'Arka plan',
  'Random photos': 'Rastgele fotoğraf',
  'Drawn landscape': 'Çizim manzara',
  'Visible widgets': "Görünen widget'lar",
  'Photos are downloaded from picsum.photos. City searches and the chosen location are sent to open-meteo.com for the weather. Everything else stays on this computer.': "Fotoğraflar picsum.photos'tan indirilir. Hava durumu için şehir araman ve konumu open-meteo.com'a gönderilir. Diğer her şey bu bilgisayarda kalır.",
  'Download backup': 'Yedeği indir',
  'Restore backup': 'Yedekten yükle',
  'Close': 'Kapat',
  'Undo': 'Geri al',
  'Good night': 'İyi geceler',
  'Good morning': 'Günaydın',
  'Good afternoon': 'İyi günler',
  'Good evening': 'İyi akşamlar',
  'Clear': 'Açık',
  'Mostly clear': 'Az bulutlu',
  'Partly cloudy': 'Parçalı bulutlu',
  'Overcast': 'Kapalı',
  'Foggy': 'Sisli',
  'Drizzle': 'Çisenti',
  'Rain': 'Yağmurlu',
  'Snow': 'Karlı',
  'Showers': 'Sağanak',
  'Snow showers': 'Kar sağanağı',
  'Thunderstorm': 'Gök gürültülü',
  'Unknown': 'Bilinmiyor',
  'Choose city': 'Şehir seç',
  'Choose your city to see the forecast.': 'Tahmini görmek için şehrini seç.',
  'Could not load the weather. Check your internet connection.': 'Hava durumu alınamadı. İnternet bağlantını kontrol et.',
  'Loading {city}': '{city} için yükleniyor',
  'Try again': 'Yeniden dene',
  'Feels like {temp}': 'Hissedilen {temp}',
  '{city} (as of {time})': '{city} ({time} verisi)',
  'Delete: {name}': 'Sil: {name}',
  'Task deleted': 'İş silindi',
  'Nothing to do.': 'Bekleyen iş yok.',
  'Pause': 'Duraklat',
  'Start again': 'Yeniden başlat',
  'Resume': 'Devam et',
  'Start': 'Başlat',
  '{n} min': '{n} dk',
  'Add bookmark': 'Yer imi ekle',
  'Edit bookmark': 'Yer imini düzenle',
  'Enter a valid web address, such as example.com.': 'Geçerli bir web adresi yaz, örneğin ornek.com.',
  '{name} deleted': '{name} silindi',
  'Searching': 'Aranıyor',
  'No results. Check the spelling or try a larger place nearby.': 'Sonuç yok. Yazımı kontrol et ya da daha büyük bir yer dene.',
  '{city} selected.': '{city} seçildi.',
  'City search failed. Check your internet connection and try again.': 'Şehir aranamadı. İnternet bağlantını kontrol edip yeniden dene.',
  'This file is not a TellyTab backup. Your current data was not changed.': 'Bu dosya bir TellyTab yedeği değil. Mevcut verilerin değişmedi.',
  "Time's up": 'Süre doldu',
  'Your {n}-minute timer has finished.': '{n} dakikalık zamanlayıcı bitti.',
};

// US conventions need both an en-US browser and an American time zone,
// because many people elsewhere also run Chrome in US English.
export const isUS = navigator.language === 'en-US'
  && /^(America|US)\/|^Pacific\/Honolulu$/.test(Intl.DateTimeFormat().resolvedOptions().timeZone);

export const languageOf = (settings) => settings?.language ?? (navigator.language.startsWith('tr') ? 'tr' : 'en');

export function translator(lang) {
  return (text, values = {}) => ((lang === 'tr' && TR[text]) || text).replace(/\{(\w+)\}/g, (_, key) => values[key]);
}

// Translates the static page: text nodes and the attributes people read or hear.
export function localize(root, t) {
  const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
  while (walker.nextNode()) {
    const node = walker.currentNode;
    const text = node.data.trim();
    if (text) node.data = node.data.replace(text, () => t(text));
  }
  for (const node of root.querySelectorAll('[placeholder], [aria-label], [title]')) {
    for (const name of ['placeholder', 'aria-label', 'title']) {
      if (node.hasAttribute(name)) node.setAttribute(name, t(node.getAttribute(name)));
    }
  }
}
