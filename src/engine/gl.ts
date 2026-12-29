/** WebGL2 도우미. */
export type GL = WebGL2RenderingContext;
export class Program {
  readonly p: WebGLProgram; private readonly loc = new Map<string, WebGLUniformLocation | null>(); private readonly gl: GL;
  constructor(gl: GL, vs: string, fs: string) {
    this.gl = gl; const mk = (t: number, s: string): WebGLShader => { const h = gl.createShader(t)!; gl.shaderSource(h, `#version 300 es\nprecision highp float;\nprecision highp sampler2D;\n${s}`); gl.compileShader(h); return h; };
    const v = mk(gl.VERTEX_SHADER, vs), f = mk(gl.FRAGMENT_SHADER, fs); this.p = gl.createProgram()!; gl.attachShader(this.p, v); gl.attachShader(this.p, f); gl.linkProgram(this.p);
    if (!gl.getProgramParameter(this.p, gl.LINK_STATUS)) throw new Error(`shader: ${gl.getShaderInfoLog(v) ?? ''}${gl.getShaderInfoLog(f) ?? ''}${gl.getProgramInfoLog(this.p) ?? ''}`);
  }
  use(): this { this.gl.useProgram(this.p); return this; }
  private at(n: string): WebGLUniformLocation | null { let l = this.loc.get(n); if (l === undefined) { l = this.gl.getUniformLocation(this.p, n); this.loc.set(n, l); } return l; }
  f(n: string, ...v: number[]): this { const l = this.at(n), g = this.gl; if (v.length === 1) g.uniform1f(l, v[0]); else if (v.length === 2) g.uniform2f(l, v[0], v[1]); else if (v.length === 3) g.uniform3f(l, v[0], v[1], v[2]); else g.uniform4f(l, v[0], v[1], v[2], v[3]); return this; }
  tex(n: string, unit: number, t: WebGLTexture): this { const g = this.gl; g.activeTexture(g.TEXTURE0 + unit); g.bindTexture(g.TEXTURE_2D, t); g.uniform1i(this.at(n), unit); return this; }
}
export function texture(gl: GL, src: TexImageSource | null, o: { mip?: boolean; premul?: boolean; w?: number; h?: number; fmt?: [number, number, number] } = {}): WebGLTexture {
  const t = gl.createTexture()!; gl.bindTexture(gl.TEXTURE_2D, t); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, !!o.premul); gl.pixelStorei(gl.UNPACK_COLORSPACE_CONVERSION_WEBGL, gl.NONE);
  const [i, f, y] = o.fmt ?? [gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE]; if (src) gl.texImage2D(gl.TEXTURE_2D, 0, i, f, y, src); else gl.texImage2D(gl.TEXTURE_2D, 0, i, o.w!, o.h!, 0, f, y, null);
  gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, o.mip ? gl.LINEAR_MIPMAP_LINEAR : gl.LINEAR); if (o.mip) gl.generateMipmap(gl.TEXTURE_2D); return t;
}
export class Target {
  tex!: WebGLTexture; readonly fb: WebGLFramebuffer; w = 0; h = 0; private rb: WebGLRenderbuffer | null = null; private readonly gl: GL; private readonly fmt?: [number, number, number]; private readonly depth: boolean;
  constructor(gl: GL, fmt?: [number, number, number], depth = false) { this.gl = gl; this.fmt = fmt; this.depth = depth; this.fb = gl.createFramebuffer()!; }
  size(w: number, h: number): void {
    if (w === this.w && h === this.h) return; const { gl } = this; if (this.tex) gl.deleteTexture(this.tex); this.w = w; this.h = h; this.tex = texture(gl, null, { w, h, fmt: this.fmt }); gl.bindFramebuffer(gl.FRAMEBUFFER, this.fb); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, this.tex, 0);
    if (this.depth) { if (this.rb) gl.deleteRenderbuffer(this.rb); this.rb = gl.createRenderbuffer(); gl.bindRenderbuffer(gl.RENDERBUFFER, this.rb); gl.renderbufferStorage(gl.RENDERBUFFER, gl.DEPTH_COMPONENT24, w, h); gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, this.rb); }
  }
  bind(): void { const { gl } = this; gl.bindFramebuffer(gl.FRAMEBUFFER, this.fb); gl.viewport(0, 0, this.w, this.h); }
}
