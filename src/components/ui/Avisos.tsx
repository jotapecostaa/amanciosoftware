/**
 * Avisos rápidos (toasts) no rodapé da tela, com ação opcional ("Desfazer").
 * Somem sozinhos em 6 s. Anunciados ao leitor de tela (role="status").
 *
 * Uso: const avisar = useAviso(); avisar({ texto: "Copiado", acao: { rotulo: "Desfazer", executar } })
 */
import { CircleCheck, TriangleAlert, X } from "lucide-react";
import { createContext, useCallback, useContext, useState, type ReactNode } from "react";

interface Aviso {
  id: number;
  texto: string;
  tipo?: "ok" | "erro";
  acao?: { rotulo: string; executar: () => void };
}

type Avisar = (aviso: Omit<Aviso, "id">) => void;

const Contexto = createContext<Avisar>(() => {});
const DURACAO_MS = 6000;
let proximoId = 1;

export function ProvedorAvisos({ children }: { children: ReactNode }) {
  const [avisos, setAvisos] = useState<Aviso[]>([]);
  const fechar = useCallback((id: number) => setAvisos((lista) => lista.filter((a) => a.id !== id)), []);
  const avisar = useCallback<Avisar>(
    (aviso) => {
      const id = proximoId++;
      setAvisos((lista) => [...lista.slice(-2), { ...aviso, id }]); // no máximo 3 na tela
      setTimeout(() => fechar(id), DURACAO_MS);
    },
    [fechar],
  );

  return (
    <Contexto.Provider value={avisar}>
      {children}
      <div className="pointer-events-none fixed inset-x-0 bottom-0 z-50 flex flex-col items-center gap-2 p-4 pb-[max(1rem,env(safe-area-inset-bottom))]">
        {avisos.map((a) => {
          const Icone = a.tipo === "erro" ? TriangleAlert : CircleCheck;
          return (
            <div
              key={a.id}
              role="status"
              className="pointer-events-auto flex w-full max-w-md items-center gap-3 rounded-2xl bg-texto py-2 pr-2 pl-4 text-sm text-fundo shadow-cartao transition-[opacity,translate] duration-300 ease-suave starting:translate-y-3 starting:opacity-0"
            >
              <Icone className={`size-4 shrink-0 ${a.tipo === "erro" ? "text-conferir-fundo" : "text-acao"}`} aria-hidden />
              <span className="flex-1">{a.texto}</span>
              {a.acao && (
                <button
                  type="button"
                  onClick={() => {
                    a.acao!.executar();
                    fechar(a.id);
                  }}
                  className="min-h-9 rounded-full px-3 font-semibold text-acao hover:bg-fundo/10"
                >
                  {a.acao.rotulo}
                </button>
              )}
              <button type="button" onClick={() => fechar(a.id)} aria-label="Fechar aviso" className="grid size-9 place-items-center rounded-full opacity-70 hover:bg-fundo/10 hover:opacity-100">
                <X className="size-4" aria-hidden />
              </button>
            </div>
          );
        })}
      </div>
    </Contexto.Provider>
  );
}

/** Função para mostrar um aviso. */
export const useAviso = () => useContext(Contexto);
