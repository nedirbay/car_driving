# Sürüjilik synagy 3D

Aşgabadyň keşbindäki şäherde ýol hereketiniň düzgünleri boýunça brauzerde işleýän 3D amaly synag (Three.js + Vite).

## Işe girizmek

```bash
npm install
npm run dev        # http://localhost:5173
npm test           # awtomatik sürüji bilen düzgünleri we synag akymyny barlamak
npm run build      # taýýar faýllar dist/ bukjasyna
npm run preview    # gurlan wersiýany barlamak
```

`dist/` bukjasyny islendik statik serwere (nginx, GitHub Pages we ş.m.) ýerleşdirip bolýar.

## Dolandyryş

| Düwme | Hereket |
|---|---|
| W / ↑ | Tizlenmek |
| S / ↓ | Tormoz; doly durandan soň basyp saklasaň — yza sürmek |
| A D / ← → | Çepe / saga öwrülmek |
| Space | El tormozy |
| Q / E | Çep / sag öwrüm çyrasy (öwrümden soň awtomatik öçýär) |
| H | Duýduryş (awariýa) çyrasy |
| L | Faralar (gije hökmany) |
| C | Kamera: yzdan → kabinadan → ýokardan → gapdaldan |
| Z | Kada zolaklaryny görkezmek / gizlemek |
| M | Sesi açmak / öçürmek |
| Esc / P | Arakesme |

## Mümkinçilikler

### Şäher
- **Uly ýol ulgamy** — atly köçeler, ortasy ýaşyl bölüjili iki sany 4 zolakly şaýol (Magtymguly we Bitaraplyk), bir taraplaýyn köçeler, ýedi swetoforly çatryk, altyn Ahal-teke bedewli aýlaw, ýol işleri, ýasama gedir we şäherden çykýan çöl ýollary hem-de Aşgabat — Mary awtoýoly.
- **Türkmen keşbi** — ak mermerli ýaşaýyş jaýlary altyn gümmezler bilen, ministrlikler, Bitaraplyk seýilgähi we ýadygärlik, metjit, «Merkezi bazar» we haly satylýan dükanlar, mekdep, hassahana, «Olimpiýa» stadiony, hususy jaýlar, fontanlar, Türkmenistanyň döwlet baýdaklary, «AŞGABAT» derwezesi, ýangyç guýulýan beket, ýol polisiýasynyň posty, düýeler, sazak we Köpetdag dagy.
- **Adamlar** — milli eşikli pyýadalar: telpekli we donly ýaşulular, tahýaly ýigitler, uzyn köýnekli we ýaglykly zenanlar, örülen saçly gyzlar. Pyýada ýodalarynda gezýärler we geçelgelerden geçýärler.
- **Köçedäki ulaglar** — döwrebap ulaglar, ak taksiler we şäher awtobuslary. Swetofora, «STOP» we «Ýol ber» belgilerine, aýlawdaky ileri tutulmaga, pyýadalara we öňdäki ulaga (IDM modeli) eýerýärler.
- **Günüň wagty** — gündiz, agşam we gije: penjireler, köçe çyralary, belgiler we faralar ýagtylyga görä üýtgeýär.

### Synag
- **Ulag saýlamak** — synagdan öň garažda 5 model (biznes sedan, uly SUV, krossower, hetçbek, sport kupe), 8 reňk, günüň wagty we köçedäki ulaglaryň mukdary saýlanýar. Her modeliň tizligi, tizlenmesi we dolandyrylyşy tapawutly.
- **Tötänleýin ugur** — her synagda 1.7–2.6 km uzynlykdaky täze ugur düzülýär. Ugur görkeziji indiki manýowry, oňa çenli aralygy we baryljak köçäni görkezýär. Ugurdan çykylsa, galan aralyga görä täze ugur düzülýär.
- **Düzgün barlaýjy** (`src/rules/RuleEngine.js`) — tizlik çäkleri (ilatly ýerde 60, daşarda 90, belgiler boýunça 20–70), iň pes tizlik, STOP, ýol bermek, swetoforyň gyzyl çyrasy, girmek gadagan, öwrülmek gadagançylyklary, öwrüm çyrasy (aýlawdan çykylanda hem), pyýada geçelgesi, ozup geçmek gadagan, garşy zolak, aýlawda ters ugur, durmak/duralga gadagan, gije faralar, ýoldan çykmak we çaknyşma.
- **Real wagtda duýduryş** — belginiň suraty, näme nädogry edilendigi we hakyky görkeziji (meselem: *«Rugsat edilen iň ýokary tizlik 60 km/sag, siziň tizligiňiz 74 km/sag»*). Şol bir bozulma üçin duýduryş cooldown bilen gaýtalanýar (`src/rules/ViolationTracker.js`).
- **Baha we hasabat** — 100 baldan başlaýar, her bozulma görnüşi üçin jerime aýrylýar (`src/config.js`). Hasabatda her bozulmanyň wagty, sebäbi, jerimesi, geçilen manýowrlar, ulag we günüň wagty görkezilýär. Netijeler `localStorage`-da saklanýar.

### Ýol belgileri
- Türkmenistanyň ýol hereketiniň düzgünlerindäki **251 belgi** 7 topar boýunça (duýduryjy, ileri tutulmak, gadagan ediji, buýrujy, maglumat-görkeziji, hyzmat belgileri we goşmaça tagtajyklar) Canvas arkaly çyzylýar (`src/world/signCatalog.js`).
- Menýudaky «Ýol belgileri» katalogynda gözleg we toparlar bar; şäherde duşýan belgiler ýaşyl çarçuwa bilen bellenýär.

### Interfeýs
- Tizlik, tizlik gutusy, öwrüm çyralary, faralar, bal, galan wagt, ugruň ösüşi, köçäniň ady, häzirki kadalar (belgileriň suratlary bilen), öňdäki swetoforyň ýagdaýy we galan sekuntlary.
- Demirgazyk ýokarda bolan minikarta: köçeleriň atlary, binalar, kada zolaklary, synag ugry we beýleki ulaglar.
- Dil: türkmençe (esasy), rusça, iňlisçe — `src/i18n/`.

## Sazlamalar

Ähli san bahalary `src/config.js` faýlynda: başlangyç we geçiş baly, ugruň uzynlygy, jerime ballary, cooldown wagtlary, tizlik çydamlylygy, ulag we pyýada sany.

## Gurluş

```
src/
  config.js               sazlamalar (bal, jerimeler, cooldown, ulag sany)
  main.js                 giriş nokady: ýagdaýlar (menýu → garaž → synag → hasabat), oýun aýlawy
  i18n/                   dil faýllary (tk.js — esasy), signs/ — belgileriň atlary
  core/                   klawiatura, ses (WebAudio), localStorage
  world/network.js        ýol ulgamy: çatryklar, ýollar, zolaklar, kwartallar (logika)
  world/regulation.js     belgiler, kada zolaklary, swetoforlar, geçelgeler, ýol işleri
  world/routes.js         synag ugry, ugry täzeden düzmek, zolak egrileri
  world/trafficLights.js  swetoforlaryň fazalary
  world/signCatalog.js    ähli ýol belgileriniň çyzgylary
  world/signs.js          belgileriň suratlary we 3D atlasy
  world/World.js          3D dünýä we çaknyşma tory
  world/build/            ýollar, binalar, şäher etraplary, agaçlar, çyralar, baýdaklar, çöl
  world/Pedestrians.js    milli eşikli pyýadalar
  world/sky.js            asman we günüň wagty
  vehicle/carModels.js    ulag modelleri we reňkler
  vehicle/Car.js          ulag fizikasy, çyralar
  vehicle/Traffic.js      köçedäki ulaglar (AI)
  camera/CameraRig.js     kamera görnüşleri we garaž kamerasy
  rules/                  düzgün barlaýjy we cooldown yzarlaýjy
  exam/Exam.js            bal, ugur boýunça ösüş, netije
  ui/                     HUD, minikarta, menýular, garaž, belgiler katalogy, hasabat, taryh
tests/exam.test.mjs       awtomatik sürüji bilen synag
```

### Täze dil goşmak

1. `src/i18n/tk.js` we `src/i18n/signs/tk.js` faýllaryny göçürip (meselem `tr.js`), setirleri terjime ediň.
2. `src/i18n/index.js` faýlynda `LANGS` obýektine `tr: { name: 'Türkçe', dict: withSigns(tr, signsTr) }` goşuň.

Terjime tapylmasa, türkmençe tekst görkezilýär.

### Täze belgi ýa-da kada goşmak

- Belgini ýola goýmak: `src/world/regulation.js` faýlynda `sign(ds, s, 'belgi', {...})`.
- Kada zolagy: `zone(ds, 'görnüşi', bahasy, başy_m, ahyry_m, { sign: 'belgi' })` — barlaýjy, HUD, minikarta we zolak örtügi ony awtomatik ulanýar.
- Täze kada görnüşi üçin `src/rules/RuleEngine.js` faýlyndaky `ZONE_RULES`-a işleýji we dil faýllaryna `sign.*`, `v.*` tekstlerini goşuň.
