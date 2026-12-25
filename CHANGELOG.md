# Histórico de versões

## 1.0.3

- Gerador PDF textual próprio, com fontes padrão Helvetica, títulos, acentos, palavras extensas, duração e páginas A4 com margens conservadoras; sem redistribuição das métricas Adobe AFM.
- Preservação dos avisos históricos das dependências removidas no repositório; o empacotador rejeita o motor legado.
- Testes de estrutura PDF, Unicode não suportado, extração independente de texto e conteúdo literal sem injeção de comandos PDF.

- Erros do PDF direto no cartão da lição, foco de teclado na impressão e retorno ao botão que abriu a prévia. Teste de distribuição responsivo, privacidade, carregamento sob demanda e benchmark no navegador.

- Prévia A4 e impressão Unicode pelo navegador, limitada à lição escolhida, sem alterar dados nem remover o download direto.

## 1.0.2

- Substituição de jsPDF por PDF-lib com download direto, acentos, paginação A4 e quebra de palavras extensas.
- Verificação independente do conteúdo PDF baixado e avisos das métricas AFM e dependências.

## 1.0.1

- Distribuição local com versão identificada, manifesto SHA-256 dos arquivos e histórico de versões.
- Preservação dos avisos legais reconhecidos pelo minificador JavaScript no build de distribuição.

## 1.0.0

- Cadastro, edição e acompanhamento de lições por trimestre, busca e filtros.
- Exportação PDF, backups JSON e restauração seletiva sem substituir IDs existentes.
- Persistência local protegida com Web Locks; arquivo opcional em Laravel fora do pacote estático.
