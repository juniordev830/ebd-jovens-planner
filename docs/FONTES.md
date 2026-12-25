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

A versão 1.0.3 gera o PDF direto em código TypeScript autoral, sem
biblioteca PDF de terceiros. O inventário do runtime inclui React, React DOM,
Scheduler e Vite (polyfill); os textos originais acompanham o ZIP.
A inspeção dos módulos dos chunks do build confirmou React 19.3.1,
React DOM 19.3.1, Scheduler 0.28.0 e auxiliares do Vite 7.3.8.
Os respectivos arquivos de licença instalados estão incluídos, com as
licenças de dependências agregadas do Vite
([React/MIT](https://github.com/react/react/blob/main/LICENSE),
[avisos Vite](https://github.com/vitejs/vite/blob/main/packages/vite/LICENSE.md)).
A fonte DM Sans (WOFF2, variante Latin 100–1000) existente no projeto
foi comparada em 25/12/2026 à resposta oficial do
[Google Fonts CSS](https://fonts.googleapis.com/css2?family=DM+Sans:wght@100..1000&display=swap):
mesmos bytes do [arquivo v17](https://fonts.gstatic.com/s/dmsans/v17/rP2Yp2ywxg089UriI5-g4vlH9VoD8Cmcqbu0-K4.woff2),
SHA-256 `9fea608a947e67020c33cad9a6fe3d60c54119dfb8cff87768a8117a15ed7543`.
A [licença upstream DM Sans](https://github.com/google/fonts/blob/main/ofl/dmsans/OFL.txt)
e o [texto oficial OFL 1.1](https://openfontlicense.org/open-font-license-official-text/)
permitem distribuir a fonte junto com software mantendo seus avisos; não
vender a fonte isolada. O ZIP mantém esses avisos e a fonte inalterada.
Nenhum desses links é acessado automaticamente pelo aplicativo. O módulo
Laravel opcional não está incluído neste ZIP; a implantação e sua cadeia
de dependências requerem avaliação separada.
Não redistribui o programa de fonte Helvetica, tabelas de métricas exatas ou
métricas Adobe AFM. A referência normativa é o
[PDF Reference 1.6, §§3.4, 3.8.1, 5.5.1 e apêndice D](https://opensource.adobe.com/dc-acrobat-sdk-docs/pdfstandards/pdfreference1.6.pdf):
fontes padrão Helvetica e Helvetica-Bold com codificação WinAnsi, fornecidas
pelo software leitor PDF, com margens conservadoras por classes de caracteres. O código usa
a decodificação Windows-1252 do navegador e gera texto hexadecimal,
streams e tabela de referências; não copia dados de fontes ou de
implementações PDF de terceiros.

**Histórico:** a versão 1.0.2 substituiu jsPDF 4.2.1 por PDF-lib 1.17.1,
que incluía métricas Adobe AFM via @pdf-lib/standard-fonts. Os avisos
[Adobe-AFM.txt](licenses/Adobe-AFM.txt) e [afm-MIT.txt](licenses/afm-MIT.txt)
do projeto afm (Christopher Brown, 2015–2018, MIT) permanecem no
repositório para identificação dos materiais da versão anterior. As
condições históricas de redistribuição (incluindo não cobrar pelo material
AFM) permanecem aplicáveis àquela versão; o novo ZIP não inclui esses
materiais. O empacotador rejeita lock contendo os motores PDF legados.

O PDF direto continua sendo texto A4 com acentos portugueses,
quebras de linha e paginação. As fontes padrão são fornecidas pelo leitor;
glifos disponíveis e renderização dependem dele. A quebra usa orçamentos de
largura conservadores por classes de caracteres (não uma tabela de métricas);
linhas podem ser menores e gerar mais páginas do que na versão anterior.
O verificador independente `node scripts/check-pdf-layout.mjs` exerce
217 caracteres repetidos nos dois estilos e confere as margens no Poppler.
A formatação textual difere da prévia do navegador. Caracteres não representáveis (por exemplo, emoji,
hebraico ou grego) são recusados no download direto. A prévia A4 usa
a renderização e as fontes locais do navegador, sem adicionar novas
dependências ou fontes ao ZIP. Grego e hebraico foram validados em
Chromium/Linux com extração independente de texto; confira os glifos
na sua plataforma. Use o backup JSON para preservar o texto integral.
Não há publicação comercial nem parecer jurídico.
