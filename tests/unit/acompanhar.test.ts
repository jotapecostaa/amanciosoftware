/**
 * Análise em andamento: uma execução por projeto, e quem abre a tela no meio
 * (saiu e voltou) passa a receber o progresso, começando pelo último.
 */
import { describe, expect, it } from "vitest";
import { acompanharAnalise, pararAnalise } from "../../src/app/analise/acompanhar";
import type { Progresso } from "../../src/lib/analise/analisador";

const passo = (concluido: number): Progresso => ({ etapa: "extracao", concluido, total: 3, mensagem: "Lendo" });

describe("acompanharAnalise", () => {
  it("quem chega no meio recebe o último progresso e os próximos; quem saiu não recebe mais", async () => {
    let avisar!: (p: Progresso) => void;
    let reserva!: (m: string) => void;
    let terminar!: (r: "concluido") => void;
    let inicios = 0;
    const iniciar = (aoProgresso: (p: Progresso) => void, aoTrocarModelo: (m: string) => void) => {
      inicios++;
      avisar = aoProgresso;
      reserva = aoTrocarModelo;
      return new Promise<"concluido">((r) => (terminar = r));
    };

    const primeira: Progresso[] = [];
    const a = acompanharAnalise("p1", iniciar, { progresso: (p) => primeira.push(p), reserva: () => {} });
    avisar(passo(1));
    reserva("gemini-3.6-flash");
    a.parar(); // saiu da tela

    const segunda: Progresso[] = [];
    const reservas: string[] = [];
    const b = acompanharAnalise("p1", iniciar, { progresso: (p) => segunda.push(p), reserva: (m) => reservas.push(m) });
    avisar(passo(2));

    expect(inicios).toBe(1);
    expect(b.promessa).toBe(a.promessa);
    expect(primeira).toEqual([passo(1)]);
    expect(segunda).toEqual([passo(1), passo(2)]);
    expect(reservas).toEqual(["gemini-3.6-flash"]);

    terminar("concluido");
    expect(await b.promessa).toBe("concluido");
    acompanharAnalise("p1", iniciar, { progresso: () => {}, reserva: () => {} });
    expect(inicios).toBe(2); // terminou: a próxima vez começa outra execução
  });

  it("pararAnalise cancela a execução do projeto (o sinal chega a quem está lendo)", async () => {
    let sinal: AbortSignal | undefined;
    const iniciar = (_p: unknown, _m: unknown, s: AbortSignal) => {
      sinal = s;
      return new Promise<"concluido">((_ok, falhar) => s.addEventListener("abort", () => falhar(s.reason)));
    };
    const { promessa } = acompanharAnalise("p9", iniciar, { progresso: () => {}, reserva: () => {} });
    expect(pararAnalise("p9")).toBe(true);
    expect(sinal?.aborted).toBe(true);
    await expect(promessa).rejects.toMatchObject({ name: "AbortError" });
    expect(pararAnalise("p9")).toBe(false); // já não há nada rodando
  });
});
