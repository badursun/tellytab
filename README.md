# Ana Ekran

Chrome'un yeni sekme sayfasının yerine geçen, Smart TV tarzı kişisel giriş sayfası.
Derleme adımı ve bağımlılık yok.

![Ana Ekran](docs/ekran.png)

Saat, hava durumu, takvim, yapılacaklar, zamanlayıcı, yer imleri, rastgele manzara fotoğrafları
ve sıvı cam efekti. Ok tuşlarıyla gezilir, `/` aramayı açar.

## Kurulum

1. Bu repoyu klonla ya da ZIP olarak indirip kalıcı bir klasöre aç.
2. `chrome://extensions` aç, sağ üstten **Geliştirici modu**nu aç.
3. **Paketlenmemiş öğe yükle** ile bu klasörü seç.
4. `chrome://settings/onStartup` içinde **Yeni Sekme sayfasını aç** seçili olsun.

Kod değişince `chrome://extensions` sayfasında eklentinin yenile düğmesine bas.
Klasörü taşıma: eklenti kimliği yoldan üretilir, taşınınca kayıtlı veriler görünmez.

## Veri

Her şey `chrome.storage.local` içinde, bu bilgisayarda. Eklentiyi kaldırmak verileri siler;
önce Ayarlar > Yedeği indir. Dışarı giden istekler: arka plan fotoğrafları (picsum.photos,
Ayarlar'dan kapatılabilir) ve şehir seçilirse hava durumu (open-meteo.com). Fotoğraf listesi `photos.js` içinde.

## Kaynaklar

Fotoğraflar: Unsplash fotoğrafçıları, picsum.photos üzerinden.
Saat yazı tipi: Unbounded (SIL OFL, `fonts/OFL.txt`), yalnızca rakamlar.
