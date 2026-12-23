# Planejador EBD Jovens

**Navegação** · [Como executar](#como-executar) · [Exemplo de uso](#exemplo-de-uso) · [Limitações](#limitações) · [Código e estudo](docs/ENGENHARIA_REVERSA.md)

Cadastro de lições, trimestre, objetivos, referências, divisão de tempo, questões, acompanhamento e exportação em PDF.

## Arquitetura em um mapa

```mermaid
flowchart TD
    Formulario["App.tsx · cadastro e filtros"] --> Regras["lesson.ts · validação e duração"]
    Formulario --> Local["storage.ts · armazenamento no navegador"]
    Formulario --> Arquivos["backup.ts e pdf.ts · arquivos locais"]
    Formulario --> Painel["ArchivePanel.tsx · arquivo opcional"]
    Painel --> Cliente["archive.ts · chamadas com token"]
    Cliente --> Api["Laravel · API de lições"]
    Api --> Banco["SQLite ou PostgreSQL"]
```

O [formulário](src/App.tsx) funciona direto no navegador e guarda as lições
no [armazenamento local](src/storage.ts). PDF e backup JSON são arquivos
distintos. O [arquivo Laravel](laravel/README.md) é opcional e só recebe
dados quando usado pelo painel, por meio da [API autenticada](src/archive.ts).

## Como executar

Requisitos para o modo local: Node.js 24 e npm. Não é necessário
instalar Python, subir uma API ou configurar um banco de dados.
O arquivo no servidor é opcional e tem [requisitos próprios](laravel/README.md).
Se o servidor devolver outro ID ou uma revisão inesperada após um envio, o painel não confirma o salvamento. Consulte o trimestre novamente antes de repetir a operação.

```bash
npm ci
npm run dev
```

Abra o endereço local informado pelo Vite. Para conferir o projeto:

```bash
npm test
npm run build
```

## Exemplo de uso

Para testar sem misturar o exemplo com aulas reais, abra o endereço local
em uma janela privativa e crie uma lição fictícia:

1. Em **Nova lição**, use o título `Aula demonstrativa`, tema
   `Permanecer em Cristo`, trimestre `2026-04` e data `2026-12-20`.
   Preencha os objetivos e a referência `João 15:1–8`.
2. Confira os minutos de cada etapa em **Distribuição do tempo**. O
   indicador mostra quanto ainda cabe na duração total. Clique em
   **Salvar lição** e selecione o 4º trimestre de 2026 em **Acompanhamento**.
3. Confira a lição na lista. O PDF serve para leitura; para levar a lição
   a outro navegador, guarde o JSON do trimestre antes de fechar a janela
   privativa. O exemplo não precisa do painel **Arquivo no servidor**.

Em **Lições do trimestre**, use a data inicial, a final ou ambas para recortar a
lista. Os limites incluem o próprio dia e podem ser combinados com a busca e
a situação. O filtro não altera os totais do trimestre nem seu backup.
Use **Limpar filtros** para restaurar a lista inteira sem trocar de trimestre
ou perder alterações no formulário da lição.

Em **Lições do trimestre**, busque por título, tema ou referência bíblica, sem distinguir acentos ou maiúsculas, e combine a busca com o filtro de planejadas ou ministradas. Todos os termos precisam aparecer, mas podem estar em campos diferentes e em qualquer ordem. Os filtros não alteram o acompanhamento nem o backup completo do trimestre. Use **Baixar backup das lições exibidas** para guardar apenas os resultados filtrados em um JSON que pode ser importado novamente.

Em **Backup das lições**, baixe um JSON com todos os trimestres ou use **Baixar backup do trimestre** para exportar só o trimestre selecionado em **Acompanhamento**. Em outro navegador, selecione o arquivo, confira quantas lições serão adicionadas e clique em **Importar lições**. A importação preserva as lições com IDs que já existem. A prévia e a confirmação distinguem lições novas, idênticas e em conflito (mesmo ID com conteúdo diferente). As lições locais são mantidas e não há gravação se nenhuma lição for nova. Use um backup JSON em UTF-8 válido de até 5 MiB (5.242.880 bytes); arquivos inválidos são rejeitados antes de salvar qualquer lição.

## Limitações

As lições são criadas pelo professor. Não há reprodução de revistas ou lições da CPAD.

## Arquitetura e fontes

A interface usa React e TypeScript, com Vite para desenvolvimento e build. A lógica do domínio fica em módulos de `src/`, separados da interface, e os testes em `tests/`. As lições do modo local ficam no armazenamento do navegador. A API opcional de arquivo está em `laravel/`; o app só envia uma lição quando o professor usa o painel de arquivo.

As fontes e licenças estão em [docs/FONTES.md](docs/FONTES.md). A licença do código está em [LICENSE](LICENSE). O fluxo em `.github/workflows/ci.yml` executa testes e build em pushes e pull requests.

Se outra aba alterar o armazenamento antes de você salvar, o planejador preserva
a versão gravada. A aba desatualizada exibe um aviso e mantém as próprias
alterações apenas nesta sessão. Baixe um backup dessa aba antes de recarregar.

## Código e roteiro de estudo

Como testar que um planejamento acima do tempo disponível é identificado antes da exportação? O [guia de engenharia reversa](docs/ENGENHARIA_REVERSA.md) reúne o mapa dos módulos e uma pergunta técnica baseada no projeto.

Mantido por [João Junior](https://github.com/juniordev830).

## Arquivo opcional com Laravel 13

O painel “Arquivo no servidor” salva cópias das lições em uma API Laravel/Eloquent e PostgreSQL. O envio é manual e exige token; o modo local, os PDFs e os backups permanecem disponíveis. A lição é consultada pelo ID, mesmo quando está em outra página. Se já existir no servidor, o painel mostra a versão e pede confirmação antes de substituí-la. Uma alteração no servidor após a consulta exige nova confirmação. Consulte [instalação, API, banco e testes](laravel/README.md) e a [arquitetura](ARQUITETURA.md).

Na consulta ao arquivo de lições, o navegador confere o número da página, limites e contagens inteiras, bem como o trimestre e a unicidade dos identificadores retornados. Uma resposta fora do contrato é recusada antes de aparecer como página importável. Uma página vazia após o fim continua válida.
