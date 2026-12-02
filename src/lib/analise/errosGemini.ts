/**
 * Traduz os erros do Gemini para frases claras, com o detalhe real do Google.
 *
 * O SDK lança `ApiError` com `status` (HTTP) e `message` = JSON do Google, ex.:
 *   {"error":{"code":400,"message":"API key not valid...","status":"INVALID_ARGUMENT",
 *    "details":[{"reason":"API_KEY_INVALID", ...}]}}
 * Sem `status` = a chamada nem chegou ao Google (internet, bloqueio de rede).
 */

export type MotivoErroGemini =
  | "chave_invalida"
  | "sem_permissao"
  | "modelo_inexistente"
  | "modelo_sem_cota"
  | "limite_dia"
  | "limite_minuto"
  | "sobrecarregado"
  | "sem_conexao"
  | "demorou"
  | "outro";

export interface ErroGemini {
  motivo: MotivoErroGemini;
  /** Frase para a pessoa. */
  texto: string;
  /** Mensagem original do Google (para diagnóstico). */
  detalhe?: string;
}

/** Mensagem do Google dentro do JSON do erro; se não for JSON, o texto cru. */
function mensagemGoogle(bruta: string): string {
  try {
    const json = JSON.parse(bruta.slice(bruta.indexOf("{"))) as { error?: { message?: string } };
    return json.error?.message ?? bruta;
  } catch {
    return bruta;
  }
}

/** Cota zero = o modelo não está liberado no plano grátis desta chave. */
export const semCotaNoGratis = (mensagem: string) => /limit:\s*0\b|"quotaValue"\s*:\s*"0"/i.test(mensagem);

export function explicarErroGemini(erro: unknown, modelo?: string): ErroGemini {
  const status = (erro as { status?: number })?.status;
  const bruta = String((erro as Error)?.message ?? erro ?? "");
  const detalhe = mensagemGoogle(bruta).slice(0, 300) || undefined;
  const nomeModelo = modelo ? `"${modelo}"` : "escolhido";

  if ((erro as Error)?.name === "ErroDemorou") {
    return { motivo: "demorou", texto: `${(erro as Error).message} O que já foi lido está salvo.` };
  }
  if (!status) {
    return {
      motivo: "sem_conexao",
      texto: "Não deu para falar com o Google. Verifique a internet (ou se a rede da empresa bloqueia o Google AI) e tente de novo.",
      detalhe,
    };
  }
  if (/API_KEY_INVALID|API key not valid|API_KEY_/i.test(bruta)) {
    return { motivo: "chave_invalida", texto: "O Google recusou a chave. Copie a chave de novo no AI Studio, sem espaços.", detalhe };
  }
  if (status === 404) {
    return { motivo: "modelo_inexistente", texto: `O modelo ${nomeModelo} não existe mais no Gemini. Escolha outro da lista.`, detalhe };
  }
  if (status === 429 && semCotaNoGratis(bruta)) {
    return { motivo: "modelo_sem_cota", texto: `O modelo ${nomeModelo} não está liberado no plano grátis. Escolha outro da lista.`, detalhe };
  }
  if (status === 429 && /PerDay/i.test(bruta)) {
    return { motivo: "limite_dia", texto: "Acabou a cota grátis de hoje deste modelo. Amanhã ela volta, ou troque de modelo.", detalhe };
  }
  if (status === 429) {
    return { motivo: "limite_minuto", texto: "Muitas consultas em pouco tempo. Espere um minuto e tente de novo.", detalhe };
  }
  if (status >= 500 || /high demand|overloaded|UNAVAILABLE/i.test(bruta)) {
    return {
      motivo: "sobrecarregado",
      texto: "Os servidores grátis do Google estão lotados agora (todos os modelos tentados). Tente de novo em 1 ou 2 minutos; o progresso fica salvo.",
      detalhe,
    };
  }
  if (status === 401 || status === 403) {
    return {
      motivo: "sem_permissao",
      texto: "A chave não tem acesso à Gemini API. Crie a chave em aistudio.google.com/apikey (não no Google Cloud com restrições).",
      detalhe,
    };
  }
  return { motivo: "outro", texto: `O Gemini respondeu com erro ${status}. Tente de novo em instantes.`, detalhe };
}
