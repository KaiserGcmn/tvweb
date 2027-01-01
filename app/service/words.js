/* The app's texts in other languages. In src/ and home.html a text stands as __T("..."); the service puts the words of the chosen
 * language in its place before it gives the script or the page out, so that nothing has to be looked up in the pages. */
'use strict';
var tr = {
  // the bar and its menu
  'Featured': 'Öne çıkanlar', 'Most visited': 'En çok girilenler', 'Bookmarks': 'Yer imleri', 'Open Tabs': 'Açık sekmeler', 'History': 'Geçmiş', 'Settings': 'Ayarlar',
  'Desktop View': 'Masaüstü görünümü', 'Page fixes': 'Sayfa düzeltmeleri', 'Pointer': 'İmleç', 'Exit full screen': 'Tam ekrandan çık', 'Full-screen video': 'Videoyu tam ekran yap', 'Report a problem': 'Sorun bildir',
  'Back': 'Geri', 'Forward': 'İleri', 'Start page': 'Başlangıç sayfası', 'Reload': 'Yenile', 'Bookmark': 'Yer imi ekle', 'Remove bookmark': 'Yer imini kaldır', 'Zoom in': 'Yakınlaştır', 'Zoom out': 'Uzaklaştır', 'Menu': 'Menü', 'Exit': 'Çıkış',
  'New tab': 'Yeni sekme', 'Close tab': 'Sekmeyi kapat', 'Secret tab: not kept in the history': 'Gizli sekme: geçmişe kaydedilmez', 'Enter URL or keyword': 'Adres veya aranacak kelime',
  'Ad blocking': 'Reklam engelleme', 'Ad blocking is off here': 'Bu sitede reklam engelleme kapalı', 'Ad blocking: ': 'Reklam engelleme: bu sayfada ', ' stopped on this page': ' reklam durduruldu',
  'Eight tabs are open. Close one first.': 'Sekiz sekme açık. Önce birini kapat.', 'Open a site first, then the star keeps it in Bookmarks.': 'Önce bir site aç, sonra yıldız onu yer imlerine ekler.',
  'The size belongs to the sites. Settings has the one for all of them.': 'Boyut siteler içindir. Hepsi için olanı Ayarlar\'da.', 'Collecting what the page says\u2026': 'Sayfanın bilgileri toplanıyor…',
  'The report has gone to your computer.': 'Rapor bilgisayarına gönderildi.', 'Your computer did not answer. It has to be on, with the update program running.': 'Bilgisayarın cevap vermedi. Açık olmalı ve güncelleme programı çalışmalı.',
  // on pages and films
  'Arrows move the pointer \u00b7 OK clicks \u00b7 Hold OK for the address \u00b7 CH \u25b2\u25bc scrolls': 'Oklar imleci oynatır · OK tıklar · Adres için OK\'e basılı tut · CH ▲▼ kaydırır',
  'Cursor on: arrows move, OK clicks': 'İmleç açık: oklar oynatır, OK tıklar', 'Cursor off: arrows go to the page': 'İmleç kapalı: oklar sayfaya gider', 'No video found on this page': 'Bu sayfada video bulunamadı',
  'This site checks for a newer browser (Cloudflare) and does not let this TV in. Back goes to the page before.': 'Bu site daha yeni bir tarayıcı istiyor (Cloudflare) ve bu TV\'yi içeri almıyor. Geri tuşu önceki sayfaya döner.',
  'Google did not take this search. That happens now and then: wait a minute, then try again. Addresses still open.': 'Google bu aramayı kabul etmedi. Arada bir olur: bir dakika bekle, sonra tekrar dene. Adres yazarsan siteler yine açılır.',
  'Try again': 'Tekrar dene', 'Search on Google\u2019s own page': 'Google\'ın kendi sayfasında ara', 'Google did not give the next page of this search. A more exact search often finds it on the first one.': 'Google bu aramanın sonraki sayfasını vermedi. Daha ayrıntılı ararsan genelde ilk sayfada çıkar.', 'Back to the results': 'Sonuçlara dön', 'Show what Google says': 'Google\'ın mesajını göster',
  'All': 'Tümü', 'Videos': 'Videolar', 'News': 'Haberler', 'Images': 'Görseller', 'More results': 'Daha fazla sonuç', 'Show Google\u2019s own page': 'Google\'ın kendi sayfasını göster',
  'Auto': 'Otomatik', 'Off': 'Kapalı', 'Live': 'Canlı', 'Quality': 'Kalite', 'Audio': 'Ses', 'Subtitles': 'Altyazı', 'Audio ': 'Ses ', 'Subtitles ': 'Altyazı ', 'Small text': 'Küçük yazı', 'Normal text': 'Normal yazı', 'Large text': 'Büyük yazı',
  // the start page
  'Version ': 'Sürüm ', ' is ready. Update now': ' hazır. Şimdi güncelle', 'The sites you open most will be here.': 'En çok açtığın siteler burada görünecek.', 'No bookmarks yet. Open a site and press the star in the bar.': 'Henüz yer imi yok. Bir site aç ve üstteki yıldıza bas.',
  'Hold OK to remove a bookmark': 'Yer imini silmek için OK\'e basılı tut', 'Hold OK to close a tab': 'Sekmeyi kapatmak için OK\'e basılı tut', 'Hold OK to remove a line': 'Satırı silmek için OK\'e basılı tut', 'Nothing here yet.': 'Henüz bir şey yok.', 'Clear history': 'Geçmişi temizle', 'Today': 'Bugün', 'Yesterday': 'Dün',
  // settings
  'Use': 'Kullan', 'Do not use': 'Kullanma', 'General': 'Genel', 'Privacy & Security': 'Gizlilik ve güvenlik', 'About': 'Hakkında',
  'Remote guide': 'Kumanda rehberi', 'Hold OK': 'OK (basılı tut)', 'Clicks or opens what the pointer or the frame is on.': 'İmlecin ya da çerçevenin üzerinde durduğu şeye tıklar veya onu açar.',
  'On a site they move the pointer: held, it gets faster, and at the edge the page scrolls. In the bar, the menus and here they go from item to item.': 'Sitede imleci oynatır: basılı tutunca hızlanır, kenara gelince sayfa kayar. Üst çubukta, menülerde ve burada öğeden öğeye geçer.',
  'Goes to the address in the bar. On the start page it removes a bookmark or a line of the history, or closes a tab.': 'Üst çubuktaki adrese gider. Başlangıç sayfasında yer imini ya da geçmiş satırını siler, sekmeyi kapatır.',
  'At the bar, once more: into the bar. Down or Back leads out again.': 'İmleç üst çubuğun altındayken bir kez daha basınca çubuğa girer. Aşağı ya da Geri ile çıkılır.',
  'Closes a menu, leaves full screen, or goes to the page before.': 'Menüyü kapatır, tam ekrandan çıkar ya da önceki sayfaya döner.', 'Scrolls the page.': 'Sayfayı kaydırır.', 'Starts and stops the film.': 'Filmi başlatır ve durdurur.',
  'The bar. On the start page: the menu.': 'Üst çubuk. Başlangıç sayfasında menü.', 'Pointer on a site on or off.': 'Sitedeki imleci açar, kapatır.', 'The page before.': 'Önceki sayfa.', 'Film on the whole screen, and back.': 'Filmi tam ekran yapar, geri küçültür.',
  'No colour keys on the remote? On many remotes the 123 key brings them to the screen. A mouse at the TV works too.': 'Kumandada renkli tuş yok mu? Birçok kumandada 123 tuşu onları ekrana getirir. TV\'ye takılan fare de çalışır.',
  'Size of pages': 'Sayfa boyutu', 'For every site that has no size of its own. The \u2212 and + in the bar are for the open site.': 'Kendi boyutu ayarlanmamış bütün siteler için. Üstteki − ve + yalnızca açık olan site içindir.',
  'Hide tabs and toolbar automatically': 'Üst çubuğu kendiliğinden gizle', 'They go away while you read down a page. To see them, move the pointer to the top of the screen or hold OK.': 'Sayfada aşağı inerken kaybolur. Görmek için imleci ekranın en üstüne götür veya OK\'e basılı tut.',
  'Google results as a large list': 'Google sonuçlarını büyük liste yap', 'Can be used with the arrows of the remote control.': 'Kumandanın oklarıyla kullanılabilir.',
  'Remote control': 'Kumanda', 'On sites the arrow keys move a pointer. In the bar, the menus and on this page a frame goes from item to item, or the pointer is used there too.': 'Sitelerde ok tuşları imleci oynatır. Üst çubukta, menülerde ve bu sayfada çerçeve öğeden öğeye geçer; istersen orada da imleç kullanılır.', 'Frame in menus, pointer on sites': 'Menülerde çerçeve, sitelerde imleç', 'Pointer everywhere': 'Her yerde imleç',
  'Speed of the pointer': 'İmleç hızı', 'Slow': 'Yavaş', 'Dark look': 'Koyu görünüm', 'For the bar, the menus, the start page and the list of Google results. Sites keep their own colours.': 'Üst çubuk, menüler, başlangıç sayfası ve Google sonuç listesi için. Sitelerin kendi renkleri değişmez.', 'Normal': 'Normal', 'Fast': 'Hızlı', 'Repairs the layout of sites that are made for newer browsers.': 'Yeni tarayıcılar için yapılmış sitelerin görünümünü onarır.',
  'Ad and pop-up blocker': 'Reklam ve açılır pencere engelleyici', 'The shield in the bar switches it for the open site only.': 'Üstteki kalkan yalnızca açık olan site için açıp kapatır.',
  'Opened pages and most visited sites. Bookmarks stay.': 'Açılan sayfalar ve en çok girilen siteler silinir. Yer imleri kalır.', 'The history is empty now.': 'Geçmiş temizlendi.',
  'Last pages on the TV\u2019s home screen': 'Son sayfaları TV\'nin ana ekranında göster', 'Pictures above the icon of TV Web, searches too. Pages of secret tabs are never among them. A change can take ten minutes.': 'TV Web simgesinin üstünde resimlerle görünür, aramalar da. Gizli sekmedeki sayfalar hiç gösterilmez. Değişiklik on dakika sürebilir.', 'Opened last': 'Son açılanlar', 'This TV cannot draw the globe. Choose a country from the list on the right.': 'Bu TV dünyayı çizemiyor. Ülkeyi sağdaki listeden seç.',
  'Clear cookies and stored pages': 'Çerezleri ve kayıtlı sayfaları temizle', 'Signs you out of all sites.': 'Bütün sitelerdeki oturumların kapanır.', 'Cookies and stored pages are gone.': 'Çerezler ve kayıtlı sayfalar silindi.', 'Clear cookies': 'Çerezleri temizle',
  'Update': 'Güncelleme', 'Looks for a newer version on GitHub and on the computer in your home network.': 'GitHub\'da ve ev ağındaki bilgisayarda daha yeni sürüm arar.', 'GitHub did not answer. Is the TV on the internet?': 'GitHub cevap vermedi. TV internete bağlı mı?', 'No newer version was found.': 'Daha yeni sürüm bulunamadı.', 'Look for an update': 'Güncelleme ara',
  'Opening the new version': 'Yeni sürüm açılıyor', 'The new version opens by itself.': 'Yeni sürüm kendiliğinden açılır.', 'List of ad servers: ': 'Reklam sunucusu listesi: ',
    'The new version did not start. TV Web goes on with the one before.': 'Yeni sürüm açılmadı. TV Web önceki sürümle devam ediyor.',
    'Updating TV Web': 'TV Web güncelleniyor', 'Downloading': 'İndiriliyor', 'Copying to the TV': 'TV\'ye kopyalanıyor', 'Installing': 'Kuruluyor', 'The update is already running.': 'Güncelleme zaten sürüyor.',
    'TV Web closes for a moment and opens again by itself. If it does not, open it after a minute. Leave the TV on.': 'TV Web kısa süre kapanır ve kendiliğinden yeniden açılır. Açılmazsa bir dakika sonra sen aç. TV\'yi kapatma.',
    'TV Web closes by itself. Open it again after a minute. Leave the TV on.': 'TV Web kendiliğinden kapanır. Bir dakika sonra tekrar aç. TV\'yi kapatma.',
    'The update did not finish. Open TV Web again and look for an update once more.': 'Güncelleme bitmedi. TV Web\'i yeniden aç ve bir kez daha güncelleme ara.',
    'The new version is installed. Close TV Web and open it again.': 'Yeni sürüm kuruldu. TV Web\'i kapatıp yeniden aç.', 'That page was too much for this TV and has been closed.': 'O sayfa bu TV\'ye ağır geldi ve kapatıldı.',
  // answers of the service
  'Developer mode is needed: in Apps press 1 2 3 4 5, set Host PC IP to 127.0.0.1, then unplug the TV for a minute.': 'Geliştirici modu gerekli: Uygulamalar\'da 1 2 3 4 5\'e bas, Host PC IP\'yi 127.0.0.1 yap, sonra TV\'nin fişini bir dakika çek.',
  'No update was found.': 'Güncelleme bulunamadı.', 'The update could not be fetched.': 'Güncelleme indirilemedi.', 'The TV did not take the file.': 'TV dosyayı kabul etmedi.', 'The TV did not take the file: ': 'TV dosyayı kabul etmedi: ', 'The TV refused the update: ': 'TV güncellemeyi reddetti: ',
  'The update did not finish. ': 'Güncelleme tamamlanmadı. ', 'No connection to the TV\'s developer service.': 'TV geliştirici servisine bağlanılamadı.', 'The TV closed its developer service.': 'TV geliştirici servisini kapattı.', 'The TV did not start the app: ': 'TV uygulamayı başlatmadı: ', 'The TV did not start the app again. ': 'TV uygulamayı yeniden başlatmadı. ', 'Unknown answer from the TV.': 'TV\'den bilinmeyen cevap.', 'No connection to the page (port ': 'Sayfaya bağlanılamadı (port '
};
var all = { tr: tr };
exports.say = function (t, lang) { return all[lang] && Object.prototype.hasOwnProperty.call(all[lang], t) ? all[lang][t] : t; };
// ascii: a script goes through the TV's debugger, where only plain signs are safe
exports.put = function (text, lang) {
  return text.replace(/__T\((["'])((?:(?!\1)[^\\]|\\.)*)\1\)/g, function (m, q, s) {
    var t = JSON.parse('"' + (q === '"' ? s.replace(/\\x([0-9a-f]{2})/gi, '\\u00$1') : s.replace(/\\'/g, '\'').replace(/"/g, '\\"')) + '"'); return JSON.stringify(exports.say(t, lang)).replace(/[^ -~]/g, function (c) { return '\\u' + ('000' + c.charCodeAt(0).toString(16)).slice(-4); });
  });
};
exports.all = all;
