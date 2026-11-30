# Pesquisa técnica

> Levantamento feito em 30/11/2026. Cada informação indica o grau de confiança:
> **confirmado** (fonte oficial atual), **fonte não oficial**, ou **conferir**.

## Sumário

- [W.Vetro](#wvetro)
- [Linha Suprema](#linha-suprema)
- [IA grátis: Gemini](#ia-grátis-gemini)
- [Fontes](#fontes)

---

## IA grátis: Gemini

| Informação | Situação |
|---|---|
| Plano grátis sem cartão, com limites por minuto e por dia (variam por modelo, aparecem no AI Studio) | Confirmado (documentação Google) |
| Lê PDF com texto, imagens, desenhos e tabelas: até 50 MB e 1.000 páginas por arquivo | Confirmado |
| Devolve resposta em formato fixo (JSON Schema) | Confirmado |
| Devolve caixas de objetos em imagens, coordenadas de 0 a 1000 | Confirmado |
| SDK oficial em JavaScript funciona no navegador com chave | Confirmado (repositório `googleapis/js-genai`) |
| No plano grátis, o Google usa o conteúdo enviado para melhorar produtos e revisores humanos podem ler | Confirmado (termos do Gemini API) |
| Arquivos enviados pelo Files API ficam guardados 48 h | Confirmado |

## W.Vetro

| Informação | Situação |
|---|---|
| Sistema em nuvem, acesso web e app Android/iOS | Confirmado (site oficial) |
| Planos Smart, Concept e Premium | Confirmado (site oficial) |
| Linhas dos principais fornecedores de alumínio já dentro do sistema | Confirmado (site oficial) |
| API pública | **Não encontrada** |
| Importação de itens por planilha (Excel/CSV) ou XML | **Não encontrada** |

**Conclusão:** não há forma oficial pública de enviar itens para o W.Vetro.
A relação será feita para lançamento manual.

**Próximo passo:** perguntar ao suporte do W.Vetro se existe importação de itens
de orçamento no plano contratado. Nada será construído dependendo disso sem confirmação.

## Linha Suprema

Linha de perfis de alumínio criada pela Alcoa e hoje fabricada por várias
extrusoras (os códigos de perfil seguem o padrão `SU-xxx`).

### Catálogo técnico Alcoa (GMPE 009, agosto de 2004)

**Confirmado, mas antigo.** Pode não valer para o fornecedor atual da Amancio.

- Folha móvel do maxim-ar: máximo **900 × 900 mm**.
- Janela de correr: **não ultrapassar 70 kg por folha**.
- Peitoril: recomendado usar montantes para largura acima de **1600 mm**.
- O catálogo traz "diagramas de dimensões" por tipologia, ligados à pressão de
  ensaio (vento). Os limites de largura e altura foram lidos de forma automática e
  **precisam ser conferidos página por página** antes de virar regra.

### Tabela de alturas máximas (blog de serralheria)

**Fonte não oficial.** Útil como referência, não como regra final.

| Tipologia | Limite indicado |
|---|---|
| Janela de correr 2, 3 ou 4 folhas | altura até 1750 mm |
| Veneziana 2, 3 ou 6 folhas | altura até 1750 mm |
| Porta de correr 2, 3, 4 ou 6 folhas | altura até 2800 mm |
| Porta veneziana 2, 3 ou 6 folhas | altura até 2800 mm |
| Porta camarão 1 ou 2 folhas | altura até 3650 mm |
| Porta de giro | 2400 × 1000 mm |
| Porta pivotante | 2400 × 1300 mm |

### Pendência

Para o sistema afirmar "atende" ou "não atende", precisa do **catálogo técnico
atual do fornecedor de perfil da Amancio**. Até lá, a avaliação da Suprema sai como
**avaliar**, com essas fontes só como referência.

## Fontes

| Fonte | Endereço | Tipo |
|---|---|---|
| W.Vetro (site oficial) | https://wvetro.com.br/ | Oficial |
| Gemini: leitura de documentos | https://ai.google.dev/gemini-api/docs/document-processing | Oficial |
| Gemini: leitura de imagens e caixas | https://ai.google.dev/gemini-api/docs/image-understanding | Oficial |
| Gemini: resposta em formato fixo | https://ai.google.dev/gemini-api/docs/structured-output | Oficial |
| Gemini: termos do plano grátis | https://ai.google.dev/gemini-api/terms | Oficial |
| SDK JavaScript do Gemini | https://github.com/googleapis/js-genai | Oficial |
| Catálogo técnico Suprema, Alcoa, GMPE 009 AGO 04 | https://fgesquadriasdealuminio.com/catalogo-tecnico-suprema.pdf.pdf | Oficial, 2004 |
| Dimensões limites da Linha Suprema | https://fgesquadriasdealuminio.com/blog/dimensoes-limites-da-linha-suprema/ | Não oficial |
| Perfis Linha Suprema (Poliformas) | https://www.poliformas.com.br/wp-content/uploads/2025/07/Linha-Suprema.pdf | Fabricante, lista de perfis |
| Catálogo Suprema (Alucentro) | https://grupoalucentro.com.br/wp-content/uploads/2025/01/Catalogo-Suprema-Alucentro.pdf | Fabricante, lista de perfis |
