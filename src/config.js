// Oýnuň ähli esasy sazlamalary bir ýerde saklanýar.
export const CONFIG = {
  defaultLang: 'tk',

  exam: {
    initialScore: 100,   // başlangyç bal
    passScore: 70,       // geçmek üçin iň az bal
    routeMin: 1700,      // synag ugrunyň iň az uzynlygy (m)
    routeMax: 2600,      // synag ugrunyň iň köp uzynlygy (m)
    minManeuvers: 7,     // ugurdaky çatryk/öwrüm sany
    avgSpeed: 5.5,       // wagt çägini hasaplamak üçin ortaça tizlik (m/s)
    extraTime: 120,      // goşmaça wagt (sek)
  },

  rules: {
    alertCooldown: 4,      // şol bir duýduryşy gaýtalamazdan öň garaşylýan wagt (sek)
    penaltyCooldown: 10,   // şol bir düzgün üçin täzeden jerime bermezden öň garaşylýan wagt (sek)
    speedTolerance: 2,     // iň ýokary tizlik üçin rugsat edilen artykmaçlyk (km/sag)
    overSpeedDelay: 0.8,   // tizlik artykmaçlygy näçe sekunt dowam etse bozulma hasaplanýar
    minSpeedGrace: 4,      // iň pes tizlik zolagyna girenden soň tizlenmek üçin berilýän wagt (sek)
    underSpeedDelay: 1.2,
    stopThreshold: 1,      // "doly durmak" diýip hasaplanýan tizlik (km/sag)
    offroadMargin: 0.6,
    noStoppingDelay: 3,    // "Durmak gadagan" zolagynda näçe sekunt durmak bozulma
    noParkingDelay: 10,    // "Duralga gadagan" zolagynda näçe sekunt durmak bozulma
    wrongLaneDelay: 4,     // garşy zolakda näçe sekunt hereket bozulma
    headlightGrace: 6,     // gije faralary ýakmak üçin berilýän wagt (sek)
    citySpeed: 60,         // ilatly ýerde umumy tizlik çägi
    ruralSpeed: 90,        // ilatly ýerden daşarda umumy tizlik çägi
  },

  // Her düzgün bozulma görnüşi üçin aýrylýan jerime ballary
  penalties: {
    speed_max: 5,
    speed_min: 3,
    stop: 15,
    yield: 10,
    no_overtaking: 10,
    turn_signal: 5,
    crosswalk: 20,
    offroad: 10,
    collision: 20,
    red_light: 20,
    no_entry: 20,
    turn_ban: 15,
    no_stopping: 5,
    no_parking: 5,
    wrong_lane: 10,
    roundabout: 15,
    headlights: 5,
  },

  traffic: {
    density: { low: 14, medium: 26, high: 40 },  // hereket edýän ulaglaryň sany
    parkedCars: 60,
    buses: 3,
  },

  pedestrians: {
    walkers: 70,      // pyýada ýodalaryndaky pyýadalar
    perCrosswalk: 2,
  },
};
