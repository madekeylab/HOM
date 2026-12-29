/** 원본 nobody `src/alet/tur.ts`에서 화면 도구와 소리가 쓰는 타입만 옮긴 것. */
export const cocukPay = (_yas: number): number => 0; // 이 작품에는 성인만 나온다
export type AletAd = 'fener' | 'su' | 'fon' | 'tuy';
export type AletGiden = { t: 'alet'; ad: AletAd | null; hemen: boolean } | { t: 'isi'; C: number };
export type AletGelen = { t: 'aletVar'; ad: AletAd[]; bekler?: AletAd[]; olmadi?: AletAd[] } | { t: 'aletKuruldu'; ad: AletAd } | { t: 'aletHazir'; ad: AletAd } | { t: 'aletOlmadi'; ad: AletAd } | { t: 'aletCalisiyor'; acik: boolean } | AletSes;
export interface AletSes { t: 'aletSes'; ad: 'fon' | 'su' | 'savur' | 'damla' | 'tik' | 'isi' | 'dis'; guc: number; uzak?: number; yer?: 'bos' | 'deri' | 'sac' | 'kumas'; yan?: number; sn?: number; adet?: number; C?: number; titre?: number; soluk?: number }
export interface AletArayuzu { gelen(m: AletGelen): void; yas(y: number): void; kaldir(): void }
export interface ArayuzOrtam { ana: HTMLElement; tuval: HTMLElement; dil: 'ko' | 'en'; yolla(m: AletGiden): void; soz?(acik: boolean): number }
