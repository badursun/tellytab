# TellyTab: Smart TV tarzı Chrome yeni sekme sayfası

Chrome'un yeni sekmesini sıvı cam widget'lı, kişisel bir giriş ekranına çeviren ücretsiz eklenti. Hesap yok, takip yok.

[English](README.md)

![TellyTab Chrome yeni sekme eklentisi: saat, hava durumu, takvim, yapılacaklar, zamanlayıcı ve yer imleri](docs/screenshot.png)

## Özellikler

- Dönen rakamlı saat, hava durumu, takvim, yapılacaklar ve zamanlayıcı
- Kare kartlı yer imleri, sürükleyerek sıralama
- Her sekmede rastgele manzara fotoğrafı
- Arkasındaki fotoğrafı büken animasyonlu sıvı cam
- TV kumandası gibi ok tuşlarıyla gezinme, `/` ile arama
- Türkçe ve İngilizce, 12/24 saat, °C/°F

## Kurulum

1. [ZIP'i indir](https://github.com/badursun/tellytab/archive/refs/heads/main.zip) ve kalıcı bir klasöre aç.
2. `chrome://extensions` sayfasında **Geliştirici modu**nu aç.
3. **Paketlenmemiş öğe yükle** ile klasörü seç.

Tarayıcı açılışında da görünsün istersen `chrome://settings/onStartup` içinde **Yeni Sekme sayfasını aç**'ı seç.

## Gizlilik

Kayıtların kendi bilgisayarında kalır. Fotoğraflar picsum.photos'tan, şehir seçersen hava durumu open-meteo.com'dan gelir.
Eklentiyi kaldırmak ya da klasörünü taşımak kayıtları kaybettirir; önce **Ayarlar > Yedeği indir**.

## Lisans

[MIT](LICENSE). Saat yazı tipi [Unbounded](fonts/OFL.txt) (SIL OFL). Fotoğrafların hakları Unsplash fotoğrafçılarına aittir.
