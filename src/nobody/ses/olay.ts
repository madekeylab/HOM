/**
 * OLAYLAR (saf): su, damla, düğme, kumaş, kar, et ve ağız seslerinin tane tarifleri. Her çağrı yeni zar atar: aynı ses iki kez çıkmaz.
 * Zamanlar kümenin başından, sn. Gürlükler çıkışta ölçülerek ayarlandı.
 */
type SesAd = string;
import { Kume, type Rasgele } from './tane.ts';

const ara = (r: Rasgele, a: number, b: number): number => a + (b - a) * r(), log = (r: Rasgele, a: number, b: number): number => a * (b / a) ** r();
/** Değdiği yer: deri, saç ya da tişört (boğuk). */ export type Zemin = 'deri' | 'sac' | 'kumas';

/** Bardaktan çıkan suyun havadaki hışırtısı: varana dek büyür, bandı açılır, vuruşa kesintisiz bağlanır. */
export function savrulus(sr: number, r: Rasgele, varis: number, guc: number, yan: number): Kume {
  const K = new Kume(sr, varis + 0.06), y = yan * 0.6; K.gur({ t: 0, sn: varis + 0.04, ac: varis * 0.95, son: 0.02, f0: 520, f1: 2300, q: 0.7, guc: 0.036 * guc, yan: y }).gur({ t: 0.2 * varis, sn: 0.8 * varis + 0.03, ac: 0.75 * varis, son: 0.014, f0: 2600, f1: 5200, q: 0.8, guc: 0.022 * guc, yan: y * 0.6 });
  for (let t = 0.3 * varis; t < varis; t += ara(r, 0.004, 0.02)) K.gur({ t, sn: 0.006, ac: 0.001, son: 0.0016, f0: log(r, 1500, 5000), q: 1.2, guc: 0.035 * guc * r() * (t / varis), yan: ara(r, -0.6, 0.6) }); /* kopan damlalar */ return K;
}
/** Şlap: 100 ms'ye yayılan su kütlesi yüze oturur. Üst üste binen yüzlerce küçük değme (2–6 kHz), altında kısa, aşağı kayan et. Pat değil: açılışı 4–6 ms, tek tepe yok. */
export function saplak(sr: number, r: Rasgele, guc: number, zemin: Zemin, yan: number): Kume {
  const K = new Kume(sr, 0.34), b = zemin === 'kumas' ? 0.45 : zemin === 'sac' ? 0.75 : 1, y0 = 0.25 * yan;
  K.gur({ t: 0, sn: 0.15, ac: 0.005, son: 0.026, f0: 3000 * b, f1: 1400 * b, q: 0.5, guc: 0.12 * guc, yan: y0 }).gur({ t: 0.018, sn: 0.17, ac: 0.012, son: 0.034, f0: 2500 * b, f1: 1100 * b, q: 0.5, guc: 0.11 * guc, yan: -y0 });
  K.gur({ t: 0, sn: 0.09, ac: 0.004, son: 0.018, f0: 620, f1: 260, q: 0.6, guc: 0.097 * guc, yan: y0 }).ton(0.001, 0.085, 0.004, 0.02, 230, 95, 0.12 * guc, y0, 0.65);
  for (let i = 0; i < 4; i++) { const t = 0.03 + 0.03 * i + 0.02 * r(); K.gur({ t, sn: 0.05, ac: 0.003, son: ara(r, 0.007, 0.015), f0: log(r, 1500, 3600) * b, f1: 900 * b, q: 0.7, guc: 0.12 * guc * (1 - 0.2 * i) * r(), yan: ara(r, -0.5, 0.5) }); } // kütle topak topak varır
  return K;
}
/** Şlabın üst üste binen küçük değmeleri; ayrı küme: ağır iş ikiye bölünür. */
export function sicrak(sr: number, r: Rasgele, guc: number, zemin: Zemin): Kume {
  const K = new Kume(sr, 0.18), b = zemin === 'kumas' ? 0.45 : zemin === 'sac' ? 0.75 : 1;
  const n = Math.round(130 * guc) + 30; for (let i = 0; i < n; i++) { const t = 0.024 * -Math.log(1 - 0.985 * r()) + 0.002 * r(), g = r() ** 2; K.gur({ t, sn: 0.004 + 0.016 * r(), ac: 0.0006, son: 0.0012 + 0.005 * r(), f0: log(r, 1600, 5200) * b, f1: log(r, 1300, 4000) * b, q: ara(r, 0.6, 1.4), guc: 0.13 * guc * g, yan: ara(r, -0.75, 0.75) }); }
  return K;
}
/** Dağılan, dökülen, damlayan suyun bir dilimi. Sıklıklar 1/sn: ince damla, kabarcık, iri damla. */
export function yagmur(sr: number, r: Rasgele, sn: number, ince: number, kab: number, iri: number, guc: number, zemin: Zemin): Kume {
  const K = new Kume(sr, sn + 0.1), b = zemin === 'kumas' ? 0.5 : 1, serp = (h: number, f: (t: number) => void): void => { if (h > 0) for (let t = -Math.log(1 - r()) / h; t < sn; t += -Math.log(1 - r()) / h) f(t); };
  serp(ince, (t) => { const u = r(); K.gur({ t, sn: 0.004 + 0.008 * u, ac: 0.0014, son: 0.0014 + 0.003 * u, f0: log(r, 1000, 3600) * b, f1: 1000 * b, q: ara(r, 0.7, 1.4), guc: guc * (0.012 + 0.08 * r() ** 2.4), yan: ara(r, -0.9, 0.9) }); });
  serp(kab, (t) => { const mm = log(r, 0.6, 3.8) * (0.8 + 0.4 * r()); K.kabarcik(t, mm, guc * (0.02 + 0.11 * r() ** 2.6) * Math.min(1.5, mm ** 0.6), ara(r, -0.7, 0.7), ara(r, 0, 0.07), ara(r, 1, 1.6)); });
  serp(iri, (t) => { const y = ara(r, -0.6, 0.6), g = guc * ara(r, 0.35, 1); K.gur({ t, sn: 0.024, ac: 0.0015, son: ara(r, 0.002, 0.005), f0: log(r, 900, 2300) * b, f1: 700 * b, q: 0.8, guc: 0.1 * g, yan: y }).kabarcik(t + ara(r, 0.003, 0.014), log(r, 2, 5), 0.13 * g, y, ara(r, 0.03, 0.12), 1.3); if (r() < 0.4) K.kabarcik(t + ara(r, 0.014, 0.04), log(r, 1.4, 3), 0.08 * g, y, ara(r, 0.03, 0.12), 1.3); });
  return K;
}
/** Damlanın düştüğü yer; `su`: birikinti. */ export type DamlaYer = Zemin | 'zemin' | 'su';
/**
 * Tek damla: birkaç ms'ye yayılan 12 minik değme (tek vuruş olunca "tık" duyuluyordu), altında yüzeyin gövdesi, ardından kapanan suyun kabarcıkları. Birikintide değme siliktir, sesi geciken kabarcık verir.
 * Boyu, gücü, yeri, kabarcıkları her seferinde başka.
 */
export function damla(sr: number, r: Rasgele, guc: number, yer: DamlaYer): Kume {
  const K = new Kume(sr, 0.26), b = log(r, 0.72, 1.4), g = guc * log(r, 0.4, 1.25), y = ara(r, -0.6, 0.6), [f, son, yay, degme, gf, gs, gg, kab] = ({ kumas: [480, 0.0036, 0.007, 0.022, 260, 0.013, 0.016, 0.05], deri: [900, 0.0024, 0.006, 0.016, 400, 0.009, 0.005, 0.3], sac: [700, 0.003, 0.007, 0.016, 330, 0.01, 0.01, 0.2], zemin: [1400, 0.005, 0.018, 0.017, 600, 0.005, 0, 0.6], su: [1400, 0.006, 0.022, 0.017, 480, 0.007, 0, 1] } as const)[yer];
  const degis = (t: number, n: number, k: number): void => { for (let i = 0; i < n; i++) { const u = -Math.log(1 - 0.97 * r()); K.gur({ t: t + u * yay * 0.6, sn: 8 * son, ac: 0.0008 + 0.4 * son, son: son * ara(r, 0.6, 1.4), f0: (log(r, 0.6, 1.8) * f) / b, q: 0.6, guc: k * degme * Math.exp(-0.6 * u) * ara(r, 0.2, 0.9), yan: y + ara(r, -0.15, 0.15) }); } };
  degis(0, 12, g); K.gur({ t: 0.0005, sn: 0.07, ac: 0.0025, son: gs * b, f0: gf / b, f1: (0.7 * gf) / b, q: 0.6, guc: gg * g, yan: y });
  const t0 = ara(r, 0.006, 0.02); K.kabarcik(t0, log(r, 1.6, 2.7) * b, 0.075 * kab * g, y, ara(r, 0.02, 0.1), ara(r, 0.55, 0.9)); for (let i = 2 + Math.floor(4 * r()); i > 0; i--) { const u = r(); K.kabarcik(t0 + 0.004 + 0.055 * u, log(r, 1.3, 2.6), 0.03 * kab * g * (1 - 0.6 * u) * ara(r, 0.3, 1), y + ara(r, -0.2, 0.2), ara(r, 0, 0.08), 1); } // asıl kabarcık damlayı tanıtır (yerine süzülmüş gürültü konunca tahta tıkırtısı duyuldu), küçükler onu sıvı yapar
  if (yer === 'zemin' || yer === 'su') for (let i = Math.floor(5 * r()); i > 0; i--) { const t = ara(r, 0.03, 0.13); degis(t, 2, 0.3 * g * r()); if (r() < 0.5) K.kabarcik(t + 0.004, log(r, 1, 1.8), 0.012 * g * r(), y + ara(r, -0.3, 0.3), 0.1); } // tacın serpintisi
  return K;
}
/** Fenerin düğmesi: basar (6 ms), bırakır (4 ms). Kuru; plastik gövde kısacık yankılanır. */
export function dugme(sr: number, r: Rasgele): Kume {
  const K = new Kume(sr, 0.16), v = (t: number, sn: number, g: number, b: number): void => { K.gur({ t, sn: 0.0024, ac: 0.0002, son: 0.0005, f0: 3800 * b, q: 0.6, guc: 0.2 * g }).gur({ t: t + 0.0004, sn, ac: 0.0003, son: 0.28 * sn, f0: 2300 * b, f1: 1700 * b, q: 1.5, guc: 0.2 * g }).gur({ t: t + 0.0003, sn: 1.8 * sn, ac: 0.0006, son: 0.35 * sn, f0: 760 * b, f1: 480 * b, q: 1, guc: 0.15 * g }); };
  v(0.002, 0.007, ara(r, 0.4, 0.55), ara(r, 0.72, 0.95)); v(0.002 + ara(r, 0.006, 0.013), 0.006, ara(r, 0.12, 0.26), ara(r, 0.9, 1.15)); v(ara(r, 0.08, 0.14), 0.005, ara(r, 0.18, 0.32), ara(r, 0.9, 1.2)); return K;
}
/** Titreme öbeğinde omuzdaki pamuğun hışırtısı: öbek başına TEK ses, iki üç kez kabarıp iner. Her vuruşa ayrı ses verince makineli tüfek, sonra silecek gibi duyuluyordu. */
export function hisir(sr: number, r: Rasgele, guc: number): Kume { const sn = ara(r, 0.55, 0.95), K = new Kume(sr, sn + 0.3), y0 = ara(r, -0.4, 0.4); for (let t = 0; t < sn; t += ara(r, 0.16, 0.38)) { const g = guc * log(r, 0.35, 1), d = ara(r, 0.1, 0.22); for (let i = 0; i < 6; i++) K.gur({ t: t + 0.6 * d * r(), sn: 1.6 * d, ac: d * ara(r, 0.3, 0.6), son: d * ara(r, 0.15, 0.3), f0: log(r, 500, 1500), f1: log(r, 500, 1500), q: 0.5, guc: 0.0016 * g * ara(r, 0.3, 1), yan: y0 + ara(r, -0.4, 0.4) }); } return K; }
/** Kar: tek tük, yumuşacık değen taneler (bir dilim). `sik` 1/sn. */
export function kar(sr: number, r: Rasgele, sn: number, sik: number): Kume | null { let t = -Math.log(1 - r()) / sik; if (t > sn) return null; const K = new Kume(sr, sn + 0.06); for (; t < sn; t += -Math.log(1 - r()) / sik) { const g = log(r, 0.25, 1), y = ara(r, -0.9, 0.9), b = log(r, 0.7, 1.4); for (let i = 0; i < 4; i++) K.gur({ t: t + 0.006 * r() * r(), sn: 0.018, ac: 0.0025, son: 0.003 * b, f0: log(r, 900, 2200) / b, q: 0.6, guc: 0.0045 * g * ara(r, 0.4, 1), yan: y }); K.gur({ t, sn: 0.035, ac: 0.003, son: 0.005, f0: 420 / b, q: 0.6, guc: 0.002 * g, yan: y }); } return K; }
/** Parmak deriye değdi: duyulur duyulmaz. */ export const dokunus = (sr: number, r: Rasgele): Kume => new Kume(sr, 0.09).gur({ t: 0, sn: 0.07, ac: 0.012, son: 0.014, f0: ara(r, 380, 520), f1: 260, q: 0.6, guc: 0.012 }).gur({ t: 0.004, sn: 0.05, ac: 0.014, son: 0.01, f0: ara(r, 1300, 2000), f1: 1000, q: 0.7, guc: 0.004 });
/** Bırakılan yanak yerine oturur: tek, yumuşak, etli dokunuş; yavaş açılır, tizi yok. Çok kısık. */ export const et = (sr: number, r: Rasgele, guc: number): Kume => { const v = ara(r, 0.88, 1.12); return new Kume(sr, 0.24).gur({ t: 0, sn: 0.16, ac: 0.016, son: 0.022, f0: 520 * v, f1: 230 * v, q: 0.5, guc: 0.016 * guc, pes: true }).gur({ t: 0.006, sn: 0.1, ac: 0.014, son: 0.014, f0: 900 * v, f1: 600 * v, q: 0.5, guc: 0.004 * guc }).ton(0.002, 0.13, 0.014, 0.026, 140 * v, 92, 0.012 * guc, 0, 0.7); };

/** Ağzın kendi sesleri: yutkunma, dudak, dil. SOLUK YOK (hiçbir yaşta): iç çekme, üfleme, burundan gülme gibi havadan yapılan olaylar null döner. */
export function agiz(sr: number, r: Rasgele, ad: SesAd | string, guc: number): Kume | null {
  const kur = (sn: number): Kume => new Kume(sr, sn), g = 0.055 * guc;
  switch (ad) {
    case 'yutkun': { const K = kur(0.4), t = ara(r, 0.13, 0.18); K.gur({ t: 0, sn: 0.02, ac: 0.003, son: 0.005, f0: 800, f1: 500, q: 0.7, guc: 0.14 * g }).gur({ t, sn: 0.07, ac: 0.012, son: 0.014, f0: 380, f1: 620, q: 0.7, guc: 0.24 * g }).gur({ t: t + 0.03, sn: 0.05, ac: 0.01, son: 0.01, f0: 1300, f1: 800, q: 0.7, guc: 0.06 * g }); return K; }
    case 'dudak': { const K = kur(0.12); for (let i = 0; i < 3; i++) K.gur({ t: 0.025 * i * ara(r, 0.6, 1.2), sn: 0.01, ac: 0.001, son: 0.0022, f0: log(r, 1200, 3200), q: 0.9, guc: 0.34 * g * ara(r, 0.3, 1) }); return K; }
    case 'cik': { const K = kur(0.09); K.gur({ t: 0, sn: 0.03, ac: 0.018, son: 0.004, f0: 2600, f1: 3600, q: 0.8, guc: 0.1 * g }).gur({ t: 0.022, sn: 0.03, ac: 0.0025, son: 0.005, f0: 1900, f1: 1200, q: 0.8, guc: 0.4 * g }); return K; }
    default: return null;
  }
}
