# Planejador EBD Jovens

**Navegação** · [Como executar](#como-executar) · [Exemplo de uso](#exemplo-de-uso) · [Limitações](#limitações) · [Código e estudo](docs/ENGENHARIA_REVERSA.md)

Cadastro de lições, trimestre, objetivos, referências, divisão de tempo, questões, acompanhamento e exportação em PDF.

## Como executar

Requisitos: Node.js 24 e npm. Para a concordância, Python 3.12 também é necessário.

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

Cadastre uma lição com data, objetivos e referências, distribua o tempo e baixe o PDF.
Em **Lições do trimestre**, use a data inicial, a final ou ambas para recortar a
lista. Os limites incluem o próprio dia e podem ser combinados com a busca e
a situação. O filtro não altera os totais do trimestre nem seu backup.

Em **Lições do trimestre**, busque por título, tema ou referência bíblica, sem distinguir acentos ou maiúsculas, e combine a busca com o filtro de planejadas ou ministradas. Todos os termos precisam aparecer, mas podem estar em campos diferentes e em qualquer ordem. Os filtros não alteram o acompanhamento nem o backup completo do trimestre. Use **Baixar backup das lições exibidas** para guardar apenas os resultados filtrados em um JSON que pode ser importado novamente.

Em **Backup das lições**, baixe um JSON com todos os trimestres ou use **Baixar backup do trimestre** para exportar só o trimestre selecionado em **Acompanhamento**. Em outro navegador, selecione o arquivo, confira quantas lições serão adicionadas e clique em **Importar lições**. A importação preserva as lições com IDs que já existem. A prévia e a confirmação distinguem lições novas, idênticas e em conflito (mesmo ID com conteúdo diferente). As lições locais são mantidas e não há gravação se nenhuma lição for nova. Use um backup JSON em UTF-8 válido de até 5 MiB (5.242.880 bytes); arquivos inválidos são rejeitados antes de salvar qualquer lição.

## Limitações

As lições são criadas pelo professor. Não há reprodução de revistas ou lições da CPAD.

## Arquitetura e fontes

A interface usa React e TypeScript, com Vite para desenvolvimento e build. A lógica do domínio fica em módulos de `src/`, separados da interface, e os testes em `tests/`. Os dados pessoais dos recursos que exigem persistência usam armazenamento local do navegador. A concordância possui API FastAPI e índice local em `backend/`.

As fontes e licenças estão em [docs/FONTES.md](docs/FONTES.md). A licença do código está em [LICENSE](LICENSE). O fluxo em `.github/workflows/ci.yml` executa testes e build em pushes e pull requests.

Se outra aba alterar o armazenamento antes de você salvar, o planejador preserva
a versão gravada. A aba desatualizada exibe um aviso e mantém as próprias
alterações apenas nesta sessão. Baixe um backup dessa aba antes de recarregar.

## Código e roteiro de estudo

Como testar que um planejamento acima do tempo disponível é identificado antes da exportação? O [guia de engenharia reversa](docs/ENGENHARIA_REVERSA.md) reúne o mapa dos módulos e uma pergunta técnica baseada no projeto.

Mantido por [João Junior](https://github.com/juniordev830).

## Arquivo opcional com Laravel 13

O painel “Arquivo no servidor” salva cópias das lições em uma API Laravel/Eloquent e PostgreSQL. O envio é manual e exige token; o modo local, os PDFs e os backups permanecem disponíveis. A lição é consultada pelo ID, mesmo quando está em outra página. Se já existir no servidor, o painel mostra a versão e pede confirmação antes de substituí-la. Uma alteração no servidor após a consulta exige nova confirmação. Consulte [instalação, API, banco e testes](laravel/README.md) e a [arquitetura](ARQUITETURA.md).
