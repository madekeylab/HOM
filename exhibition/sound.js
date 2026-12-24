// Synthesised key sounds, one character per switch family. Not recordings of the real boards.
let ac, noise;
export function wake() {
  try { ac ||= new (window.AudioContext || window.webkitAudioContext)(); ac.resume?.()?.catch?.(() => {}); } catch { return; }
  if (!noise) { noise = ac.createBuffer(1, ac.sampleRate * .2, ac.sampleRate); const d = noise.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; }
}
function hit(t, { f, q, g, d, type = 'bandpass' }) {
  const s = ac.createBufferSource(), b = ac.createBiquadFilter(), v = ac.createGain(); s.buffer = noise; s.playbackRate.value = .9 + Math.random() * .2;
  b.type = type; b.frequency.value = f; b.Q.value = q; v.gain.setValueAtTime(g, t); v.gain.exponentialRampToValueAtTime(.0001, t + d); s.connect(b).connect(v).connect(ac.destination); s.start(t); s.stop(t + d + .02);
}
function body(t, f, g, d) { const o = ac.createOscillator(), v = ac.createGain(); o.frequency.setValueAtTime(f * 1.35, t); o.frequency.exponentialRampToValueAtTime(f, t + .02); v.gain.setValueAtTime(g, t); v.gain.exponentialRampToValueAtTime(.0001, t + d); o.connect(v).connect(ac.destination); o.start(t); o.stop(t + d + .02); }
export function press(type, big) {
  if (!ac) return; const t = ac.currentTime, k = (big ? .72 : 1) * (.94 + Math.random() * .12);
  if (type === 'clicky') { hit(t, { f: 4600 * k, q: 3, g: .5, d: .012 }); hit(t + .012, { f: 1900 * k, q: 1.4, g: .5, d: .045 }); body(t + .012, 230 * k, .1, .05); }
  else if (type === 'topre') { hit(t, { f: 620 * k, q: 1.6, g: .85, d: .06 }); body(t, 150 * k, .3, .08); }
  else if (type === 'tactile') { hit(t, { f: 1250 * k, q: 1.5, g: .7, d: .05 }); body(t, 190 * k, .22, .06); }
  else { hit(t, { f: 950 * k, q: 1.8, g: .75, d: .045 }); body(t, 210 * k, .25, .065); }
}
export function release(type) { if (ac) hit(ac.currentTime, { f: type === 'clicky' ? 3400 : 1700, q: 2, g: .16, d: .02 }); }
