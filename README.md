# Sürüjilik synagy 3D

Ýol hereketiniň düzgünleri boýunça brauzerde işleýän 3D amaly synag (Three.js + Vite).

## Işe girizmek

```bash
npm install
npm run dev        # http://localhost:5173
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
| C | Kamera: yzdan → kabinadan → ýokardan → gapdaldan |
| Z | Barlag zolaklaryny görkezmek / gizlemek |
| M | Sesi açmak / öçürmek |
| Esc / P | Arakesme |

## Mümkinçilikler

- **Sürüjilik giňişligi** — 3×3 çatrykly şäher: ýol bölekleri, çatryklar, kesikli/dowamly çyzgylar, durmak we ýol bermek çyzyklary, pyýada geçelgeleri, pyýada ýodalary, binalar, agaçlar, beýleki ulaglar we ýoldan geçýän pyýadalar.
- **Ýol belgileri we barlag zolaklary** — her belginiň kadasy we täsir zolagy bar (`src/world/layout.js`): iň ýokary tizlik, iň pes tizlik, STOP, ýol ber, ozup geçmek gadagan, pyýada geçelgesi. Zolaklar ýoluň üstünde reňkli görkezilýär.
- **Düzgün barlaýjy** (`src/rules/RuleEngine.js`) — ulag zolaga girende kadany okaýar we her kadrda barlaýar. Mundan başga: çatrykda öwrülmezden öň öwrüm çyrasy, ýoldan çykmak, çaknyşma.
- **Real wagtda duýduryş** — näme nädogry edilendigi we hakyky görkeziji (meselem: *«Tizlik 50 km/sag-dan pes bolmaly däl, häzirki tizlik 45 km/sag»*). Şol bir bozulma üçin duýduryş cooldown bilen gaýtalanýar (`src/rules/ViolationTracker.js`). Sesli signal bar, sesi öçürip bolýar.
- **Synag we baha** — 100 baldan başlaýar, her bozulma görnüşi üçin jerime aýrylýar. Ugur tamamlananda, bal gutaranda ýa-da wagt gutaranda netije çykarylýar. Hasabatda her bozulmanyň wagty, sebäbi we jerimesi görkezilýär.
- **Dil we taryh** — ähli tekstler `src/i18n/` bukjasynda (türkmençe esasy, rusça, iňlisçe). Synag netijeleri brauzeriň `localStorage`-ynda saklanýar we "Netijeler taryhy" bölüminde görülýär.

## Sazlamalar

Ähli san bahalary `src/config.js` faýlynda: başlangyç bal, geçiş baly, wagt çägi, jerime ballary, cooldown wagtlary, tizlik çydamlylygy, ulag sany.

## Gurluş

```
src/
  config.js              sazlamalar (bal, jerimeler, cooldown)
  main.js                giriş nokady, oýun aýlawy
  i18n/                  dil faýllary (tk.js — esasy)
  core/                  klawiatura, ses (WebAudio), localStorage
  world/layout.js        ýol ulgamy, belgiler/zolaklar, synag ugry (logika)
  world/World.js         3D render: ýollar, çyzgylar, binalar, zolak örtükleri
  world/signs.js         belgileriň suratlary (Canvas) we 3D modelleri
  world/Pedestrians.js   pyýadalar
  vehicle/Car.js         ulag fizikasy we modeli, öwrüm çyralary
  vehicle/Traffic.js     beýleki ulaglar
  camera/CameraRig.js    kamera görnüşleri
  rules/                 düzgün barlaýjy we cooldown yzarlaýjy
  exam/Exam.js           bal, barlag nokatlary, netije
  ui/                    HUD, minikarta, menýular, hasabat, taryh
```

### Täze dil goşmak

1. `src/i18n/tk.js` faýlyny göçürip, meselem `src/i18n/tr.js` dörediň we setirleri terjime ediň.
2. `src/i18n/index.js` faýlynda `LANGS` obýektine `tr: { name: 'Türkçe', dict: tr }` goşuň.

Terjime tapylmasa, türkmençe tekst görkezilýär.

### Täze belgi/zolak goşmak

`src/world/layout.js` faýlyndaky `ZONE_DEFS` sanawyna setir goşuň:
`[[nireden], [nirä], 'görnüşi', bahasy, başy_m, ahyry_m]`. Belgi, ýoldaky çyzgy we zolak örtügi awtomatik döredilýär.
Täze kada görnüşi üçin `src/rules/RuleEngine.js` faýlyndaky `ZONE_RULES`-a işleýji, `src/world/signs.js`-e surat we dil faýllaryna `sign.*`, `v.*` tekstlerini goşuň.
