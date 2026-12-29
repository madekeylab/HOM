/**
 * ÇALICI: tanelerin ve sürekli seslerin Web Audio düzeni. Dosya, kitaplık, AudioWorklet yok.
 *   kısa sesler  `olay.ts`in kümeleri → `kuru` hattı (biraz da odanın yankısına)
 *   sürekliler   pembe gürültü döngüleri; süzgeçlerin yeri ve gürlüğü ağır eğrilerle (`gezinti`) hep kıpırdar, bir saniye aynı kalmaz
 *   çıkış        açma kapama → yumuşak tavan (WaveShaper) → hoparlör
 * Fön, rüzgâr, sıcağın uğultusu yalnız gerekince kurulur, susunca sökülür. Döngüler açılışta dilim dilim hazırlanır (`hazirla`).
 */
import { agiz, damla, type DamlaYer, dokunus, dugme, et, hisir, kar, saplak, savrulus, sicrak, yagmur, type Zemin } from './olay.ts';
import { dalga, DONUS, gezinti, gurultu, Kume, motor, rasgele, type Rasgele, TUR } from './tane.ts';

export type FonYer = 'bos' | 'deri' | 'sac' | 'kumas';
/** guc 0–1; uzak: ağızdan yüze, m; yan −1…1 */ export interface FonHal { guc: number; uzak: number; yer: FonYer; yan: number }
/** titre, soluk 0–1 */ export interface IsiSes { C: number; titre: number; soluk: number }
interface Fon { hiz: GainNode; yuk: GainNode; motU: GainNode; havaU: GainNode; al: BiquadFilterNode; yF: BiquadFilterNode; yG: GainNode; yD: GainNode; pan: StereoPannerNode; S: AudioScheduledSourceNode[]; son: AudioNode[]; bitti: number }
const kis = (x: number, a = 0, b = 1): number => Math.max(a, Math.min(b, x)), yum = (a: number, b: number, x: number): number => { const t = kis((x - a) / (b - a)); return t * t * (3 - 2 * t); };

/** Yumuşak tavan: 0,28'e dek dokunmaz, sonra eğilir; ±4'te ±`TAVAN`. */ const TAVAN = 0.46, DIZ = 0.28;
/** Süzgecin, gürlüğün gidişi (sn); basamak yok. */ const git = (p: AudioParam, v: number, t: number, tau: number): void => { p.setTargetAtTime(v, t, tau); };

export class Calici {
  readonly c: BaseAudioContext; private readonly r: Rasgele; private readonly ana: GainNode; private readonly kuru: GainNode; private oda!: AudioNode; private B!: Record<'gurultu' | 'gez' | 'dalga' | 'motor', AudioBuffer>; /** bütün döngüler hazır */ hazir = false;
  /** `tik` istenince bir kez çağrılır (saat kursun). */ private readonly uyandir: () => void;
  constructor(c: BaseAudioContext, tohum: number, uyandir: () => void) {
    this.c = c; this.r = rasgele(tohum); this.uyandir = uyandir; const N = 4097, egri = new Float32Array(N); for (let i = 0; i < N; i++) { const x = (i / (N - 1)) * 8 - 4, a = Math.abs(x); egri[i] = Math.sign(x) * (a <= DIZ ? a : DIZ + (TAVAN - DIZ) * Math.tanh((a - DIZ) / (TAVAN - DIZ))); }
    const tavan = new WaveShaperNode(c, { curve: egri, oversample: '4x' }); tavan.connect(c.destination); this.ana = new GainNode(c, { gain: 0 }); this.ana.connect(new GainNode(c, { gain: 0.25 })).connect(tavan); this.kuru = new GainNode(c); this.kuru.connect(this.ana);
  }
  ac(acik: boolean): void { const p = this.ana.gain, t = this.c.currentTime; git(p, acik ? 1 : 0, t, acik ? 0.25 : 0.06); }

  // ————— hazırlık
  private kaynak(b: AudioBuffer, hiz = 1): AudioBufferSourceNode { const s = new AudioBufferSourceNode(this.c, { buffer: b, loop: true, playbackRate: hiz }); s.start(this.c.currentTime, this.r() * b.duration * 0.98); return s; }
  private suz(type: BiquadFilterType, frequency: number, Q = 0.7, gain = 0): BiquadFilterNode { return new BiquadFilterNode(this.c, { type, frequency, Q, gain }); }
  private kat(gain: number, son?: AudioNode | AudioParam): GainNode { const g = new GainNode(this.c, { gain }); if (son) g.connect(son as AudioNode); return g; }
  private kumeden(K: Kume): AudioBuffer { const b = this.c.createBuffer(2, K.n, K.sr); b.getChannelData(0).set(K.L); b.getChannelData(1).set(K.R); return b; }
  /** Tamponlar, küçük adımlarla: arayan her adımda ana iş parçacığını bırakabilir. */
  *hazirla(): Generator<void> {
    const { c, r } = this, sr = c.sampleRate, tek = (sn: number): AudioBuffer => c.createBuffer(1, Math.round(sr * sn), sr), B = (this.B = {} as Calici['B']); B.gurultu = c.createBuffer(2, Math.round(sr * 5.3), sr); yield* gurultu(B.gurultu.getChannelData(0), B.gurultu.getChannelData(1)); B.gez = tek(0.25); gezinti(B.gez.getChannelData(0), 64, r); yield; yield* this.odaKur(); yield;
    B.dalga = c.createBuffer(1, 48000, 12000); /* yavaş eğri: düşük hız yeter */ dalga(B.dalga.getChannelData(0), 40, r); yield; B.motor = tek(TUR / DONUS); yield* motor(B.motor.getChannelData(0), r); yield; for (let i = 0; i < 20; i++) { damla(sr, r, 1, 'zemin'); yield; } saplak(sr, r, 1, 'deri', 0); yield; sicrak(sr, r, 0, 'deri'); yield; yagmur(sr, r, 0.05, 200, 300, 40, 1, 'deri'); yield; /* ısınma: ilk şlap derlenmemiş koda denk gelmesin */ this.hazir = true; this.fon(this.fonHal); this.isi(this.isiHal);
  }
  /** Oda: küçük, kumaşlı bir stüdyo; 0,15 sn'de söner, pesi yok. Kuru sesleri bir yere oturtur. Kendi uğultusu duyulmaya yakın, gezinir. */
  private *odaKur(): Generator<void> {
    const { c, r } = this, sr = c.sampleRate, n = Math.round(0.15 * sr), b = c.createBuffer(2, n, sr); for (const k of [0, 1]) { const d = b.getChannelData(k); for (let i = 0; i < n; i++) d[i] = (2 * r() - 1) * Math.exp(-i / (0.036 * sr)) * Math.min(1, i / (0.004 * sr)) * 0.03; for (let j = 0; j < 7; j++) d[Math.round((0.003 + 0.028 * r()) * sr)] += (r() < 0.5 ? -1 : 1) * 0.16 * (1 - j / 9); yield; }
    const y = new ConvolverNode(c, { buffer: b, disableNormalization: true }); this.kuru.connect((this.oda = this.suz('highpass', 380))).connect(y).connect(this.suz('lowpass', 5200)).connect(this.kat(0.42, this.ana)); yield;
    const lp = this.suz('bandpass', 260, 0.4), g = this.kat(0.006, this.ana); this.kaynak(this.B.gurultu, 0.7).connect(lp).connect(g); this.gezdir(0.03, lp.frequency, 60); this.gezdir(0.05, g.gain, 0.002);
  }
  /** Ağır eğriyi bir ayara bağlar: `hiz` 0,05 iken saniyede ~1,6 dönemeç. */ private gezdir(hiz: number, p: AudioParam, pay: number): AudioBufferSourceNode { const s = this.kaynak(this.B.gez, hiz / 8); s.connect(this.kat(pay, p)); return s; }

  // ————— kısa sesler
  /** `oda`: uzaktan gelenin odaya düşen fazlası. */ private cal(K: Kume | null, t: number, g = 1, oda = 0): void { if (!K) return; const s = new AudioBufferSourceNode(this.c, { buffer: this.kumeden(K) }); if (oda) s.connect(this.kat(oda, this.oda)); if (g === 1) s.connect(this.kuru); else s.connect(this.kat(g, this.kuru)); s.start(Math.max(t, this.c.currentTime)); }
  private get simdi(): number { return this.c.currentTime + 0.012; }
  private cocuk = 0; yas(cocuk: number): void { this.cocuk = cocuk; }
  dugme(g = 0.42): void { this.cal(dugme(this.c.sampleRate, this.r), this.simdi, g); }
  /** Parmak tuttu / bıraktı; `sn`: ne kadar tutuldu. */ tut(el: boolean, sn: number): void { const { r } = this, sr = this.c.sampleRate; if (el) this.cal(dokunus(sr, r), this.simdi); else if (sn > 0.12) this.cal(et(sr, r, kis(0.4 + 0.5 * sn) * (1 - 0.5 * this.cocuk)), this.simdi + 0.03); }
/** `takirt`: huyun titreme vuruşu (~10/sn, öbek öbek). Diş sesi tanınmıyordu, kazıma gibi duyuluyordu: öbeğin başında omuzdaki tişört bir kez hışırdar. */ private titT = -9;
  olay(ad: string, guc: number): void { const { r } = this, sr = this.c.sampleRate; if (ad !== 'takirt') { this.cal(agiz(sr, r, ad, guc), this.simdi); return; } const t = this.c.currentTime; if (t - this.titT > 0.35) this.cal(hisir(sr, r, 0.5 + guc), this.simdi); this.titT = t; }

  // ————— su
  private suT = -9; /** yerde biriken su, 0–1 */ private gol = 0; /** çarpan suyun dağılması: gücü, anı, zemini */ private sacT = 0; private sac = 0; private zemin: Zemin = 'deri'; private debi = 0; private debiS = 0; /** dökülen kesilince süren sızıntı, ~2 sn */ private siz = 0; private akin = 1; private yagT = 0; /** Ağır kümeler saatin sonraki vuruşuna: tek ileti ana iş parçacığını uzun tutmasın. */ private readonly sira: (() => void)[] = [];
  /** Atış: su `varis` sn sonra yüzde. Hışırtı hemen başlar, şlap tam o anda, damlalar arkasından. */
  savur(guc: number, varis: number, zemin: Zemin, yan: number): void {
    const { r } = this, sr = this.c.sampleRate, t = this.simdi, v = kis(varis, 0.05, 0.5); this.zemin = zemin; this.suT = t + v;
    if (guc < 0.15) { const K = new Kume(sr, 0.5), n = 4 + Math.floor(6 * r()); for (let i = 0; i < n; i++) K.gur({ t: v + 0.09 * r() * (1 + r()), sn: 0.008, ac: 0.0006, son: 0.0018, f0: 2200 * 2 ** (1.3 * r()), f1: 1900, q: 0.9, guc: 0.07 * (0.3 + 0.7 * r()), yan: r() - 0.5 }); this.cal(K, t); return; } // parmaktan serpinti: birkaç hafif dokunuş
    this.cal(savrulus(sr, r, v, guc, yan), t); this.cal(saplak(sr, r, guc, zemin, yan), t + v); const vur = (): void => this.cal(sicrak(sr, r, guc, zemin), t + v); if (v > 0.1) this.sira.push(vur); else vur(); this.gol = Math.min(1, this.gol + 0.5 * guc); this.sac = guc; this.sacT = this.yagT = t + v + 0.03; this.uyandir();
  }
  /** Yüze dökülen suyun debisi, 0–1. */ su(debi: number): void { if (this.c.currentTime - this.suT < 0.7 && debi > 0) { debi *= 0.25; } this.debi = debi; if (debi) { this.gol = Math.min(1, this.gol + 0.03 * debi); this.suT = Math.max(this.suT, this.c.currentTime); this.uyandir(); } }
  /** Kopan damlalar: her biri kendi yerine kendi süresinde düşer (kumaş yakın, yer uzak); yerde su biriktikçe birikintiye düşen çoğalır. */
  damla(adet: number): void { const { r } = this; for (let i = 0; i < adet; i++) { const u = r(), g = 0.5 + 0.25 * this.gol, yer: DamlaYer = u < g ? 'su' : u < g + 0.12 ? 'zemin' : u < 0.93 ? 'kumas' : 'deri', uzak = yer === 'su' || yer === 'zemin'; this.cal(damla(this.c.sampleRate, r, 0.8, yer), this.simdi + (uzak ? 0.32 : 0.08) + 0.12 * -Math.log(1 - 0.95 * r()), 1, uzak ? 1 : 0.3); } }

  /** Saatin vuruşu (~60 ms): önümüzdeki dilimin damlaları, kabarcıkları, hışırtısı. İş kalmadıysa false: saat durur. */
  tik(): boolean {
    for (const f of this.sira.splice(0)) f();
    const t = this.c.currentTime, son = t + 0.2, { r } = this, sr = this.c.sampleRate; this.debiS += (this.debi - this.debiS) * (this.debi > this.debiS ? 0.55 : 0.3); if (this.debiS < 0.01 && !this.debi) this.debiS = 0; this.siz = Math.max(0.3 * this.debiS, this.siz * 0.93); if (this.siz < 0.02) this.siz = 0; this.yagT = Math.max(this.yagT, t + 0.015);
    if ((this.sac || this.debiS || this.siz) && son > this.yagT) {
      const sn = Math.min(0.11, son - this.yagT) /* bir vuruşta en çok bu kadar: iş bölünür */, gec = this.yagT + sn / 2 - this.sacT, g0 = Math.max(0, gec), E = this.sac * (0.8 * Math.exp(-g0 / 0.3) + 0.2 * Math.exp(-g0 / 1.1)), y = this.debiS, s = this.siz, z = (this.akin += 0.4 * (0.2 + 1.7 * r() - this.akin)); /* akış kabarır, seyrelir */ if (E < 0.012) this.sac = 0;
      const K = yagmur(sr, r, sn, 420 * E + 90 * y * z + 60 * s, 620 * E + 520 * y * z + 200 * s * z, 34 * Math.sqrt(E) + 40 * y, 0.16 + 0.42 * Math.sqrt(E) + 0.9 * s + 0.9 * y * (0.6 + 0.4 * z), this.zemin);
      if (y) for (let q = r() * 0.03; q < sn; q += 0.02 + 0.045 * r()) K.gur({ t: q, sn: 0.34, ac: 0.1 + 0.05 * r(), son: 0.06, f0: 600 * 2 ** (2.1 * r()), f1: 600 * 2 ** (2 * r()), q: 0.6, guc: 0.055 * y * (0.5 + 0.6 * r()), yan: 1.2 * r() - 0.6 }); // akan suyun gövdesi: kabaran, bandı gezen parçalar
      this.cal(K, this.yagT); this.yagT += sn;
    }
    const kis_ = this.hava_ && !this.sicak; if (kis_ && son > this.karT) { this.karT = Math.max(this.karT, t + 0.015); this.karS += 0.1 * (0.3 + 5 * r() ** 2 - this.karS); this.cal(kar(sr, r, son - this.karT, this.karS), this.karT); this.karT = son; }
    const f = this.fon_; if (f && !this.fonHal.guc) { if (!f.bitti) f.bitti = t; if (t - f.bitti > 2.2) this.fonSok(); } else if (f) f.bitti = 0;
    return !!(this.sac || this.debi || this.debiS || this.siz || this.fon_ || kis_);
  }
  /** karın anı, sıklığı */ private karT = 0; private karS = 2;

  // ————— fön
  private fon_: Fon | null = null; private fonHal: FonHal = { guc: 0, uzak: 0.22, yer: 'bos', yan: 0 }; private donuyor = false;
  /** hız → gürlük eğrisi (0–1) */ private egri(us: number): WaveShaperNode { const e = new Float32Array(513); for (let i = 257; i < 513; i++) e[i] = ((i - 256) / 256) ** us; return new WaveShaperNode(this.c, { curve: e }); }
  /**
   * Motorun hızı (`hiz`) tek sinyaldir: motorun perdesi, havanın ve motorun gürlüğü ondan çıkar; tırmanış ve sönüş bütün sesi birlikte sürükler.
   * Hava: pembe gürültü, geniş ve ılık; önünde değdiği yerin rengi (tek süzgeç: deri, saç, kumaş). Motor arkada, çok kısık.
   */
  private fonKur(): Fon {
    const { c, B } = this, dc = new ConstantSourceNode(c), hiz = this.kat(0), hG = this.kat(0), mG = this.kat(0), pan = new StereoPannerNode(c), havaU = this.kat(1, pan), motU = this.kat(1, pan); dc.start(); dc.connect(hiz); hiz.connect(this.egri(1.8)).connect(hG.gain); hiz.connect(this.egri(0.8)).connect(mG.gain); pan.connect(this.kuru); hG.connect(havaU);
    const m = this.kaynak(B.motor, 0.15), yuk = this.kat(0.94, m.playbackRate); hiz.connect(yuk); m.connect(this.suz('lowpass', 1100, 0.5)).connect(mG).connect(motU);
    const n = this.kaynak(B.gurultu), govde = this.suz('peaking', 700, 0.5, 3), al = this.suz('lowpass', 5000, 0.4), taban = this.kat(1, hG); n.connect(this.suz('highpass', 400, 0.6)).connect(govde).connect(this.suz('peaking', 2300, 0.6, -7) /* kulağı yoran bant */).connect(al).connect(taban);
    const n2 = this.kaynak(B.gurultu, 0.91), yF = this.suz('bandpass', 1400, 0.5), dk = this.kat(0.6), yG = this.kat(0, hG), d = this.kaynak(B.dalga), yD = this.kat(0, dk.gain); d.connect(yD); n2.connect(yF).connect(dk).connect(yG);
    const S: AudioScheduledSourceNode[] = [dc, m, n, n2, d, this.gezdir(0.05, m.playbackRate, 0.012), this.gezdir(0.09, govde.frequency, 260), this.gezdir(0.07, al.frequency, 350), this.gezdir(0.12, taban.gain, 0.1), this.gezdir(0.55, taban.gain, 0.07), this.gezdir(0.07, d.playbackRate, 0.22)];
    return { hiz, yuk, motU, havaU, al, yF, yG, yD, pan, S, son: [pan], bitti: 0 };
  }
  private fonSok(): void { const f = this.fon_; if (!f) return; this.fon_ = null; for (const s of f.S) s.stop(); for (const a of f.son) a.disconnect(); }
  fon(h: FonHal): void {
    const o = this.fonHal; let ilk = false; this.fonHal = h; this.donuyor = h.guc > 0 && (h.guc >= o.guc - 0.005 || h.guc > 0.97); if (!this.hazir) return; if (!this.fon_) { if (!h.guc) return; this.fon_ = this.fonKur(); this.uyandir(); ilk = true; this.dugme(0.16); }
    const f = this.fon_, t = this.c.currentTime, gec = (p: AudioParam, v: number, tau: number): void => { if (ilk) p.value = v; else git(p, v, t, tau); }, yakin = 1 - kis((h.uzak - 0.1) / 0.3), dolu = h.yer === 'bos' ? 0 : 1; git(f.hiz.gain, this.donuyor ? 1 : 0, t, this.donuyor ? 0.2 : 0.28);
    const [yf, yg, yd, al] = ({ bos: [1100, 0, 0, 3200], deri: [1000, 0.5, 0.2, 3600], sac: [2300, 0.45, 0.3, 4000], kumas: [650, 0.55, 0.4, 2700] } as const)[h.yer];
    gec(f.yuk.gain, 0.94 + dolu * (0.01 + 0.02 * yakin), 0.22); /* önü kapanınca motor boşalır, devri çıkar */ gec(f.al.frequency, al, 0.15); gec(f.pan.pan, 0.35 * h.yan, 0.1);
    gec(f.havaU.gain, 0.105 * (0.75 + 0.25 * yakin), 0.15); gec(f.motU.gain, 0.0115, 0.15); if (dolu) { gec(f.yF.frequency, yf, 0.12); gec(f.yD.gain, yd, 0.12); } gec(f.yG.gain, yg * (0.5 + 0.5 * yakin), 0.12);
  }

  // ————— soğuk ve sıcak
  private isiHal: IsiSes = { C: 21, titre: 0, soluk: 0 }; private hava_: { g: GainNode; S: AudioScheduledSourceNode[] } | null = null; private sicak = false;
  isi(q: IsiSes): void {
    this.isiHal = q; if (!this.hazir) return; const t = this.c.currentTime, soguk = yum(15, -12, q.C), sic = yum(28, 43, q.C), h = this.hava_;
    if (h && ((this.sicak ? sic : soguk) <= 0)) { git(h.g.gain, 0, t, 0.4); for (const s of h.S) s.stop(t + 3); this.hava_ = null; } if (!this.hava_ && (soguk > 0 || sic > 0)) { this.sicak = sic > 0; this.hava_ = this.sicak ? this.ugultu() : this.ruzgar(); this.uyandir(); } if (this.hava_) git(this.hava_.g.gain, this.sicak ? sic : 0.25 + 0.75 * soguk, t, 0.6);
  }
  /** Kar havası: soluklanan, çok hafif hava. Tek yavaş eğri (`U`) hem gürlüğü hem köşeyi sürer: esinti artınca açılır, azalınca kapanıp neredeyse susar. Islık ve tıslama yok. */
  private ruzgar(): { g: GainNode; S: AudioScheduledSourceNode[] } {
    const g = this.kat(0, this.kuru), n = this.kaynak(this.B.gurultu, 0.8), a = this.suz('lowpass', 520, 0.5), b = this.suz('bandpass', 1000, 1), ga = this.kat(0.042, g), gb = this.kat(0.02, g), U = this.gezdir(0.03, ga.gain, 0.022), S = [n, U, this.gezdir(0.05, b.frequency, 160), this.gezdir(0.13, ga.gain, 0.011), this.gezdir(0.21, gb.gain, 0.006)]; n.connect(this.suz('highpass', 300, 0.5)).connect(a).connect(ga); n.connect(b).connect(gb); U.connect(this.kat(240, a.frequency)); U.connect(this.kat(260, b.frequency)); U.connect(this.kat(0.011, gb.gain)); return { g, S };
  }
  /** Sıcağın ağırlığı: neredeyse duyulmayan, ılık, durgun hava. */
  private ugultu(): { g: GainNode; S: AudioScheduledSourceNode[] } { const g = this.kat(0, this.kuru), n = this.kaynak(this.B.gurultu, 0.6), a = this.suz('lowpass', 330, 0.4), k = this.kat(0.03, g); n.connect(this.suz('highpass', 170, 0.5)).connect(a).connect(k); return { g, S: [n, this.gezdir(0.02, a.frequency, 90), this.gezdir(0.03, k.gain, 0.005), this.gezdir(0.17, k.gain, 0.005)] }; }
}
