# Distinguir cópias e conflitos no backup local

- Na prévia e no resultado, diferencie IDs inéditos, lições idênticas e
  lições com o mesmo ID mas campos conhecidos diferentes. A ordem das
  propriedades e campos desconhecidos do JSON não mudam a classificação.
- Não exiba o conteúdo de lições em conflito e nunca substitua ou mescle
  lições locais. Confirmação sem inéditas não grava no armazenamento.
- Preserve o formato, UTF-8 estrito, o teto de 5 MiB e o filtro de listagem.
