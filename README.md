# Piksel Arena

Üniversite düzeyinde dijital görüntü işleme dersi için Türkçe, 26 görsellik bir tahmin oyunu. Next.js App Router, TypeScript, Tailwind CSS ve OpenCV.js kullanır. Oyun sunucusu Next.js API yollarında çalışır.

## Yerel kurulum

Node.js 22.12+ veya 24 ile proje klasöründe çalıştırın.

```sh
npm ci
npm run dev -- --hostname 0.0.0.0
```

Bilgisayarda http://localhost:3000 adresini açın. Telefonla QR katılımı için oyun sahibi de siteyi bilgisayarın yerel ağ IP adresiyle açmalıdır. İki cihaz aynı ağa bağlı olmalı ve sunucu portuna erişebilmelidir. Tek oyuncu hemen başlar. Çok oyunculu oyunda sahibi oda kurar, katılımcılar altı haneli PIN veya QR koduyla takma ad girer.

Supabase ayarlanmamışsa odalar yerel Node.js işleminin belleğinde tutulur ve işlem yeniden başlatıldığında silinir. Bu kipte istemciler 1,7 saniyede bir durum alır. Herkes aynı sunucuya bağlanmalıdır.

## Supabase ile çalıştırma

1. Supabase SQL Editor içinde `supabase/schema.sql` dosyasını çalıştırın.
2. `.env.example` dosyasını `.env.local` adıyla kopyalayın. Projenin URL’sini, anonim istemci anahtarını ve sunucuya özel service-role anahtarını girin.
3. Sunucuyu yeniden başlatın. Realtime değişiklikleri yalnızca PIN ve sürüm içeren `game_ticks` tablosundan dinlenir. Oda verileri istemci rollerine kapalıdır. Realtime bağlantısı kesilirse düzenli durum sorguları devam eder.

## Tur ve senkronizasyon

Dört kategori 6 Manifest üyesi, 6 Pokémon, 8 futbolcu ve 6 film yıldızı içerir. Sunucu oda kurulurken soru ve seçenek sıralarını Fisher–Yates ile karıştırır. Yarışma turlarında ilk görsel için 2,5 saniyelik yükleme arası vardır. Ardından 10 saniyelik sayaç başlar ve her 2 saniyede yeni bir aşama açılır. Doğru yanıt, sunucuya ulaştığı anda kalan saniyenin 10 katı puan getirir. Sayaç 10 gösterirken 100 puan, 9 gösterirken 90 puan kazanılır. Tek oyunculu modda tur 30 saniye, aşama 6 saniyedir ve doğru tahmin aşamaya göre 1000, 800, 600, 400 veya 200 puan getirir. Yanlış veya süresi geçmiş yanıt puan getirmez. Tüm oyuncular yanıt verdiğinde sonuç erken açılır.

Oyun sahibi, lobi ayarlarında her kategoriden kaç görsel kullanılacağını seçer. Toplam 15 olmalıdır. Varsayılan dağılım sırasıyla 4 Manifest, 4 Pokémon, 4 futbolcu ve 3 film yıldızıdır. Sunucu görselleri seçilen kategorilerden rastgele ve tekrarsız çeker. Tek oyunculu oyun 26 görselin tamamını kullanır.

İstemci saat farkını sunucunun gönderdiği zamanla düzeltir. Sunucu her yanıtta süreyi ve aşamayı tekrar hesaplar. Sürüm denetimli güncelleme eşzamanlı yanıtların birbirini ezmesini engeller. Oyun sahibi sonuçtan sonraki tura ilerler. Son sorudan sonra podyum gösterilir. Geçici katılımcı kimliği odaya özel HttpOnly çerezindedir. Sayfa yenilendiğinde korunur. Lobi listesi odaya katılanları gösterir.

## Görseller ve algoritmalar

`core/dataset.ts` içindeki soru tanımlarına karşılık gelen PNG dosyaları `assets/` klasöründedir. Soru bankası altı ayrı Manifest portresi, altı resmî Pokémon çizimi, sekiz futbolcu ve altı film yıldızı fotoğrafı içerir. Dosya bazında atıf ve lisanslar [görsel kaynakçasında](./GÖRSEL-KAYNAKLARI.md) bulunur. Görselleri değiştirmek için aynı dosya adlarını kullanın veya tanımları güncelleyin. Pokémon PNG’lerinde şeffaf arka plan kullanın. Nihai görselleri makul çözünürlükte hazırlayın. Aşama görselleri derlemede WebP olarak hazırlanır. Yarışmada telefon ilk aşamayı hazırlık sırasında indirir ve sayaç başlayınca gösterir. Oyun API’si, görsel istekleri için oda çerezine bağlı kısa ömürlü bir bilet verir. Görsel API’si bileti ve aşamanın açılma zamanını yerel olarak doğrular. Kaynak PNG’ler herkese açık klasörün dışındadır.

Görsel bileti anahtarı için sunucu varsa `GAME_MEDIA_SECRET` değerini kullanır. Bu değişken tanımlı değilse, Supabase yapılandırmasındaki mevcut service-role anahtarından türetir. Supabase kullanılmayan tek süreçli VPS kurulumunda anahtar bellekte oluşturulur.

- **Gauss bulanıklaştırma** iki eksende normalize edilmiş Gauss çekirdeği uygular. Sigma ve tek sayılı çekirdek boyutu birlikte azaltılır. Laboratuvar OpenCV.js GaussianBlur kullanır.
- **Eşikleme** alfa maskesini korur ve ağırlıklı gri ton değerini eşikle karşılaştırır. Başlangıç eşiği 255 siyah silüet verir. Düşen eşik iç ayrıntıları ortaya çıkarır.
- **Pikselleştirme** görüntüyü en-boy oranını koruyarak alan ağırlıklı ortalamayla küçültür, sonra en yakın komşuyla büyütür.
- **Film yıldızlarında tuz-biber gürültüsü** ilk dört aşamada pikselleri sırasıyla %97, %84, %60 ve %30 olasılıkla siyaha veya beyaza çevirir. Sabit tohum sayesinde aşamalar ilerledikçe aynı desen seyrelir. Beşinci aşama orijinal portredir. Laboratuvarda ayrıca Box–Muller dönüşümüyle Gauss gürültüsü denenebilir.

Her aşama özgün görüntüden hesaplanır. Beşinci aşamada orijinal görüntü gösterilir. `/lab` yüklenen görselleri tarayıcıda işler. Karşılaştırmalar en uzun kenarı 400 piksel olan çalışma görüntüsü üzerinde yapılır. Histogram 32 parlaklık aralığı, MSE üç RGB kanalının ortalama kare hatası, PSNR ise 10 log₁₀(255²/MSE) kullanır. SSIM tüm görüntü üzerinde parlaklık ortalamaları, varyans ve kovaryansla hesaplanır. Tam şeffaf kaynak pikselleri ölçümlere girmez.

## Kaynak düzeni

| Konum                        | Sorumluluk                                             |
| ---------------------------- | ------------------------------------------------------ |
| core/game.ts                 | Tur durumları, saat, puanlama ve oyuncuya özel görünüm |
| core/dip.ts, core/metrics.ts | Görüntü operatörleri ve ölçümler                       |
| server/store.ts              | PostgreSQL ve yerel oda deposu                         |
| app/api                      | Oyun komutları ve aşama görüntüsü                      |
| components/Room.tsx          | Lobi, oyuncu, oyun sahibi ve sonuç ekranları           |
| app/lab                      | Etkileşimli laboratuvar                                |
| scripts/art.mjs              | Oyun salonunun piksel çizimleri                        |

## Test, GitHub ve Vercel

```sh
npm test
npm run build
npm start
```

Çalışan yerel sunucuda `node scripts/sync-test.mjs` komutu iki oyuncunun katılımını, eşzamanlı yanıtları ve sonuçları uçtan uca sınar. Varsayılan hedef http://localhost:3000 adresidir.

Kaynak kodu [blackmons5/dip-project](https://github.com/blackmons5/dip-project) deposundan klonlayabilirsiniz. Vercel üzerinde depoyu içe aktarın ve Next.js önayarını seçin. Üç Supabase değişkenini hedef Vercel ortamına ekleyin ve yeniden dağıtın. GitHub olmadan önizleme almak için proje kökünde `vercel deploy` çalıştırılabilir. Çok oyunculu odalar Vercel üzerinde Supabase gerektirir. Tek oyuncu (/tek-oyuncu), görsel test modu (/test) ve laboratuvar bağımsız çalışır. Test modunda her görselin beş aşaması elle seçilebilir. Tek oyuncu puanı sayfa yenilendiğinde sıfırlanır.

Üst menüdeki dil seçimi arayüzü Türkçe veya İngilizce gösterir. Tercih tarayıcıda saklanır. Pokémon sorularında proje sahibinin sağladığı orijinal fon kullanılır. Eşikleme yalnızca karaktere uygulanır.
