/**
 * Botão que troca entre tema claro e escuro.
 *
 * Começa no tema do sistema; o clique grava a escolha (claro/escuro) no navegador.
 * O ícone mostra o tema para onde o clique leva.
 */
import { Moon, Sun } from "lucide-react";
import { useState } from "react";
import { lerTema, resolverTema, salvarTema, type TemaAplicado } from "../../lib/tema";

export function AlternarTema() {
  const [atual, setAtual] = useState<TemaAplicado>(() => resolverTema(lerTema()));
  const proximo: TemaAplicado = atual === "escuro" ? "claro" : "escuro";

  function alternar() {
    salvarTema(proximo);
    setAtual(proximo);
  }

  return (
    <button
      type="button"
      onClick={alternar}
      aria-label={`Mudar para tema ${proximo}`}
      title={`Tema ${proximo}`}
      className="grid size-11 place-items-center rounded-full text-suave transition-[color,background-color,transform] duration-200 ease-suave hover:bg-superficie-2 hover:text-texto active:scale-95"
    >
      {proximo === "escuro" ? <Moon className="size-5" strokeWidth={1.75} /> : <Sun className="size-5" strokeWidth={1.75} />}
    </button>
  );
}
