import { useEffect, useMemo, useRef, useState, type HTMLAttributes, type ReactNode } from "react";
import { motion, useReducedMotion } from "motion/react";
import { cn } from "@/lib/cn";

export interface AnimatedGradientProps extends Omit<HTMLAttributes<HTMLDivElement>, "children"> {
  /**
   * Colour ramp, darkest first. The first colour is the shadow / base tone, the rest are blended in as the
   * flowing noise field gets brighter. Hex strings (`#rrggbb`), 2 to 6 stops.
   */
  colors: string[];
  /** Flow speed multiplier. `1` is a slow drift, `2` is twice as fast. */
  speed?: number;
  /** Size of the swirls: higher values give smaller, busier shapes. */
  scale?: number;
  /** Optional second hue that shows up in patches along the darker edges of the ribbons. */
  accent?: string;
  /** How strongly the accent shows (0-1). */
  accentAmount?: number;
  /** How strongly the noise is folded into itself (0 = soft clouds, 1.5 = silky ribbons). */
  warp?: number;
  /** Share of the height (0-1) measured from the top that fades to the base colour. */
  topFade?: number;
  /** Seconds the gradient takes to rise in from the bottom edge on mount. `0` shows it immediately. */
  reveal?: number;
  /** Starting offset in seconds, so two instances do not look identical. */
  seed?: number;
  /** Render a single still frame instead of animating. Always on under `prefers-reduced-motion`. */
  paused?: boolean;
  /** Content layered above the gradient. */
  children?: ReactNode;
}

const VERT = `attribute vec2 p; varying vec2 v; void main(){ v = p*0.5+0.5; gl_Position = vec4(p,0.,1.); }`;

const FRAG = `
precision mediump float;
varying vec2 v;
uniform float t, scale, warp, topFade, aspect;
uniform vec3 c[6];
uniform vec3 accent;
uniform float accentAmt;
uniform int n;
float h(vec2 p){ return fract(sin(dot(p, vec2(127.1,311.7)))*43758.5453); }
float noise(vec2 p){
  vec2 i = floor(p), f = fract(p); f = f*f*(3.-2.*f);
  return mix(mix(h(i), h(i+vec2(1,0)), f.x), mix(h(i+vec2(0,1)), h(i+vec2(1,1)), f.x), f.y);
}
float fbm(vec2 p){
  float a = .5, s = 0.;
  for (int i = 0; i < 3; i++){ s += a*noise(p); p = p*2.02 + vec2(1.7, 9.2); a *= .5; }
  return s;
}
vec3 ramp(float f){
  float x = clamp(f, 0., .999) * float(n-1);
  vec3 col = c[0];
  for (int i = 0; i < 5; i++){
    if (i < n-1){ col = (x >= float(i)) ? mix(c[i], c[i+1], smoothstep(0., 1., x - float(i))) : col; }
  }
  return col;
}
void main(){
  vec2 uv = vec2(v.x*aspect, 1.-v.y) * scale * .62;
  vec2 q = vec2(fbm(uv + vec2(0., t*.25)), fbm(uv + vec2(5.2, 1.3) - t*.18));
  vec2 r = vec2(fbm(uv + warp*2.2*q + vec2(1.7, 9.2) + t*.12), fbm(uv + warp*2.2*q + vec2(8.3, 2.8) - t*.1));
  float f = fbm(uv + warp*2.2*r);
  f = smoothstep(.26, .6, f);
  float fromTop = 1. - v.y;
  float mask = smoothstep(topFade*.25, topFade*.25 + .3, fromTop);
  float tint = smoothstep(.54, .68, r.y) * smoothstep(.04, .3, f) * (1. - smoothstep(.6, .9, f)) * accentAmt * .8;
  vec3 col = mix(ramp(f), accent, tint);
  gl_FragColor = vec4(mix(c[0], col, mask), 1.);
}`;

const toRgb = (hex: string): [number, number, number] => {
  const m = hex.replace("#", "");
  const full = m.length === 3 ? m.replace(/./g, (d) => d + d) : m;
  const n = parseInt(full, 16);
  return [((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255];
};

/**
 * Flowing, domain-warped colour field rendered with WebGL. Swirling ribbons of `colors` drift over the base
 * colour (the first entry). Falls back to a static CSS gradient when WebGL is unavailable.
 */
export function AnimatedGradient({
  colors,
  speed = 1,
  scale = 1.0,
  warp = 1,
  accent,
  accentAmount = 0.8,
  topFade = 0.3,
  seed = 0,
  reveal = 1.2,
  paused,
  className,
  style,
  children,
  ...props
}: AnimatedGradientProps) {
  const reduced = useReducedMotion();
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [fallback, setFallback] = useState(false);
  const frozen = paused || reduced;
  const key = colors.join("|");
  const rgb = useMemo(() => colors.slice(0, 6).map(toRgb), [colors]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const gl = canvas.getContext("webgl", { antialias: false, alpha: false });
    if (!gl) {
      setFallback(true);
      return;
    }
    const compile = (type: number, src: string) => {
      const s = gl.createShader(type)!;
      gl.shaderSource(s, src);
      gl.compileShader(s);
      return s;
    };
    const prog = gl.createProgram()!;
    gl.attachShader(prog, compile(gl.VERTEX_SHADER, VERT));
    gl.attachShader(prog, compile(gl.FRAGMENT_SHADER, FRAG));
    gl.linkProgram(prog);
    if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) {
      setFallback(true);
      return;
    }
    gl.useProgram(prog);
    const buf = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, buf);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
    const loc = gl.getAttribLocation(prog, "p");
    gl.enableVertexAttribArray(loc);
    gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
    const u = (name: string) => gl.getUniformLocation(prog, name);
    const flat = new Float32Array(18);
    rgb.forEach((col, i) => flat.set(col, i * 3));
    gl.uniform3fv(u("c"), flat);
    gl.uniform1i(u("n"), rgb.length);
    gl.uniform1f(u("scale"), scale);
    gl.uniform1f(u("warp"), warp);
    gl.uniform3fv(u("accent"), new Float32Array(accent ? toRgb(accent) : rgb[0]));
    gl.uniform1f(u("accentAmt"), accent ? accentAmount : 0);
    gl.uniform1f(u("topFade"), topFade);

    const resize = () => {
      const w = Math.max(2, Math.round(canvas.clientWidth / 4));
      const hh = Math.max(2, Math.round(canvas.clientHeight / 4));
      if (canvas.width !== w || canvas.height !== hh) {
        canvas.width = w;
        canvas.height = hh;
      }
      gl.viewport(0, 0, w, hh);
      gl.uniform1f(u("aspect"), canvas.clientWidth / Math.max(1, canvas.clientHeight));
    };
    const draw = (time: number) => {
      resize();
      gl.uniform1f(u("t"), time);
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    };
    let raf = 0;
    const start = performance.now();
    const loop = (now: number) => {
      draw(seed + ((now - start) / 1000) * speed);
      raf = requestAnimationFrame(loop);
    };
    if (frozen) draw(seed + 2.5);
    else raf = requestAnimationFrame(loop);
    const ro = new ResizeObserver(() => frozen && draw(seed + 2.5));
    ro.observe(canvas);
    return () => {
      cancelAnimationFrame(raf);
      ro.disconnect();
    };
  }, [key, rgb, speed, scale, warp, accent, accentAmount, topFade, seed, frozen]);

  const [c1, c2 = c1, c3 = c2] = colors.slice(1);
  const hh = Math.round(70 + (0.6 - Math.min(topFade, 0.6)) * 55);
  const layers = [
    `radial-gradient(ellipse 55% ${hh + 5}% at 14% 100%, ${c3}, transparent 72%)`,
    `radial-gradient(ellipse 50% ${hh}% at 52% 105%, ${c2}, transparent 72%)`,
    `radial-gradient(ellipse 50% ${hh + 10}% at 92% 100%, ${accent ?? c3}, transparent 72%)`,
    `radial-gradient(ellipse 90% ${hh}% at 50% 110%, ${c1}, transparent 80%)`,
  ].join(", ");
  const fadeEnd = Math.min(0.95, topFade * 0.4 + 0.5);
  const topMask = `linear-gradient(to bottom, transparent ${topFade * 40}%, #000 ${fadeEnd * 100}%)`;

  return (
    <div
      className={cn("relative isolate overflow-hidden", className)}
      style={{ backgroundColor: colors[0], ...style }}
      {...props}
    >
      {!fallback && (
        <motion.canvas
          ref={canvasRef}
          aria-hidden
          className="absolute inset-0 size-full"
          initial={reveal && !reduced ? { clipPath: "inset(100% 0 0 0)", opacity: 0.4 } : false}
          animate={{ clipPath: "inset(0% 0 0 0)", opacity: 1 }}
          transition={{ duration: reveal, ease: [0.22, 1, 0.36, 1] }}
        />
      )}
      {fallback && (
        <motion.div
          aria-hidden
          className="absolute inset-0"
          style={{ maskImage: topMask, WebkitMaskImage: topMask }}
          initial={reveal && !reduced ? { clipPath: "inset(100% 0 0 0)" } : false}
          animate={{ clipPath: "inset(0% 0 0 0)" }}
          transition={{ duration: reveal, ease: [0.22, 1, 0.36, 1] }}
        >
          <motion.div
            className="absolute inset-[-8%]"
            style={{ background: layers }}
            animate={frozen ? undefined : { x: ["0%", "3%", "-3%", "0%"], y: ["0%", "-3%", "2%", "0%"], scale: [1, 1.06, 1.02, 1] }}
            transition={{ duration: 18 / Math.max(speed, 0.1), repeat: Infinity, ease: "easeInOut", delay: -seed }}
          />
        </motion.div>
      )}
      {children && <div className="relative z-10 size-full">{children}</div>}
    </div>
  );
}
