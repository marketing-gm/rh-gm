"use client";

import { useEffect, useRef, type MutableRefObject } from "react";

/**
 * Montanha dos valores: um relevo 3D em malha (como a do slide de encerramento, só que menor),
 * com grade no chão, cume que cresce, trilha dourada que acende conforme a rolagem e a bandeira
 * no topo. É só desenho (canvas): o texto e o contador ficam no HTML ao lado.
 *
 * `estado.p` é a posição na subida: 0 = pé da montanha, 1 a N = cada valor, N + 1 = topo.
 * O pai recebe a função de desenhar por `aoPronto` e a chama quando a rolagem muda.
 */

const clamp = (v: number) => Math.min(1, Math.max(0, v));
const ease = (v: number) => {
  const a = clamp(v);
  return a * a * (3 - 2 * a);
};

// [x, z, altura, abertura x, abertura z]
const PICOS: [number, number, number, number, number][] = [
  [-0.64, 0.03, 0.61, 0.78, 0.65],
  [-0.05, -0.25, 1.32, 0.79, 0.76],
  [0.57, 0.12, 0.73, 0.65, 0.71],
  [-0.84, 0.41, 0.34, 0.56, 0.44],
  [0.83, -0.34, 0.46, 0.5, 0.51],
  [0.04, 0.52, 0.55, 0.65, 0.57],
];

function altura(x: number, z: number) {
  const borda = ease((1.25 - Math.abs(x)) / 0.28) * ease((0.94 - Math.abs(z)) / 0.24);
  let cume = 0;
  for (const [cx, cz, h, sx, sz] of PICOS) {
    const r = Math.hypot((x - cx) / sx, (z - cz) / sz);
    cume = Math.max(cume, h * Math.pow(Math.max(0, 1 - r * 0.74), 1.15));
  }
  const rugas = 0.029 * Math.sin(x * 24 + z * 19) + 0.034 * Math.cos(x * 16 - z * 12) + 0.021 * Math.sin(x * 37 - z * 22);
  return Math.max(0, (cume + rugas) * borda);
}

const COLUNAS = 28;
const LINHAS = 20;
const vertices: [number, number, number][] = [];
const triangulos: [number, number, number][] = [];
for (let iz = 0; iz <= LINHAS; iz++) {
  for (let ix = 0; ix <= COLUNAS; ix++) {
    const x = -1.25 + (ix / COLUNAS) * 2.5;
    const z = -0.94 + (iz / LINHAS) * 1.88;
    vertices.push([x, altura(x, z), z]);
  }
}
for (let iz = 0; iz < LINHAS; iz++) {
  for (let ix = 0; ix < COLUNAS; ix++) {
    const a = iz * (COLUNAS + 1) + ix;
    const c = a + COLUNAS + 1;
    triangulos.push([a, c, a + 1], [c, c + 1, a + 1]);
  }
}
const cume = vertices.reduce((m, v) => (v[1] > m[1] ? v : m));

/** Trilha de (x, z): do pé da montanha até o cume, sempre subindo. */
const TRILHA: [number, number][] = [
  [0.2, 0.85], [0.09, 0.7], [0.2, 0.56], [0.16, 0.43], [0.05, 0.32], [0.15, 0.19],
  [0.01, 0.07], [0.04, -0.03], [-0.14, -0.08], [-0.07, -0.17], [cume[0], cume[2]],
];

/** Posição (0 a 1) da trilha em que fica cada checkpoint (os valores) e o topo. */
function ao(t: number): [number, number] {
  const seg = clamp(t) * (TRILHA.length - 1);
  const i = Math.min(TRILHA.length - 2, Math.floor(seg));
  const f = seg - i;
  return [TRILHA[i][0] + (TRILHA[i + 1][0] - TRILHA[i][0]) * f, TRILHA[i][1] + (TRILHA[i + 1][1] - TRILHA[i][1]) * f];
}

export default function MontanhaTech({ estado, aoPronto, total }: { estado: MutableRefObject<{ p: number }>; aoPronto: (desenhar: (() => void) | null) => void; total: number }) {
  const ref = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = ref.current;
    const ctx = canvas?.getContext("2d");
    if (!canvas || !ctx) return;
    const parado = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const crescimento = { v: parado ? 1 : 0 };
    const fonte = getComputedStyle(canvas).getPropertyValue("--font-display").trim() || "system-ui, sans-serif";
    let anim = 0;

    function desenho() {
      const c = ref.current;
      if (!c || !ctx) return;
      const b = c.getBoundingClientRect();
      if (!b.width || !b.height) return;
      const w = b.width;
      const h = b.height;
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      if (c.width !== Math.round(w * dpr) || c.height !== Math.round(h * dpr)) {
        c.width = Math.round(w * dpr);
        c.height = Math.round(h * dpr);
      }
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, w, h);

      const p = estado.current.p;
      const prog = clamp(p / (total + 1)); // 0 a 1 ao longo de toda a subida
      const grow = crescimento.v;
      const larga = w / h > 1.25;
      const unit = larga ? Math.min(w * 0.17, h * 0.4) : Math.min(w * 0.275, h * 0.28);
      const cx = larga ? w * 0.66 : w * 0.5;
      const base = larga ? h * 0.84 : h * 0.72;
      const yaw = -0.5 + prog * 0.4; // gira devagar enquanto sobe
      const cosY = Math.cos(yaw), sinY = Math.sin(yaw);
      const tilt = 0.43, cosT = Math.cos(tilt), sinT = Math.sin(tilt);
      const piso = (x: number, z: number) => 0.074 + Math.abs(x + 0.05) * 0.075 + (z + 0.94) * 0.064;
      const sobe = (x: number, z: number) => ease((grow - piso(x, z)) / 0.73);
      const proj = (x: number, y: number, z: number) => {
        const lat = x * cosY - z * sinY;
        const fundo = x * sinY + z * cosY;
        const vy = y * cosT - fundo * sinT;
        const prof = fundo * cosT + y * sinT;
        const persp = 3.8 / (3.8 - prof);
        return { x: cx + lat * unit * persp, y: base - vy * unit * persp, depth: prof };
      };
      const poli = (pts: { x: number; y: number }[]) => {
        ctx.beginPath();
        ctx.moveTo(pts[0].x, pts[0].y);
        for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i].x, pts[i].y);
        ctx.closePath();
      };
      const linha = (a: { x: number; y: number }, bb: { x: number; y: number }) => {
        ctx.beginPath();
        ctx.moveTo(a.x, a.y);
        ctx.lineTo(bb.x, bb.y);
        ctx.stroke();
      };

      // Grade no chão
      ctx.lineWidth = 0.8;
      ctx.strokeStyle = "rgba(120,170,235,.20)";
      for (let i = -8; i <= 8; i++) {
        linha(proj(i * 0.17, -0.022, -1.04), proj(i * 0.17, -0.022, 0.98));
        if (i >= -6 && i <= 6) linha(proj(-1.36, -0.022, i * 0.17), proj(1.36, -0.022, i * 0.17));
      }

      // Relevo
      const vs = vertices.map(([x, y, z]) => [x, y * sobe(x, z), z] as [number, number, number]);
      const vw = vs.map(([x, y, z]) => proj(x, y, z));
      const faces = triangulos.map((ids) => ({ ids, d: (vw[ids[0]].depth + vw[ids[1]].depth + vw[ids[2]].depth) / 3 })).sort((a, bb) => a.d - bb.d);
      const paleta = [[8, 24, 58], [14, 40, 90], [30, 70, 135], [86, 104, 150]];
      ctx.lineJoin = "round";
      ctx.lineWidth = 0.5;
      for (const { ids } of faces) {
        const [a, bb, cc] = ids.map((id) => vs[id]);
        const el = (a[1] + bb[1] + cc[1]) / 3;
        if (el < 0.009) continue;
        const u = bb.map((e, i) => e - a[i]);
        const v = cc.map((e, i) => e - a[i]);
        const nx = u[1] * v[2] - u[2] * v[1], ny = u[2] * v[0] - u[0] * v[2], nz = u[0] * v[1] - u[1] * v[0];
        const luz = Math.max(0, (nx * -0.54 + ny * 0.78 + nz * 0.3) / (Math.hypot(nx, ny, nz) || 1));
        const estrato = el > 0.86 ? 3 : el > 0.59 ? 2 : el > 0.31 ? 1 : 0;
        const [r, g, bl] = paleta[estrato];
        const brilho = ease((el - 0.62) / 0.66) * luz; // o alto pega um brilho quente
        ctx.fillStyle = `rgb(${Math.floor(r + luz * 46 + brilho * 70)},${Math.floor(g + luz * 52 + brilho * 52)},${Math.floor(bl + luz * 56 - brilho * 12)})`;
        ctx.strokeStyle = luz > 0.68 ? "rgba(170,205,245,.30)" : "rgba(120,165,225,.14)";
        poli(ids.map((id) => vw[id]));
        ctx.fill();
        ctx.stroke();
      }

      // Trilha: já percorrida (dourada) e a que falta (pontilhada)
      const alt = (x: number, z: number) => altura(x, z) * sobe(x, z) + 0.06;
      const t = clamp(prog);
      const passos = 56;
      const rota = (de: number, ate: number) => {
        ctx.beginPath();
        for (let i = 0; i <= passos; i++) {
          const [x, z] = ao(de + ((ate - de) * i) / passos);
          const pt = proj(x, alt(x, z), z);
          if (i === 0) ctx.moveTo(pt.x, pt.y);
          else ctx.lineTo(pt.x, pt.y);
        }
        ctx.stroke();
      };
      if (grow > 0.5) {
        ctx.save();
        ctx.lineCap = "round";
        ctx.lineJoin = "round";
        ctx.setLineDash([1, 6]);
        ctx.lineWidth = 1.6;
        ctx.strokeStyle = "rgba(255,255,255,.55)";
        rota(t, 1);
        ctx.setLineDash([]);
        ctx.lineWidth = 2.6;
        ctx.strokeStyle = "#f2b01e";
        ctx.shadowColor = "#f2b01e";
        ctx.shadowBlur = 10;
        rota(0, t);
        ctx.restore();

        // Checkpoints (os valores)
        for (let n = 1; n <= total; n++) {
          const [x, z] = ao(n / (total + 1));
          const pt = proj(x, alt(x, z), z);
          const feito = p >= n - 0.01;
          ctx.save();
          ctx.beginPath();
          ctx.arc(pt.x, pt.y, feito ? 6.5 : 5.5, 0, Math.PI * 2);
          ctx.fillStyle = feito ? "#f2b01e" : "#0f2859";
          ctx.strokeStyle = feito ? "#ffeeba" : "rgba(255,255,255,.75)";
          ctx.lineWidth = 1.6;
          if (feito) {
            ctx.shadowColor = "#f2b01e";
            ctx.shadowBlur = 9;
          }
          ctx.fill();
          ctx.stroke();
          ctx.restore();
          ctx.font = `800 ${larga ? 11 : 12}px ${fonte}`;
          ctx.fillStyle = feito ? "#ffeeba" : "rgba(255,255,255,.7)";
          ctx.textAlign = "left";
          ctx.fillText(String(n).padStart(2, "0"), pt.x + 10, pt.y + 4);
        }

        // O ponto que sobe (seta que aponta a direção da trilha)
        const [x0, z0] = ao(t);
        const [x1, z1] = ao(Math.min(1, t + 0.03));
        const [x2, z2] = ao(Math.max(0, t - 0.03));
        const cab = proj(x0, alt(x0, z0), z0);
        const frente = proj(x1, alt(x1, z1), z1);
        const tras = proj(x2, alt(x2, z2), z2);
        const ang = Math.atan2(frente.y - tras.y, frente.x - tras.x);
        const s = larga ? 11 : 13;
        ctx.save();
        ctx.translate(cab.x, cab.y);
        ctx.rotate(ang);
        ctx.shadowColor = "#ffe0a6";
        ctx.shadowBlur = 14;
        ctx.fillStyle = "#fff4d2";
        poli([{ x: s * 0.6, y: 0 }, { x: -s * 0.6, y: -s * 0.46 }, { x: -s * 0.34, y: 0 }, { x: -s * 0.6, y: s * 0.46 }]);
        ctx.fill();
        ctx.restore();
      }

      // Bandeira no cume
      const bandeira = ease((p - total) / 1);
      if (grow > 0.9 && bandeira > 0.01) {
        const s = proj(cume[0], cume[1] * sobe(cume[0], cume[2]), cume[2]);
        const comp = Math.max(26, Math.min(48, unit * 0.34)) * bandeira;
        const larg = comp * 0.82 * ease((bandeira - 0.4) / 0.6);
        const topo = s.y - comp;
        const ponta = s.x + comp * 0.07;
        ctx.save();
        ctx.globalAlpha = bandeira;
        ctx.lineWidth = larga ? 1.7 : 2;
        ctx.strokeStyle = "#fff0c2";
        ctx.shadowColor = "#f2b01e";
        ctx.shadowBlur = 8;
        linha(s, { x: ponta, y: topo });
        if (larg > 0.6) {
          const bar = comp * 0.32;
          const ouro = ctx.createLinearGradient(ponta, topo, ponta + larg, topo + bar);
          ouro.addColorStop(0, "#ffe6a8");
          ouro.addColorStop(0.6, "#e79e00");
          ouro.addColorStop(1, "#f7bb2e");
          ctx.fillStyle = ouro;
          ctx.beginPath();
          ctx.moveTo(ponta, topo + 1);
          ctx.bezierCurveTo(ponta + larg * 0.37, topo - bar * 0.25, ponta + larg * 0.7, topo + bar * 0.36, ponta + larg, topo + bar * 0.06);
          ctx.lineTo(ponta + larg * 0.84, topo + bar * 0.59);
          ctx.lineTo(ponta + larg, topo + bar * 1.13);
          ctx.bezierCurveTo(ponta + larg * 0.66, topo + bar * 1.36, ponta + larg * 0.32, topo + bar * 0.78, ponta, topo + bar);
          ctx.closePath();
          ctx.fill();
        }
        ctx.restore();
      }
    }

    aoPronto(desenho);
    const aoRedimensionar = () => desenho();
    window.addEventListener("resize", aoRedimensionar);
    const ro = "ResizeObserver" in window ? new ResizeObserver(desenho) : null;
    ro?.observe(canvas);

    // A montanha "cresce" quando a seção aparece
    let iniciou = parado;
    const io = new IntersectionObserver(
      ([e]) => {
        if (!e.isIntersecting || iniciou) return;
        iniciou = true;
        const t0 = performance.now();
        const passo = (agora: number) => {
          crescimento.v = clamp((agora - t0) / 1900);
          desenho();
          if (crescimento.v < 1) anim = requestAnimationFrame(passo);
        };
        anim = requestAnimationFrame(passo);
      },
      { threshold: 0.2 }
    );
    io.observe(canvas);
    desenho();
    return () => {
      aoPronto(null);
      window.removeEventListener("resize", aoRedimensionar);
      ro?.disconnect();
      io.disconnect();
      cancelAnimationFrame(anim);
    };
  }, [estado, aoPronto, total]);

  return <canvas ref={ref} aria-hidden className="h-full w-full" />;
}
