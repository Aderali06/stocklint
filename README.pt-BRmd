# StockLint

[![Aderali06/stocklint MCP server](https://glama.ai/mcp/servers/Aderali06/stocklint/badges/score.svg)](https://glama.ai/mcp/servers/Aderali06/stocklint)
[![Listed on mcpservers.org](https://mcpservers.org/badge.svg)](https://mcpservers.org/servers/aderali06/stocklint)
[![StockLint MCP server](https://mcprush.com/badge/stocklint-mcp/card.svg)](https://mcprush.com/to/stocklint-mcp?ref=badge)

Ferramenta verificadora para submissões em bancos de microstocks. Como ESLint, mas para quem faz upload de imagensa microstock.

Antes do envio de algum lote, o StockLint verifica cada arquivo da pasta e o CSV de metadados. Ele alerta os problemas que costumam levar à rejeição, tais como incorretos no CSV, falta de aquivos ou sobrando, títulos muito extensos, palavras-chave repetidas e categorias vazias. Também verifica a quantidade de palavras-chave, as extensões e o tamanho dos arquivos, os megapixels da imagens e dimensões as dimensões, as margens transparentes em PNGs, arquivos idênticos, dados de GPS no EXIF e metadados básicos de vídeo.

Plataformas compatíveis (15) — **123RF**, **Adobe Stock**, **Alamy**, **Depositphotos**, **Dreamstime**, **Envato Elements**, **Freepik**, **iStock**, **MiriCanvas**, **Pond5**, **Shutterstock**, **Storyblocks**, **Vecteezy**, **VectorStock** e **Wirestock**.

> O StockLint é uma ferramenta independente, sem vínculo com Adobe, Shutterstock, Vecteezy, MiriCanvas ou Pond5. Mesmo que o lote passe nas verificações, a plataforma pode rejeitá-lo. As regras mudam com o tempo. Em cada perfil, você encontra as fontes e a data da última verificação. Se não for possível confirmar um limite, ele fica sem valor definido.

English: [README.md](README.md) · Bahasa Indonesia: [README.id.md](README.id.md) · Español: [README.es.md](README.es.md)

## Instalação

Execute sem instalar:

```sh
npx stocklint check ./batch --platform adobe-stock
```

Ou instale globalmente:

```sh
npm install -g stocklint
stocklint --help
```

A partir do código-fonte:

```sh
git clone https://github.com/Aderali06/stocklint.git
cd stocklint
node bin/stocklint.js --help
```

Você precisa do Node.js 18 ou mais recente. O StockLint não tem dependências em tempo de execução. Para verificar vídeos, ele usa o `ffprobe` do ffmpeg. Se a ferramenta não estiver disponível, a verificação de vídeo é pulada e o StockLint mostra um aviso.

## Uso

```sh
# Verificar uma pasta de lote com base no perfil de uma plataforma
node bin/stocklint.js check ./batch --platform adobe-stock --csv metadata.csv

# Saída legível por máquina para scripts e CI
node bin/stocklint.js check ./batch --platform shutterstock --format json

# Um único report.html independente, para um cliente ou um artefato de CI
node bin/stocklint.js check ./batch --platform adobe-stock --format html

# Listar perfis de plataformas e regras
node bin/stocklint.js platforms
node bin/stocklint.js rules --platform vecteezy
```

Se você não informar `--csv`, o StockLint procura `metadata.csv` na pasta. Se esse arquivo não estiver lá, procura o único CSV disponível.

`--format html` grava `report.html` na pasta do lote. O relatório não contém scripts nem recursos externos, por isso pode ser aberto offline e anexado a uma nota de entrega.

Os códigos de saída são `0` quando não há erros, `1` quando há erros e `2` quando há um erro de uso.

Experimente os exemplos incluídos (gere primeiro os arquivos de amostra):

```sh
npm run examples
node bin/stocklint.js check examples/valid --platform adobe-stock
node bin/stocklint.js check examples/invalid --platform adobe-stock
```

## Servidor MCP

O StockLint também inclui um servidor MCP que funciona via stdio. Ele usa as mesmas verificações e permite que assistentes de IA confiram um lote antes do envio.

```sh
node bin/stocklint-mcp.js
```

As ferramentas disponíveis são `stocklint_check`, `stocklint_platforms` e `stocklint_rules`.

Exemplo de configuração do cliente:

```json
{
  "mcpServers": {
    "stocklint": {
      "command": "node",
      "args": ["/path/to/stocklint/bin/stocklint-mcp.js"]
    }
  }
}
```

## O que ele verifica

| Área | Verificações |
| --- | --- |
| CSV | presença, cabeçalhos exatos, limites de linhas e tamanho, linhas duplicadas, campos entre aspas, BOM |
| Nomes de arquivos | correspondência entre a linha do CSV e um arquivo real, arquivos extras, limite de comprimento, espaços |
| Metadados | título vazio ou longo demais, quantidade de palavras-chave, duplicatas, entradas vazias, categoria obrigatória |
| Arquivos | extensões permitidas, limites de tamanho, duplicatas exatas via SHA-256 |
| Imagens | dimensões de PNG, JPEG, WebP, GIF e SVG, faixa de megapixels, lado mais curto e mais longo |
| Elementos PNG | margem transparente ao redor do conteúdo (caixa delimitadora alfa), arquivos totalmente transparentes |
| SVG | imagens raster incorporadas, texto editável, referências a fontes |
| Privacidade | ponteiro GPS do EXIF em arquivos JPEG |
| Vídeo | duração, fps, resolução, codec, taxa de bits, faixa de áudio via ffprobe |

A lista completa está em [docs/rules.md](docs/rules.md). Você também pode executar `stocklint rules` para consultá-la no terminal.

## Perfis de plataformas

Os perfis estão localizados em [`profiles/`](profiles/), em arquivos JSON separados do código de verificação. Isso permite corrigir um limite ou adicionar uma plataforma sem mexer no verificador. Cada perfil informa as fontes consultadas e a data da última verificação em `lastVerified`. Se as fontes discordarem, as notas do perfil explicam a diferença e o StockLint mostra um aviso. Se não for possível confirmar um limite, ele fica como `null` e não é aplicado.

## Limitações

- O StockLint confere arquivos e metadados. Ele não avalia a qualidade artística ou o valor comercial, nem verifica marcas registradas nas imagens ou autorizações de uso de imagem de pessoas e propriedades.
- Nesta versão, só são detectados arquivos idênticos. A detecção de arquivos quase idênticos está prevista no roteiro.
- A leitura das margens transparentes em PNGs funciona com arquivos não entrelaçados de 8 e 16 bits, incluindo os de paleta de 8 bits (com suporte a tRNS). Arquivos entrelaçados ou com paleta de baixa profundidade de bits são marcados como ignorados.
- O StockLint ainda não verifica se a transição entre o fim e o início de um vídeo em loop é suave. Ele só informa os metadados do fluxo.
- Arquivos EPS e AI são verificados apenas quanto à extensão e ao tamanho. Seu conteúdo interno não é analisado.

## Como contribuir

As contribuições podem ser feitas de forma a atualizar perfis de plataformas, criando regras ou mesmo adicionando casos de teste. Veja [CONTRIBUTING.md](CONTRIBUTING.md) e [docs/GOOD_FIRST_ISSUES.md](docs/GOOD_FIRST_ISSUES.md).


## Roteiro

Consulte [ROADMAP.md](ROADMAP.md).

## Licença

MIT. Consulte [LICENSE](LICENSE).
