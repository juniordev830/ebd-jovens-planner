# Fontes e licenças

O código autoral está sob MIT. A fonte DM Sans, incluída em src/assets, está sob SIL Open Font License 1.1, com texto da licença ao lado do arquivo.

Referências gerais de consulta e informação sobre traduções:
- Sociedade Bíblica do Brasil, traduções e estudo: https://www.sbb.org.br/traducoes-da-biblia
- Sociedade Bíblica do Brasil, bases da Nova Almeida Atualizada: https://www.sbb.org.br/a-nova-almeida-atualizada
- Open Yale Courses, Antigo Testamento: https://oyc.yale.edu/religious-studies/rlst-145
- Open Yale Courses, Novo Testamento: https://oyc.yale.edu/religious-studies/rlst-152

As obras de referência são indicadas para consulta. Textos da SBB não foram incluídos no projeto.

## Distribuição estática candidata

O ZIP inclui a licença MIT autoral, o texto OFL 1.1 da fonte DM Sans e os
arquivos de licença das dependências verificadas pelo lock (incluindo Vite).
O build conserva avisos legais reconhecidos pelo minificador. Os textos de
licença acompanham o candidato, sem alterar os direitos de cada componente.

A versão 1.0.2 substitui jsPDF 4.2.1 por PDF-lib 1.17.1 (MIT) e remove
o código associado às pendências MD5 e WebP descritas em
[4033](https://github.com/parallax/jsPDF/issues/4033) e
[3979](https://github.com/parallax/jsPDF/issues/3979).
O inventário inclui PDF-lib, @pdf-lib/standard-fonts, @pdf-lib/upng,
Pako 1.0.11 (MIT e zlib), tslib 1.14.1 (0BSD e aviso Microsoft), React,
React DOM, Scheduler e Vite. São preservados os textos originais de cada
pacote e o README de standard-fonts, que identifica o projeto afm
(Christopher Brown, 2015–2018, MIT; aviso em [afm-MIT.txt](licenses/afm-MIT.txt)). As métricas Adobe AFM das 14 fontes
são convertidas em JSON comprimido pelo projeto standard-fonts e mantêm
seus avisos. O arquivo [Adobe-AFM.txt](licenses/Adobe-AFM.txt) registra
as condições de redistribuição e avisos extraídos das métricas instaladas.
Nenhum programa de fonte Adobe é embutido no PDF. Consulte as condições
aplicáveis antes de redistribuição, especialmente a cláusula AFM de
distribuição sem cobrança pelo material AFM.

PDF local de texto com Helvetica padrão, acentos portugueses, quebras de
linha e paginação A4. Caracteres não representáveis em WinAnsi (por exemplo,
emoji, hebraico ou grego) são recusados no download direto com aviso. A
prévia de impressão A4 usa a renderização e as fontes locais do navegador,
sem adicionar novas dependências ou fontes ao ZIP. Grego e hebraico foram
validados em Chromium/Linux com extração independente de texto; confira os
glifos na sua plataforma. Isso não elimina a pendência de redistribuição dos
AFM no download direto. Use o backup JSON para preservar o texto integral. Não há publicação comercial nem parecer jurídico.

A revisão de usabilidade preserva o download direto e a prévia: o lock
continua incluindo PDF-lib e as métricas AFM em @pdf-lib/standard-fonts.
O pacote de teste mantém os avisos, mas essa presença não resolve por si
só a condição de redistribuição comercial. Não substituímos a geração
de PDF textual pelo diálogo de impressão. Uma alternativa deve eliminar
as métricas do bundle comprovadamente e manter a extração do texto,
metadados, paginação A4 e preservação de dados antes da troca.
