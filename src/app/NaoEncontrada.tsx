/**
 * Página não encontrada: endereço que não existe no app.
 */
import { Compass } from "lucide-react";
import { Botao } from "../components/ui/Botao";
import { Vazio } from "../components/ui/Vazio";

export function NaoEncontrada() {
  return (
    <section className="mx-auto max-w-xl px-4 py-16">
      <h1 className="sr-only">Página não encontrada</h1>
      <Vazio Icone={Compass} titulo="Página não encontrada" texto="O endereço não existe aqui. Volte ao início para ver os projetos." acao={<Botao para="/">Ir para o início</Botao>} />
    </section>
  );
}

export { NaoEncontrada as Component };
