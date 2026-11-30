/**
 * Hook React que lê o banco e se atualiza sozinho quando os dados mudam
 * (usa o `liveQuery` do Dexie). Devolve `undefined` enquanto carrega.
 */
import { liveQuery } from "dexie";
import { useEffect, useState, type DependencyList } from "react";

export function useConsulta<T>(consulta: () => Promise<T>, deps: DependencyList): T | undefined {
  const [valor, setValor] = useState<T>();
  useEffect(() => {
    const assinatura = liveQuery(consulta).subscribe({
      next: setValor,
      error: (e) => console.error("Erro ao ler o banco local:", e),
    });
    return () => assinatura.unsubscribe();
    // A consulta muda junto com as dependências informadas por quem chama.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, deps);
  return valor;
}
