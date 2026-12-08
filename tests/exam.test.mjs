// Awtomatik "göreldeli sürüji" bilen synag akymyny barlamak: ugur → düzgünler → netije.
//  - düzgünlere doly eýerýän sürüji her ugry bozulmasyz tamamlamaly;
//  - ugurdan çykylanda ugur täzeden düzülmeli we synag tamamlanmaly;
//  - tizligi aşýan we öwrüm çyrasyny ýakmaýan sürüji jerime almaly.
// Işletmek: npm test
const P = new URL('../src', import.meta.url).href;
const { generateRoute, lanePiece, connection, samplePiece, laneFor } = await import(`${P}/world/routes.js`);
const { speedLimitAt } = await import(`${P}/world/regulation.js`);
const { approachLight } = await import(`${P}/world/trafficLights.js`);
const { maneuverOf, roundaboutExitNo } = await import(`${P}/world/network.js`);
const { ViolationTracker } = await import(`${P}/rules/ViolationTracker.js`);
const { RuleEngine } = await import(`${P}/rules/RuleEngine.js`);
const { Exam } = await import(`${P}/exam/Exam.js`);

let seed = +(process.argv[2] ?? 1);
const rand = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);

function mkCar() {
  return { x: 0, z: 0, heading: 0, speed: 0, indicator: 'off', hazard: false, headlights: false, length: 4.8,
    get kmh() { return Math.abs(this.speed) * 3.6; } };
}

function run(seedRoute, { wrongTurnAt = -1, bad = false } = {}) {
  const route = generateRoute(rand);
  let session = null;
  const tracker = new ViolationTracker((v, f) => { if (f.penalized && session) session.penalize(v); });
  const rules = new RuleEngine({ tracker });
  session = new Exam('exam', route, {});
  const car = mkCar();
  const dt = 1 / 30;
  let t = 0, wait = 0;
  // plan: zolaklar we egriler
  let ds = route.legs[0], s = route.startS, leg = 0, onConn = false, piece, next = null;
  const lane = (d, m) => laneFor(d, m, d.lanes.length - 1);
  const nextDs = () => (wrongTurnAt === leg ? null : route.legs[leg + 1]);
  piece = lanePiece(ds, lane(ds, route.steps[0]?.maneuver));
  let events = [];
  let guard = 0, rerouted = 0, plannedNext = null, wrongFrom = null;
  while (session.state === 'running' && guard++ < 30 * 1500) {
    // häzirki ugruň indiki bölegi (reroute-dan soň session.route üýtgeýär)
    const r = session.route;
    let target = null;
    if (!onConn) {
      const k = r.legs.indexOf(ds);
      if (k >= 0 && k < r.legs.length - 1) target = r.legs[k + 1];
      if (wrongFrom === ds) target = plannedNext;
      else if (k < 0 || (wrongTurnAt >= 0 && leg === wrongTurnAt)) {
        // nädogry öwrüm: ugurdan başga kanuny çykyş
        const exits = ds.toNode.outs.filter((o) => !o.noEntry && o !== ds.reverse && (k < 0 || o !== r.legs[k + 1]));
        plannedNext = exits.find((o) => !ds.approach.banned.has(maneuverOf(ds, o)) && (!ds.approach.allowed || ds.approach.allowed.has(maneuverOf(ds, o))));
        if (plannedNext) { wrongFrom = ds; target = plannedNext; }
      }
    }
    // tizlik meýilnamasy
    let vmax = (speedLimitAt(ds, Math.min(s, ds.length - 1)) + (bad ? 18 : -6)) / 3.6;
    if (onConn) vmax = piece.node.round ? 5 : piece.maneuver === 'straight' ? 9 : 4.5;
    else if (target) {
      const toEnd = ds.length - s;
      const m = maneuverOf(ds, target);
      const ap = ds.approach;
      let stopAt = null;
      if (ap.control === 'stop' && wait < 1.5) stopAt = ap.stopS;
      if (ap.control === 'light') {
        const L = approachLight(ds, t);
        if (L.state !== 'green' || (L.flash && toEnd > 12)) stopAt = ap.stopS - 2.6;
      }
      if (stopAt != null && s < stopAt + 0.3) {
        const d = stopAt - s;
        vmax = Math.min(vmax, Math.sqrt(Math.max(0, 2 * 2.5 * d)));
        if (d < 0.4) { vmax = 0; wait += dt; }
      } else if (ap.control === 'stop' && wait >= 1.5) vmax = Math.min(vmax, 4);
      if (ap.control === 'yield' || ap.control === 'round') {
        const lim = 15 / 3.6;
        vmax = Math.min(vmax, Math.sqrt(lim * lim + 2 * 2.5 * Math.max(0, toEnd - 25)));
      }
      if (m !== 'straight' || ds.toNode.round) vmax = Math.min(vmax, Math.sqrt(4.5 * 4.5 + 2 * 2.5 * Math.max(0, toEnd - 5)));
      // öwrüm çyrasy
      const sig = ds.toNode.round ? (roundaboutExitNo(ds, target) > 1 ? 'right' : 'off') : (m === 'left' || m === 'right' ? m : 'off');
      car.indicator = toEnd < 50 && !bad ? sig : 'off';
    }
    // ugruň ahyry
    if (!onConn && !target) {
      const fin = r.legs[r.legs.length - 1] === ds ? r.finishS : ds.length;
      vmax = Math.min(vmax, Math.sqrt(Math.max(0, 2 * 2 * (fin + 3 - s))) + 1);
    }
    const a = vmax > car.speed ? 2.5 : -4;
    car.speed = Math.max(0, Math.min(vmax, car.speed + a * dt));
    if (car.speed === 0 && vmax === 0) car.speed = 0;
    s += car.speed * dt;
    if (s >= piece.len) {
      if (!onConn) {
        if (!target) break;
        const m2 = r.steps.find((x) => x.from === target)?.maneuver;
        next = { ds: target, lane: lane(target, m2) };
        piece = connection(ds, piece.lat, target, target.lanes[next.lane]);
        onConn = true;
        s -= ds.length;
        wait = 0;
      } else {
        s -= piece.len;
        ds = next.ds;
        piece = lanePiece(ds, next.lane);
        onConn = false;
        car.indicator = 'off';
        if (plannedNext === ds) { plannedNext = null; wrongFrom = null; leg = -99; }
        else leg++;
      }
    }
    const o = samplePiece(piece, s, {});
    car.x = o.x; car.z = o.z; car.heading = o.heading;
    rules.update(t, dt, car, { agents: [] });
    const ev = session.tick(dt, car, rules.current);
    if (ev === 'reroute') { rerouted++; if (!onConn) { wrongFrom = null; plannedNext = null; } }
    t += dt;
  }
  return { route, session, rerouted, t };
}

let fails = 0;
for (let k = 0; k < 8; k++) {
  const wrong = k % 4 === 3 ? 2 : -1;
  const { route, session, rerouted, t } = run(k, { wrongTurnAt: wrong });
  const r = session.result;
  const v = session.log.map((l) => `${l.type}${l.params?.limit ? '(' + l.params.limit + '/' + l.params.speed + ')' : ''}${l.params?.dir ? '(' + l.params.dir + ')' : ''}`);
  const okRun = r && r.reason === 'completed' && (wrong < 0 ? v.length === 0 : rerouted >= 1);
  if (!okRun) fails++;
  console.log(`${okRun ? 'PASS' : 'FAIL'} #${k} ${wrong >= 0 ? '(nädogry öwrüm) ' : ''}len=${Math.round(route.length)} steps=${route.steps.length} → ${r?.reason} score=${r?.score} cp=${r?.checkpoints.done}/${r?.checkpoints.total} reroutes=${rerouted} t=${Math.round(t)}s viol=[${v.join(', ')}]`);
}
{
  const { session } = run(99, { bad: true });
  const types = new Set(session.log.map((l) => l.type));
  const ok = types.has('speed_max') && types.has('turn_signal');
  if (!ok) fails++;
  console.log(`${ok ? 'PASS' : 'FAIL'} erbet sürüji: ${session.result?.reason} score=${session.score} types=[${[...types].join(', ')}]`);
}
console.log(fails ? `${fails} FAIL` : 'ALL PASS');
process.exit(fails ? 1 : 0);
