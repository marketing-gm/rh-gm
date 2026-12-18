"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Triade from "@/components/cultura/Triade";
import MontanhaTech from "@/components/cultura/MontanhaTech";

interface JornadaProps {
  /** Os valores, na ordem da subida (cada um vira um checkpoint na montanha). */
  items: { titulo: string; texto: string }[];
}

const pad = (n: number) => String(n).padStart(2, "0");
const clamp = (n: number, min: number, max: number) => Math.min(max, Math.max(min, n));
const suaviza = (t: number) => (t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2);

/**
 * Os valores como uma subida: conforme a pessoa rola, um ponto avança pela
 * trilha de uma montanha e cada valor é um checkpoint, até passar do último
 * e chegar ao topo, onde fica a bandeira.
 * O texto continua sendo uma lista comum: sem JavaScript, tudo segue legível.
 */
export default function Jornada({ items }: JornadaProps) {
  const [ativo, setAtivo] = useState(0);
  const raiz = useRef<HTMLDivElement>(null);
  const painel = useRef<HTMLDivElement>(null);
  const alvos = useRef<(HTMLElement | null)[]>([]);
  const ultimo = items.length + 1; // posição do topo
  const estado = useRef({ p: 0 });
  const desenhar = useRef<(() => void) | null>(null);
  const registrarDesenho = useCallback((fn: (() => void) | null) => {
    desenhar.current = fn;
  }, []);

  useEffect(() => {
    const el = raiz.current;
    if (!el) return;
    const grande = window.matchMedia("(min-width: 1024px)");
    let atual = 0;
    let pedido = 0;

    const atualizar = () => {
      pedido = 0;
      const pontos = alvos.current.filter((a): a is HTMLElement => !!a);
      if (pontos.length < 2 || !painel.current) return;

      // Linha de leitura: onde a pessoa está lendo (meio da área visível).
      const vh = window.innerHeight;
      const topoUtil = 68 + (grande.matches ? 0 : painel.current.offsetHeight);
      const leitura = topoUtil + (vh - topoUtil) * (grande.matches ? 0.5 : 0.32);

      // Âncoras: o centro de cada valor, mais o topo; antes do primeiro, o pé da montanha.
      const centros = pontos.map((a) => {
        const r = a.getBoundingClientRect();
        return r.top + r.height / 2;
      });
      const ancoras = [centros[0] - (centros[1] - centros[0]) * 0.25, ...centros];

      let p = ancoras.length - 1;
      for (let j = 0; j < ancoras.length - 1; j++) {
        if (leitura < ancoras[j + 1]) {
          const local = clamp((leitura - ancoras[j]) / (ancoras[j + 1] - ancoras[j]), 0, 1);
          p = j + suaviza(local);
          break;
        }
      }

      const proximo = Math.round(p);
      if (proximo !== atual) {
        atual = proximo;
        setAtivo(proximo);
      }

      // A montanha (canvas) lê a posição e se redesenha
      estado.current.p = p;
      desenhar.current?.();
    };

    const agendar = () => {
      if (!pedido) pedido = requestAnimationFrame(atualizar);
    };

    window.addEventListener("scroll", agendar, { passive: true });
    window.addEventListener("resize", agendar);
    agendar();
    return () => {
      window.removeEventListener("scroll", agendar);
      window.removeEventListener("resize", agendar);
      if (pedido) cancelAnimationFrame(pedido);
    };
  }, []);

  const chegou = ativo === ultimo;
  const rotulo = ativo === 0 ? "Pé da montanha" : chegou ? "Você chegou" : "Valor";

  return (
    <div ref={raiz} className="lg:grid lg:grid-cols-[minmax(0,5fr)_minmax(0,6fr)] lg:gap-14">
      {/* A montanha: fixa no alto da tela (celular) ou ao lado do texto (computador) */}
      <div
        ref={painel}
        className="sticky top-[68px] z-20 -mx-4 h-[210px] overflow-hidden border-b border-white/10 bg-deep sm:-mx-6 sm:h-[240px] lg:top-24 lg:z-0 lg:mx-0 lg:h-[calc(100svh-8rem)] lg:max-h-[740px] lg:self-start lg:rounded-3xl lg:border lg:border-white/10"
      >
        <div className="absolute inset-0">
          <MontanhaTech estado={estado} aoPronto={registrarDesenho} total={items.length} />
        </div>

        <div data-contador aria-hidden className="pointer-events-none absolute left-4 top-3 sm:left-6 lg:left-7 lg:top-6">
          <p className="font-eyebrow text-[0.7rem] font-bold uppercase tracking-[0.2em] text-accent-300 lg:text-xs">{rotulo}</p>
          {chegou ? (
            <p className="font-display text-4xl font-extrabold leading-none text-white lg:text-6xl">Topo</p>
          ) : (
            <p className="font-display text-4xl font-extrabold leading-none tabular-nums text-white lg:text-6xl">
              {pad(ativo)}
              <span className="ml-1.5 text-lg font-bold text-white/45 lg:text-2xl">/ {items.length}</span>
            </p>
          )}
        </div>
      </div>

      {/* Os valores */}
      <div>
        <ol className="pt-[6vh] lg:pt-[14vh]">
          {items.map(({ titulo, texto }, i) => (
            <li
              key={titulo}
              id={`valor-${i + 1}`}
              ref={(el) => {
                alvos.current[i] = el;
              }}
              className={`flex min-h-[44svh] flex-col justify-center py-6 transition-opacity duration-300 lg:min-h-[68vh] ${
                ativo >= 1 && ativo !== i + 1 ? "opacity-30" : "opacity-100"
              }`}
            >
              <span className="font-eyebrow text-sm font-bold uppercase tracking-[0.2em] text-goldink">Valor {pad(i + 1)}</span>
              <h3 className="mt-3 text-[2.25rem] font-extrabold leading-[1.05] tracking-tight text-ink sm:text-5xl lg:text-6xl">
                <span className="sr-only">Valor {i + 1}: </span>
                <span className="underline decoration-accent-500 decoration-[5px] underline-offset-[8px] [text-decoration-skip-ink:none]">{titulo}</span>
              </h3>
              <p className="mt-6 max-w-xl text-xl leading-relaxed text-inksoft sm:text-2xl">{texto}</p>
            </li>
          ))}
        </ol>

        {/* Chegada */}
        <div
          id="topo"
          ref={(el) => {
            alvos.current[items.length] = el;
          }}
          className="flex min-h-[48svh] flex-col justify-center py-8 lg:min-h-[78svh]"
        >
          <span className="eyebrow">Você chegou</span>
          <h3 className="mt-4 text-6xl font-extrabold leading-none tracking-tight text-ink sm:text-8xl">
            <span className="underline decoration-accent-500 decoration-[8px] underline-offset-[10px] [text-decoration-skip-ink:none]">Topo.</span>
          </h3>
          <p className="mt-8 max-w-xl text-xl leading-relaxed text-inksoft sm:text-2xl">
            É assim que a gente chega lá: com fé, disciplina e proatividade, todos os dias.
          </p>
          <Triade valores={items.map((i) => i.titulo)} />
        </div>
      </div>
    </div>
  );
}
