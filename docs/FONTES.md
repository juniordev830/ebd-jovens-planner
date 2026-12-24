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
arquivos de licença das 27 entradas de dependência verificadas pelo lock
(incluindo Vite, cujo polyfill integra o build). Os avisos legais reconhecidos
pelo minificador permanecem nos arquivos JavaScript gerados; as licenças
incluídas mantêm os direitos de cada componente, não são uma nova licença.
O pacote contém ambas as licenças do DOMPurify 3.5.1 (Apache-2.0 ou MPL-2.0);
a alternativa Apache-2.0 está disponível para sua distribuição e o aviso
autoral permanece no JavaScript. O rgbcolor 1.0.1 contém `LICENSE.md` e
`FEEL-FREE.md`; ambos são incluídos. O core-js 3.51.0 tem seu aviso MIT
com os titulares no arquivo LICENSE. O Vite 7.3.8 disponibiliza
`LICENSE.md` com a licença central e avisos de componentes.

**Pendência comercial:** a biblioteca jsPDF 4.2.1 declara MIT, mas o aviso
incorporado referente ao MD5 de Joseph Myers informa que o autor não
especificou uma licença. O [pedido de esclarecimento no repositório
oficial](https://github.com/parallax/jsPDF/issues/4033) estava aberto em
24/12/2026. Ainda há [uma pendência de aviso de licença do decodificador
WebP](https://github.com/parallax/jsPDF/issues/3979). O fato de não utilizar
essas funções diretamente não comprova que o código não esteja incorporado.
A distribuição comercial do candidato deve aguardar esclarecimento aplicável
ou substituição da biblioteca por alternativa com direitos verificados.
Não foi publicada nenhuma distribuição comercial.
