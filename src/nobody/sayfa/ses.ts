/**
 * SES: odanın havası, aletler, adamın ağzı (soluk yok). Hepsi kodla (src/ses: tane → olay → çalıcı); dosya yok.
 * Düğmeye basılana dek hiçbir şey kurulmaz; kapanınca ses saati de durur. Kapalıyken gelen haberler yalnız saklanır, açılınca kaldığı yerden sürer.
 */
import type { AletSes } from '../alet/tur.ts';
import { Calici, type FonHal, type IsiSes } from '../ses/calici.ts';

/** Zaman: sınama kendi saatini verir. */ export interface Saat { kur(f: () => void, ms: number): () => void; /** İşi ana iş parçacığını tutmadan bitirir. */ dilimle(is: Generator<void>): void }
const SAAT: Saat = { kur: (f, ms) => { const n = setInterval(f, ms); return () => clearInterval(n); }, dilimle(is) { const kos = (): void => { const s = performance.now(); while (performance.now() - s < 2) if (is.next().done) return; setTimeout(kos, 4); }; setTimeout(kos, 0); } };
/** 18'in altında duyulan olaylar: yalnız titreyen omuzda tişörtün hışırtısı. Soluk hiçbir yaşta çalınmaz (`olay.ts` `agiz`). */ const COCUK = new Set(['takirt']);
export class Ses {
  /** Sahne işçisi soluğun akışını yalnız dinlenirken yollar. */ dinleniyor: (acik: boolean) => void = () => {};
  private c: AudioContext | null = null; private z: Calici | null = null; private acik = false; private dur: (() => void) | null = null; private tutT = 0; private cocuk = 0; private fon: FonHal = { guc: 0, uzak: 0.22, yer: 'bos', yan: 0 }; private isi: IsiSes = { C: 21, titre: 0, soluk: 0 };
  private readonly ortam: () => AudioContext; private readonly saat: Saat; private readonly tohum: number;
  constructor(ortam: () => AudioContext = () => new AudioContext({ sampleRate: 48000 }) /* kart 96 kHz de olsa: iş iki kat, tını aynı */, saat: Saat = SAAT, tohum = Date.now()) { this.ortam = ortam; this.saat = saat; this.tohum = tohum; }
  ac(acik: boolean): void {
    this.acik = acik; if (acik && !this.c) { const c = (this.c = this.ortam()), z = (this.z = new Calici(c, this.tohum, () => this.uyan())); z.yas(this.cocuk); /* aygıt değişince ya da telefon araya girince bağlam kendiliğinden durur: açıksa yeniden sürer */ c.onstatechange = () => { if (this.acik && !document.hidden && c.state !== 'running' && c.state !== 'closed') void c.resume().catch(() => {}); }; this.saat.dilimle(z.hazirla()); } const { c, z } = this; if (!c || !z) return;
    if (acik) { void c.resume(); z.fon(this.fon); z.isi(this.isi); this.uyan(); } else { this.sus(); setTimeout(() => { if (!this.acik) void c.suspend(); }, 500); } z.ac(acik); this.dinleniyor(false);
  }
  /** Damlaların, hışırtının saati: yalnız iş varken döner. */ private uyan(): void { if (this.dur || !this.acik) return; this.dur = this.saat.kur(() => { if (!this.z?.tik()) this.sus(); }, 60); } private sus(): void { this.dur?.(); this.dur = null; }
  uyu(gizli: boolean): void { if (!this.c || !this.acik) return; if (gizli) void this.c.suspend(); else void this.c.resume(); }
  /** Soluğun akışı (+ alırken, − verirken): ÇALINMAZ. Görüntüdeki soluk sürer. */ nefes(_v: number): void {}
  /** Huyun sesi (`src/huy/isler.ts` `SES`), 0–1. Çocuktan yalnız `COCUK` duyulur. */ olay(ad: string, guc: number): void { if (this.acik && (!this.cocuk || COCUK.has(ad))) this.z?.olay(ad, guc); }
  /** Yaş: 16 altı çocuk sesi (18'de biter). */ yas(yas: number): void { const t = Math.max(0, Math.min(1, (18 - yas) / 2)); this.cocuk = t * t * (3 - 2 * t); this.z?.yas(this.cocuk); }
  /** Parmak eti tuttu, bıraktı. */ tut(el: boolean): void { const t = performance.now(); if (this.acik) this.z?.tut(el, (t - this.tutT) / 1000); this.tutT = t; }
  /** Aletin sesi. Sürenler (`fon`, `isi`) kapalıyken de saklanır; ötekiler o anın sesidir. */
  alet(m: AletSes): void {
    const { z } = this; if (m.ad === 'fon') { this.fon = { guc: m.guc, uzak: m.uzak ?? 0.22, yer: m.yer ?? 'deri', yan: m.yan ?? 0 }; if (this.acik) z?.fon(this.fon); return; } if (m.ad === 'isi') { this.isi = { C: m.C ?? 21, titre: m.titre ?? 0, soluk: m.soluk ?? 0 }; if (this.acik) z?.isi(this.isi); return; } if (m.ad === 'su' && !m.guc) { z?.su(0); return; } /* kapalıyken biten su, ses açılınca sürmesin */ if (!this.acik || !z) return;
    switch (m.ad) { case 'savur': z.savur(m.guc, m.sn ?? 0.15, m.yer === 'sac' || m.yer === 'kumas' ? m.yer : 'deri', m.yan ?? 0); break; case 'su': z.su(m.guc); break; case 'damla': z.damla(m.adet ?? 1); break; case 'dis': z.olay('takirt', m.guc); break; case 'tik': z.dugme(); }
  }
}
