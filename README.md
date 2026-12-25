# Planejador EBD Jovens

**Navegação** · [Como executar](#como-executar) · [Exemplo de uso](#exemplo-de-uso) · [Limitações](#limitações) · [Código e estudo](docs/ENGENHARIA_REVERSA.md)

Cadastro de lições, trimestre, objetivos, referências, divisão de tempo, questões, acompanhamento e exportação em PDF.

## Arquitetura em um mapa

```mermaid
flowchart TD
    subgraph navegador["Navegador · funcionamento local"]
        Pacote("Build local e ZIP com licenças<br/>package_local.py")
        Formulario("Cadastro e filtros<br/>App.tsx")
        Regras("Validação e duração<br/>lesson.ts")
        Local("Persistência com Web Locks<br/>storage.ts")
        Arquivos("Backup JSON e PDF textual<br/>backup.ts · pdf.ts")
        Impressao("Prévia A4 / impressão do navegador<br/>App.tsx · style.css")
        Painel("Arquivo opcional<br/>ArchivePanel.tsx")
        Cliente("Cliente com token<br/>archive.ts")
    end
    subgraph arquivo["Servidor opcional · loopback"]
        Api("API de lições · Laravel")
        Banco("SQLite ou PostgreSQL")
    end
    Pacote -->|"serve app em loopback"| Formulario
    Formulario -->|"valida"| Regras
    Formulario -->|"lê; grava apenas com bloqueio"| Local
    Formulario -->|"exporta ou restaura"| Arquivos
    Formulario -->|"imprime lição selecionada"| Impressao
    Regras -->|"seções da lição"| Impressao
    Formulario -->|"seleciona lição"| Painel
    Painel -->|"solicita cópia manualmente"| Cliente
    Cliente -->|"HTTP autenticado"| Api
    Api -->|"consulta/grava por revisão"| Banco
    classDef ui fill:#e8e5fb,stroke:#594a91,color:#221c41
    classDef dados fill:#e4f3e8,stroke:#42764e,color:#183b24
    classDef servidor fill:#e3edf8,stroke:#426a99,color:#173451
    class Pacote,Formulario,Regras,Painel ui
    class Local,Arquivos,Impressao,Banco dados
    class Cliente,Api servidor
```

O [formulário](src/App.tsx) funciona direto no navegador e guarda as lições
no [armazenamento local](src/storage.ts). A [validação](src/lesson.ts)
confere os campos e o tempo. [PDF](src/pdf.ts) e [backup JSON](src/backup.ts)
são arquivos distintos. A prévia A4 reaproveita as seções do PDF com a
impressão nativa do navegador. O [arquivo Laravel](laravel/README.md) é opcional e só recebe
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

## Candidato de instalação local (ZIP) — v1.0.3

Para preparar uma cópia estática de avaliação, use Node.js 24, npm e Python 3:

```bash
npm ci
npm run build
python3 scripts/package_local.py ebd-jovens-local.zip
```

O script confere as versões instaladas das dependências de execução com o lock,
reúne os textos de licença (incluindo MIT, DM Sans/OFL e Vite, cujo código
de polyfill pode integrar o build) e empacota apenas os
assets do build, instruções, histórico, `VERSION.txt` e um manifesto `SHA256SUMS`
para conferência dos arquivos extraídos. O build preserva os comentários legais
reconhecidos pelo minificador. Não inclui o repositório, `.env`, lições,
backups, dados pessoais ou servidor Laravel, nem sobrescreve ZIP existente.
A gravação usa temporário na pasta de destino e link exclusivo após fechamento e
fsync; requer filesystem local com suporte a hard links e falha sem sobrescrever
o destino caso não haja suporte. O ZIP candidato tem ordem, permissões e timestamps fixos; o CI compara dois
builds e verifica uma extração limpa no Chromium. Não é um release publicado.

Depois de extrair em pasta nova, use `python3 -m http.server 8765 --bind 127.0.0.1 --directory app`
(no Windows, `py -3`), abra `http://127.0.0.1:8765` em navegador com Web Locks e
consulte [as instruções locais](docs/INSTALACAO-LOCAL.txt). Não há necessidade de
Node ou internet para executar a cópia. O armazenamento pertence ao endereço,
porta e perfil de navegador; exporte JSON antes de migrar instâncias. O arquivo
Laravel não faz parte desta distribuição. Antes da distribuição comercial,
revise os textos e as obrigações de todas as licenças aplicáveis; o pacote não
inclui revistas ou material da CPAD/SBB. O PDF direto usa um gerador textual
próprio, com fontes padrão Helvetica fornecidas pelo leitor PDF, acentos
portugueses, quebra de palavras extensas e paginação automática A4. Não
embute fonte nem tabela AFM. As margens conservadoras podem gerar linhas
menores e mais páginas; confira a renderização dos glifos no leitor. A
formatação textual difere da prévia; nem todo Unicode é representável. A opção
**Imprimir / salvar PDF** abre uma prévia A4 de apenas uma lição, usando as
fontes Unicode do navegador e sistema (grego e hebraico verificados em
Chromium/Linux; outros caracteres e plataformas dependem das fontes instaladas).
Confira a prévia e escolha “Salvar como PDF” no diálogo do navegador. O teclado recebe foco na ação de impressão e, ao voltar, retorna ao botão da lição selecionada; erros do download direto aparecem junto à lição, não no formulário de edição. Guarde
o texto integral no backup JSON; a impressão não altera o cadastro. Consulte
[fontes e licenças](docs/FONTES.md) antes de distribuir. Consulte também
o [histórico de versões](CHANGELOG.md).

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

## Verificação de usabilidade e desempenho local

O teste de instalação limpa em `scripts/smoke-local.mjs` executa o fluxo
real em Chromium/Linux a partir do ZIP extraído, sem chamadas externas.
Verifica o carregamento sob demanda do módulo PDF, foco de teclado na prévia
e retorno à ação original, alerta de exportação na lição correta, ausência de
overflow horizontal em 320, 390, 768 e 1440 px (incluindo prévia), conteúdo
PDF e impressão Unicode sem o rascunho, backup e restauração.
O teste mede a recarga e filtragem de 13 lições sintéticas (trimestre típico)
e 120 lições (estresse), cinco repetições cada, sem alterar os dados.
Resultados locais em Chromium/Linux, Node 24.24.0, navegador a 390 px:
medianas de recarga/filtro 64,1/17,5 ms (13) e 121,1/46,7 ms (120);
gravação 153,9 ms e download PDF multipágina 104,7 ms numa execução.
Os valores incluem espera da interface pelo Playwright e variam por hardware;
não são SLA nem certificação WCAG ou teste em aparelho físico.

## Limitações

As lições são criadas pelo professor. Não há reprodução de revistas ou lições da CPAD.

## Arquitetura e fontes

A interface usa React e TypeScript, com Vite para desenvolvimento e build. A lógica do domínio fica em módulos de `src/`, separados da interface, e os testes em `tests/`. As lições do modo local ficam no armazenamento do navegador. A API opcional de arquivo está em `laravel/`; o app só envia uma lição quando o professor usa o painel de arquivo.

As fontes e licenças estão em [docs/FONTES.md](docs/FONTES.md). A licença do código está em [LICENSE](LICENSE). O fluxo em [ci.yml](.github/workflows/ci.yml) executa testes e build em pushes e pull requests;
[laravel-api.yml](.github/workflows/laravel-api.yml) testa o servidor em SQLite e PostgreSQL
e os percursos de uso no Chromium, incluindo o modo local.

Em navegadores com Web Locks, as gravações do planejador aguardam um bloqueio
exclusivo por origem e chave antes de comparar e salvar o estado. O app indica
quando está aguardando armazenamento local. Se outra aba já alterou o arquivo
local, a aba desatualizada exibe um aviso, preserva a versão gravada e mantém as
próprias alterações apenas nesta sessão. Baixe um backup antes de recarregar.
Em navegadores sem Web Locks, a interface abre as lições existentes, mas
não grava alterações no armazenamento local: o aviso permanece visível e
PDF/backup continuam disponíveis. Use um navegador compatível em contexto
seguro (HTTPS ou loopback) para persistir novas alterações; antes de sair,
exporte a sessão e importe o backup no navegador compatível. O bloqueio
coordena somente abas que executam esta versão do planejador.

## Código e roteiro de estudo

Como testar que um planejamento acima do tempo disponível é identificado antes da exportação? O [guia de engenharia reversa](docs/ENGENHARIA_REVERSA.md) reúne o mapa dos módulos e uma pergunta técnica baseada no projeto.

Mantido por [João Junior](https://github.com/juniordev830).

## Arquivo opcional com Laravel 13

O painel “Arquivo no servidor” salva cópias das lições em uma API Laravel/Eloquent e PostgreSQL. O envio é manual e exige token; o modo local, os PDFs e os backups permanecem disponíveis. A lição é consultada pelo ID, mesmo quando está em outra página. Se já existir no servidor, o painel mostra a versão e pede confirmação antes de substituí-la. Uma alteração no servidor após a consulta exige nova confirmação. Consulte [instalação, API, banco e testes](laravel/README.md) e a [arquitetura](ARQUITETURA.md).

Na consulta ao arquivo de lições, o navegador confere o número da página, limites e contagens inteiras, bem como o trimestre e a unicidade dos identificadores retornados. Uma resposta fora do contrato é recusada antes de aparecer como página importável. Uma página vazia após o fim continua válida.
