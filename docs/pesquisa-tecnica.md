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

### Catálogo técnico Alcoa (GMPE 009, agosto de 2004) — revisado em 01/12/2026

**Fonte oficial do sistema Suprema.** Os perfis `SU-` continuam os mesmos nas
extrusoras atuais (Alucentro, Poliformas e outras publicam as mesmas peças), mas
**confirmar com o fornecedor da Amancio**.

O ponto principal: **a Suprema não tem uma altura máxima fixa**. O capítulo 4
("Diagramas de dimensões", págs. 20 a 35) traz, para cada tipologia, curvas de
**altura máxima × largura total** para cada **pressão de ensaio** (80, 100, 120 e
150 kg/m², NBR 10821). Quanto mais larga, mais baixa pode ser; e a versão com
perfil de reforço aguenta bem mais. Por isso o "1750 mm" do blog estava errado
como regra: em 1.200 mm de largura a janela simples vai até ~1.480 mm a 80 kg/m²,
e com o reforço SU-0049 passa de 2.500 mm.

Curvas cadastradas no sistema (lidas dos gráficos, precisão ± 20 mm):

| Tipologia | Perfis | Pág. | Faixa do diagrama (80 kg/m²) |
|---|---|---|---|
| Janela de correr 2 folhas | SU-0040/0041/0102 | 20 | L 1.030–2.150 · H máx. 1.550 → 1.220 |
| Janela/porta 2 folhas com reforço | SU-0040/0102 + SU-0049 | 23 | L 1.120–2.380 · H máx. 2.650 → 2.020 |
| Porta de correr 2 folhas reforçada | SU-0047 + SU-0049 | 24 | L 1.230–2.600 · H máx. 2.980 → 2.330 |
| Janela de correr 4 folhas (central) | SU-0039/0291 | 21 | L 2.080–3.700 · H máx. 1.580 → 1.295 |
| Janela/porta 4 folhas com reforço | SU-0044/0291 | 25 | L 2.300–3.920 · H máx. 2.600 → 2.190 |
| Maxim-ar | SU-0086 | 27 | folha móvel até 900 × 900 mm |

Outras observações do catálogo:

- Portas e janelas reforçadas: **não ultrapassar 70 kg por folha**.
- Peitoril: recomendado usar montantes para largura acima de **1600 mm** (pág. 30).
- Há também diagramas de venezianas (págs. 22, 26, 32, 34) ainda não cadastrados.
- Porta de giro e pivotante **não têm diagrama** no catálogo.

Como o sistema usa: as regras de um tipo vão da mais leve para a reforçada; vale
a primeira que passa na pressão escolhida em Ajustes (padrão 80 kg/m², a menor curva).
A nota diz até que pressão a esquadria aguenta e se precisa de reforço.

### Tabela de alturas máximas (blog de serralheria)

**Fonte não oficial e simplificada.** Ficou só para porta de giro (sem diagrama
no catálogo), como referência "avaliar".

| Tipologia | Limite indicado |
|---|---|
| Janela de correr 2, 3 ou 4 folhas | altura até 1750 mm (ignora largura e vento) |
| Porta de correr 2, 3, 4 ou 6 folhas | altura até 2800 mm |
| Porta de giro | 2400 × 1000 mm |
| Porta pivotante | 2400 × 1300 mm |

### Pendência

Confirmar com o fornecedor de perfil da Amancio que os perfis `SU-` e os diagramas
de 2004 valem para o material atual, e qual pressão de ensaio usar nas obras.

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
