/**
 * TANELER (saf; Web Audio istemez, Node'da da koşar): bütün kısa sesler iki yapı taşından toplanır, sabit perdeli hiçbir şey yok.
 *   gur  süzülmüş gürültü vuruşu: bandı kayar, zarfı yumuşak açılır, sonu sıfıra iner
 *   ton  kayan ton, gürültüyle yoğrulmuş: çıplak sinüs duyulmaz
 *   kabarcik  Minnaert: yarıçaptan perde ve sönüm, sönerken perdesi yükselir
 * `Kume` bir öbek taneyi tek stereo diziye toplar; her tane bütündür, küme nereye konursa konsun çıt olmaz.
 */
export type Rasgele = () => number;
/** mulberry32 */ export const rasgele = (tohum: number): Rasgele => { let a = tohum >>> 0; return () => { a = (a + 0x6d2b79f5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; };
/** Yarıçap (mm) → [Hz, sönüm 1/sn]. */ export const minnaert = (mm: number): [number, number] => { const r = mm / 1000; return [3.26 / r, 0.13 / r + 0.0072 * r ** -1.5]; };
/** Gürültü taşıyıcısı: xorshift, −1…1. */ let K = 0x9e3779b9; const beyaz = (): number => { K ^= K << 13; K ^= K >>> 17; K ^= K << 5; return K / 2147483648; };

export interface Gur { /** başı, süresi, açılışı, sönümü (sn) */ t: number; sn: number; ac: number; son: number; /** bandın başı ve sonu, Hz */ f0: number; f1?: number; q?: number; /** rms */ guc: number; /** −1 sol … 1 sağ */ yan?: number; /** bant yerine alçak geçiren */ pes?: boolean }

export class Kume {
  readonly L: Float32Array; readonly R: Float32Array; readonly n: number; readonly sr: number; /** Uç uca dönen döngü: taşan tane başa sarar. */ readonly dongu: boolean;
  constructor(sr: number, sn: number, dongu = false) { this.sr = sr; this.n = Math.ceil(sr * sn); this.dongu = dongu; this.L = new Float32Array(this.n); this.R = new Float32Array(this.n); }
  private yer(t: number, sn: number): [number, number] { const a = Math.max(0, Math.round(t * this.sr)), n = Math.max(8, Math.round(sn * this.sr)); return [a, this.dongu ? n : Math.min(n, this.n - a)]; }
  private kat(yan: number): [number, number] { const a = ((Math.max(-1, Math.min(1, yan)) + 1) * Math.PI) / 4; return [1.4142 * Math.cos(a), 1.4142 * Math.sin(a)]; }

  gur(o: Gur): this {
    const { sr, L, R, n: N } = this, [a, n] = this.yer(o.t, Math.min(o.sn, o.ac + 6.5 * o.son) /* ötesi duyulmaz */), q = o.q ?? 0.8, f1 = o.f1 ?? o.f0, [l, r] = this.kat(o.yan ?? 0), ac = Math.max(4, o.ac * sr), bitis = Math.max(6, 0.22 * n), e0 = Math.exp(-1 / (o.son * sr)), kay = Math.log(f1 / o.f0) / n; if (n < 8) return this;
    let z1 = 0, z2 = 0, e = 1, g = 0, k = 1 / q, a1 = 0, kat = 0; const guc = o.guc * 1.73; // 1,73: düzgün dağılımın rms'i 1 olsun
    for (let i = 0, j = a; i < n; i++, j++) {
      if ((i & 15) === 0) { const f = Math.min(0.42 * sr, o.f0 * Math.exp(kay * i)); g = Math.tan((Math.PI * f) / sr); a1 = 1 / (1 + g * (g + k)); kat = guc * Math.sqrt((0.5 * sr) / (1.571 * f * (o.pes ? 1 : k) + 1)) * (o.pes ? 1 : k); }
      const x = beyaz(), v3 = x - z2, v1 = a1 * (z1 + g * v3), v2 = z2 + g * v1; z1 = 2 * v1 - z1; z2 = 2 * v2 - z2;
      let z = kat * (o.pes ? v2 : v1); if (i < ac) { const u = i / ac; z *= u * u * (3 - 2 * u); } else { e *= e0; z *= e; } const kal = n - i; if (kal < bitis) z *= kal / bitis; if (j >= N) j -= N; L[j] += l * z; R[j] += r * z;
    }
    return this;
  }
  /** kir: 0 çıplak ton … 1 yalnız gürültüyle çarpılmış. */
  ton(t: number, sn: number, ac: number, son: number, f0: number, f1: number, guc: number, yan = 0, kir = 0.7): this {
    const { sr, L, R, n: N } = this, [a, n] = this.yer(t, sn), [l, r] = this.kat(yan), A = Math.max(4, ac * sr), bitis = Math.max(6, 0.25 * n), e0 = Math.exp(-1 / (son * sr)), kay = Math.log(f1 / f0) / n, w = (2 * Math.PI * f0) / sr, p = 1 - Math.exp(-0.9 * w); let fz = 0, y = 0, y2 = 0, e = 1; if (n < 8) return this;
    for (let i = 0, j = a; i < n; i++, j++) { fz += w * Math.exp(kay * i); y += p * (beyaz() - y); y2 += p * (y - y2); let z = guc * 1.41 * Math.sin(fz) * (1 - kir + (kir * 3.4 * y2) / Math.sqrt(p)); if (i < A) z *= i / A; else { e *= e0; z *= e; } const kal = n - i; if (kal < bitis) z *= kal / bitis; if (j >= N) j -= N; L[j] += l * z; R[j] += r * z; }
    return this;
  }
  kabarcik(t: number, mm: number, guc: number, yan = 0, /** perdenin sönüm süresince yükselişi */ xi = 0.12, /** sönümün katı: 1 serbest kabarcık; < 1 birikintinin çukurunda uzayan */ son = 1): this {
    const { sr, L, R, n: N } = this, [f, d0] = minnaert(mm), d = d0 * son, [a, n] = this.yer(t, Math.min(0.12, 5 / d)), [l, r] = this.kat(yan), w = (2 * Math.PI * Math.min(f, 0.4 * sr)) / sr, dd = d / sr, e0 = Math.exp(-dd), ac = Math.max(6, (0.9 * sr) / f) /* bir dönemde açılır: kısası çıt */, bitis = Math.max(6, 0.2 * n); let e = guc, fz = 0; if (n < 8) return this;
    for (let i = 0, j = a; i < n; i++, j++) { fz += w * (1 + xi * dd * i); e *= e0; let z = e * Math.sin(fz); if (i < ac) z *= i / ac; const kal = n - i; if (kal < bitis) z *= kal / bitis; if (j >= N) j -= N; L[j] += l * z; R[j] += r * z; }
    return this;
  }
}

/** Pembe gürültü (her sekizlide eşit güç: hava böyle duyulur), stereo, iki kanal bağımsız, rms ~0,25. Sonu başına kaynar: döngünün eki duyulmaz. */
export function* gurultu(...K: Float32Array[]): Generator<void> { const X = 4096, bas = new Float32Array(X); for (const d of K) { let a = 0, b = 0, c = 0; for (let i = -X; i < d.length; i++) { const w = beyaz(); a = 0.99765 * a + 0.099 * w; b = 0.963 * b + 0.2965 * w; c = 0.57 * c + 1.0527 * w; const y = 0.18 * (a + b + c + 0.1848 * w); if (i < 0) bas[i + X] = y; else d[i] = y; if ((i & 8191) === 0) yield; } for (let i = 0; i < X; i++) { const u = (i / X) * (Math.PI / 2), j = d.length - X + i; d[j] = d[j] * Math.cos(u) + bas[i] * Math.sin(u); } } }
/** Gezinti: rastgele noktalar arası yumuşak eğri, −1…1, uç uca döner. Yavaş çalınınca süzgeçleri ve gürlüğü gezdirir. */ export function gezinti(d: Float32Array, nokta: number, r: Rasgele): void { const P = Array.from({ length: nokta }, () => 2 * r() - 1), n = d.length, al = (k: number): number => P[(k + nokta) % nokta]; for (let i = 0; i < n; i++) { const x = (i * nokta) / n, k = Math.floor(x), u = x - k, a = al(k - 1), b = al(k), c = al(k + 1), e = al(k + 2); d[i] = Math.max(-1, Math.min(1, b + 0.5 * u * (c - a + u * (2 * a - 5 * b + 4 * c - e + u * (3 * (b - c) + e - a))))); } }

/** Motorun dönüşü, 1/sn (anma hızında). */ export const DONUS = 265, TUR = 660;
/**
 * FÖNÜN MOTORU, bir döngü (`TUR` devir): dönüşün ilk katları, her birinin gürlüğü ve evresi ayrı gezinir; en üstte kanatların payı, evresi o kadar oynar ki çizgi değil ince bir bant olur.
 * Vuruş, çıtırtı, gürültü çarpımı yok (böcek vızıltısı oradan geliyordu). Döngünün çalınış hızı motorun hızıdır.
 */
export function* motor(d: Float32Array, r: Rasgele): Generator<void> {
  const n = d.length; for (const [h, g, nokta, ev] of [[1, 0.42, 7, 0.4], [2, 0.5, 9, 0.5], [3, 0.12, 12, 0.6], [7, 0.05, 230, 3]] as const) { const E = new Float32Array(1024), A = new Float32Array(1024); gezinti(E, nokta, r); gezinti(A, nokta + 5, r); yield; for (let i = 0; i < n; i++) { const u = (i * 1024) / n, k = u | 0, v = u - k, k1 = (k + 1) & 1023; d[i] += g * (0.75 + 0.25 * (A[k] + v * (A[k1] - A[k]))) * Math.sin((2 * Math.PI * h * i * TUR) / n + ev * (E[k] + v * (E[k1] - E[k]))); if ((i & 8191) === 0) yield; } }
}
/** Yanakta koşan dalganın kırpışması, 0…1: sn'de ~10 tepe, aralığı ve boyu her seferinde başka, uç uca döner. */
export function dalga(d: Float32Array, tepe: number, r: Rasgele): void { const n = d.length, B: number[] = []; let t = 0; for (let k = 0; k < tepe; k++) { B.push(t); t += 0.7 + 0.6 * r(); } B.push(t); for (let k = 0; k < tepe; k++) { const a = Math.floor((B[k] / t) * n), b = Math.floor((B[k + 1] / t) * n), g = 0.3 + 0.7 * r(), s = 0.3 + 0.2 * r(); for (let i = a; i < b; i++) { const u = (i - a) / (b - a), v = u < s ? u / s : (1 - u) / (1 - s); d[i] = g * v * v * (3 - 2 * v); } } }
