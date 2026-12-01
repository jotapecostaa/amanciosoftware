/**
 * Quando uma tela quebra ou não carrega: no lugar da tela técnica (em inglês) do
 * React Router, uma explicação curta e "Recarregar". Tela que não baixou (site
 * atualizado com a aba aberta) recarrega sozinha uma vez antes de chegar aqui.
 */
import { RotateCw, TriangleAlert } from "lucide-react";
import { useRouteError } from "react-router";
import { Botao } from "../components/ui/Botao";
import { Vazio } from "../components/ui/Vazio";
import { erroDeCarregamento, recarregarUmaVez } from "../lib/recarregar";

export function ErroTela() {
  const erro = useRouteError();
  const carregamento = erroDeCarregamento(erro);
  if (carregamento && recarregarUmaVez()) return null;
  console.error(erro);
  return (
    <section className="mx-auto max-w-xl px-4 py-16">
      <Vazio
        Icone={TriangleAlert}
        titulo="Esta tela não abriu"
        texto={
          carregamento
            ? "O sistema foi atualizado ou a internet oscilou. Recarregue a página; os projetos continuam salvos neste computador."
            : "Algo deu errado nesta tela. Recarregue a página; os projetos continuam salvos neste computador."
        }
        acao={
          <Botao Icone={RotateCw} onClick={() => location.reload()}>
            Recarregar
          </Botao>
        }
      />
    </section>
  );
}
