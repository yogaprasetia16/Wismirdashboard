// Test notif konten mingguan (Code.gs kontenNotifCek): memuat Code.gs asli di vm dengan Sheet & Telegram tiruan, tanggal dibuat tetap.
const fs = require('fs'), vm = require('vm'), path = require('path');
let fails = 0;
const ok = (c, m) => { if (!c) { fails++; console.log('GAGAL:', m); } else console.log('ok:', m); };

function run(todayIso, rows, props) {
  const TG = [], PROPS = Object.assign({}, props || {});
  const sheet = {
    getLastRow: () => rows.length + 1, getLastColumn: () => 10,
    getRange: (r, c, nr, nc) => ({
      getValues: () => r === 1 ? [['id', 'judul', 'jenis', 'tanggal', 'status', 'bahan', 'foto', 'prompt', 'teks', 'caption']]
        : rows.map(d => [d])
    })
  };
  const RealDate = Date;
  const fixed = new RealDate(todayIso).getTime();
  class FDate extends RealDate { constructor(...a) { if (a.length) super(...a); else super(fixed); } static now() { return fixed; } }
  const ctx = {
    SpreadsheetApp: { getActiveSpreadsheet: () => ({ getSheetByName: n => n === 'Konten' ? sheet : null, getSpreadsheetTimeZone: () => 'Asia/Jakarta' }) },
    Utilities: {
      formatDate: (d, tz, f) => {
        const j = new RealDate(d.getTime() + 7 * 3600e3);
        if (f === 'u') return String(j.getUTCDay() === 0 ? 7 : j.getUTCDay());
        return j.toISOString().slice(0, 10);
      }
    },
    PropertiesService: { getScriptProperties: () => ({ getProperty: k => PROPS[k] || null, setProperty: (k, v) => { PROPS[k] = v; }, deleteProperty: k => { delete PROPS[k]; } }) },
    ScriptApp: { getProjectTriggers: () => [] },
    UrlFetchApp: { fetch: (u, o) => { TG.push(JSON.parse(o.payload)); return { getContentText: () => '{"ok":true}' }; } },
    Logger: { log() { } }, console, Date: FDate, JSON, Number, String, Object, Math, isFinite
  };
  PROPS.TG_TOKEN = 't'; PROPS.TG_CHAT = '1';
  vm.createContext(ctx);
  vm.runInContext(fs.readFileSync(path.resolve(__dirname, '../Code.gs'), 'utf8'), ctx);
  ctx.kontenNotifCek();
  return { TG, PROPS };
}

const week = ['2026-12-21', '2026-12-22', '2026-12-27'];
// Minggu 20 Des 2026 jam 10 WIB (03:00 UTC): konten 21-27 ada -> 1 notif
let r = run('2026-12-20T03:00:00Z', week);
ok(r.TG.length === 1, 'Minggu: satu notif terkirim');
ok(/minggu depan/.test(r.TG[0].text) && /3 ide/.test(r.TG[0].text), 'teks menyebut minggu depan dan jumlah');
ok(!/Sale|Gamis|wismir\.id\//.test(r.TG[0].text.replace('Dashboard > Marketing > Content', '')), 'tidak memuat isi ide');
ok(r.PROPS.KONTEN_NOTIF === '2026-12-21', 'minggu ditandai sudah diberi tahu');
// dipanggil lagi (Senin) setelah sudah diberi tahu: diam
const r2 = run('2026-12-21T03:00:00Z', week, { KONTEN_NOTIF: '2026-12-21' });
ok(r2.TG.length === 0, 'Senin setelah Minggu sudah notif: tidak dobel');
// Minggu belum terisi, Senin terisi: notif "minggu ini"
const r3 = run('2026-12-21T03:00:00Z', week);
ok(r3.TG.length === 1 && /minggu ini/.test(r3.TG[0].text), 'Senin terlambat: notif minggu ini');
// hari lain: diam
ok(run('2026-12-23T03:00:00Z', week).TG.length === 0, 'Rabu: tidak ada notif');
// Minggu tapi tidak ada konten minggu depan: diam
ok(run('2026-12-20T03:00:00Z', ['2026-12-14']).TG.length === 0, 'Minggu tanpa konten minggu depan: diam');
// tanggal bertipe Date dari Sheet
const r4 = run('2026-12-20T03:00:00Z', [new Date('2026-12-23T00:00:00+07:00')]);
ok(r4.TG.length === 1, 'tanggal bertipe Date terbaca');
console.log(fails ? 'GAGAL ' + fails : 'PASSED');
process.exit(fails ? 1 : 0);
