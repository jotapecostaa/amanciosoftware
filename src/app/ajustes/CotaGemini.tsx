/**
 * Cota grátis do Gemini de hoje: consultas por modelo, o limite do dia (quando o
 * Google informou ou a pessoa digitou o que vê no AI Studio) e quando renova.
 * - <CotaGemini />: cartão (Análise; em Ajustes com o campo do limite).
 * - <CotaResumo />: uma linha com o modelo escolhido (Início).
 * Some sem chave cadastrada. Contagem deste computador (ver lib/analise/usoGemini).
 */
import { ExternalLink } from "lucide-react";
import { useState } from "react";
import { Link } from "react-router";
import { MODELOS_GRATIS } from "../../lib/analise/modelos";
import { LINK_LIMITES_AI_STUDIO, gravarLimite, lerUso, proximaVirada, usoDeHoje, type UsoDoModelo } from "../../lib/analise/usoGemini";
import { lerAjuste } from "../../lib/db/repositorio";
import { useConsulta } from "../../lib/db/useConsulta";
import { AJUSTE_CHAVE, lerModelo } from "../analise/obterAnalisador";

/** "Gemini 3.8 Flash (recomendado)" → "Gemini 3.8 Flash"; modelo fora da lista: o id. */
const nomeModelo = (id: string) => MODELOS_GRATIS.find((m) => m.id === id)?.rotulo.replace(/\s*\(.*\)$/, "") ?? id;

const horaDaVirada = () => proximaVirada().toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" });

/** Uso de hoje por modelo, ou null sem chave (undefined enquanto carrega). */
function useUsoDeHoje(): UsoDoModelo[] | null | undefined {
  return useConsulta(async () => {
    if (!(await lerAjuste<string>(AJUSTE_CHAVE, "")).trim()) return null;
    return usoDeHoje(await lerUso(), await lerModelo());
  }, []);
}

/** Cor pela fração usada: verde até 70%, amarelo até 90%, vermelho daí (ou esgotado). */
function corDoUso(u: UsoDoModelo): string {
  const fracao = u.limite ? u.consultas / u.limite : 0;
  return u.esgotado || fracao >= 0.9 ? "bg-conferir" : fracao >= 0.7 ? "bg-estimado" : "bg-confirmado";
}

function Barra({ uso, className = "" }: { uso: UsoDoModelo; className?: string }) {
  const porcento = uso.esgotado ? 100 : Math.min(100, Math.round((uso.consultas / uso.limite!) * 100));
  return (
    <div
      role="progressbar"
      aria-label={`Cota do dia do ${nomeModelo(uso.modelo)}`}
      aria-valuenow={porcento}
      aria-valuemin={0}
      aria-valuemax={100}
      className={`h-1.5 overflow-hidden rounded-full bg-superficie-2 ${className}`}
    >
      <div className={`h-full rounded-full transition-[width] duration-500 ease-suave motion-reduce:transition-none ${corDoUso(uso)}`} style={{ width: `${porcento}%` }} />
    </div>
  );
}

/** "37 de 250", "37 consultas" (limite desconhecido) ou "Acabou por hoje". */
function textoDoUso(u: UsoDoModelo): string {
  if (u.esgotado) return "Acabou por hoje";
  if (u.limite) return `${u.consultas} de ${u.limite}`;
  return `${u.consultas} ${u.consultas === 1 ? "consulta" : "consultas"}`;
}

function CampoLimite({ uso }: { uso: UsoDoModelo }) {
  const [texto, setTexto] = useState(uso.limite ? String(uso.limite) : "");
  const salvar = () => {
    const n = Number(texto.replace(/\D/g, ""));
    void gravarLimite(uso.modelo, n > 0 ? n : null);
  };
  return (
    <label className="flex items-center gap-2 text-xs text-suave">
      Limite por dia
      <input
        inputMode="numeric"
        value={texto}
        onChange={(e) => setTexto(e.target.value)}
        onBlur={salvar}
        onKeyDown={(e) => e.key === "Enter" && salvar()}
        placeholder="ex.: 250"
        className="h-9 w-20 rounded-lg border border-linha bg-superficie px-2 text-sm text-texto tabular-nums"
      />
    </label>
  );
}

export function CotaGemini({ editavel = false }: { editavel?: boolean }) {
  const usos = useUsoDeHoje();
  if (!usos) return null;
  const algumSemLimite = usos.some((u) => !u.limite && !u.esgotado);
  return (
    <div className="flex flex-col gap-3 rounded-xl bg-superficie-2/60 px-4 py-3">
      <p className="text-sm font-medium">Cota grátis de hoje</p>
      <ul className="flex flex-col gap-3">
        {usos.map((u) => (
          <li key={u.modelo} className="flex flex-col gap-1.5">
            <div className="flex items-baseline justify-between gap-3 text-sm">
              <span className="min-w-0 truncate text-suave">{nomeModelo(u.modelo)}</span>
              <span className={`shrink-0 font-semibold tabular-nums ${u.esgotado ? "text-conferir" : ""}`}>{textoDoUso(u)}</span>
            </div>
            {(u.limite || u.esgotado) && <Barra uso={u} />}
            {editavel && <CampoLimite key={u.limite ?? 0} uso={u} />}
          </li>
        ))}
      </ul>
      <p className="text-xs text-suave">
        Renova às {horaDaVirada()}. Contado neste computador.{" "}
        {algumSemLimite && "O limite aparece aqui quando o Google avisar, ou digite o do AI Studio. "}
        <a href={LINK_LIMITES_AI_STUDIO} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 font-medium text-destaque underline underline-offset-2">
          Ver no AI Studio <ExternalLink className="size-3" aria-hidden />
        </a>
      </p>
    </div>
  );
}

/** Uma linha: modelo escolhido, uso de hoje e barra. Leva para Ajustes. */
export function CotaResumo() {
  const usos = useUsoDeHoje();
  const u = usos?.[0];
  if (!u) return null;
  return (
    <Link to="/ajustes" viewTransition className="flex min-h-11 items-center gap-3 rounded-full px-2 text-sm text-suave hover:text-texto" aria-label={`Cota grátis do Gemini hoje: ${textoDoUso(u)}. Abrir Ajustes`}>
      <span>Gemini hoje</span>
      {(u.limite || u.esgotado) && <Barra uso={u} className="w-20" />}
      <span className={`font-semibold tabular-nums ${u.esgotado ? "text-conferir" : "text-texto"}`}>{textoDoUso(u)}</span>
    </Link>
  );
}
