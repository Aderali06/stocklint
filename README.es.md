# StockLint

[![Aderali06/stocklint MCP server](https://glama.ai/mcp/servers/Aderali06/stocklint/badges/score.svg)](https://glama.ai/mcp/servers/Aderali06/stocklint)
[![Listed on mcpservers.org](https://mcpservers.org/badge.svg)](https://mcpservers.org/servers/aderali06/stocklint)
[![StockLint MCP server](https://mcprush.com/badge/stocklint-mcp/card.svg)](https://mcprush.com/to/stocklint-mcp?ref=badge)

Verificador previo para envíos de microstock. Como ESLint, pero para colaboradores de bancos de imágenes.

StockLint analiza una carpeta de lote y su archivo CSV de metadatos **antes** de que los subas, e informa los problemas que suelen provocar rechazos: encabezados CSV incorrectos, archivos faltantes o sobrantes, títulos demasiado largos, cantidad y duplicados de palabras clave, categorías vacías, extensiones incorrectas, archivos demasiado grandes, dimensiones y megapíxeles de imagen, márgenes transparentes en PNG, archivos duplicados exactos, restos de GPS en EXIF y metadatos básicos de vídeo.

Perfiles de plataformas compatibles (15): **123RF**, **Adobe Stock**, **Alamy**, **Depositphotos**, **Dreamstime**, **Envato Elements**, **Freepik**, **iStock**, **MiriCanvas**, **Pond5**, **Shutterstock**, **Storyblocks**, **Vecteezy**, **VectorStock** y **Wirestock**.

> StockLint no es una herramienta oficial ni está afiliada a Adobe, Shutterstock, Vecteezy, MiriCanvas o Pond5. Pasar las comprobaciones de StockLint no garantiza la aprobación del envío. Las reglas de cada plataforma cambian con el tiempo; cada perfil incluye sus fuentes y una fecha de última verificación (`lastVerified`), y los límites que no pudieron verificarse se dejan sin definir en lugar de inventarse.

English: [README.md](README.md) · Bahasa Indonesia: [README.id.md](README.id.md)

## Instalación

Ejecútalo sin instalar nada:

```sh
npx stocklint check ./batch --platform adobe-stock
```

O instálalo de forma global:

```sh
npm install -g stocklint
stocklint --help
```

Desde el código fuente:

```sh
git clone https://github.com/Aderali06/stocklint.git
cd stocklint
node bin/stocklint.js --help
```

Requiere Node.js 18 o superior. No tiene dependencias en tiempo de ejecución. Las comprobaciones de vídeo usan `ffprobe` de ffmpeg cuando está disponible y se omiten con una advertencia cuando no lo está.

## Uso

```sh
# Comprobar una carpeta de lote frente al perfil de una plataforma
node bin/stocklint.js check ./batch --platform adobe-stock --csv metadata.csv

# Salida legible por máquina para scripts y CI
node bin/stocklint.js check ./batch --platform shutterstock --format json

# Un único archivo report.html autónomo, para un cliente o un artefacto de CI
node bin/stocklint.js check ./batch --platform adobe-stock --format html

# Listar perfiles de plataformas y reglas
node bin/stocklint.js platforms
node bin/stocklint.js rules --platform vecteezy
```

Si se omite `--csv`, StockLint busca `metadata.csv` en la carpeta, o el único archivo CSV presente.

`--format html` genera `report.html` dentro de la carpeta del lote. No incluye scripts ni recursos externos, por lo que se abre sin conexión y puede adjuntarse a una nota de entrega.

Códigos de salida: `0` sin errores, `1` errores encontrados, `2` error de uso.

Prueba los ejemplos incluidos (genera primero los recursos de muestra):

```sh
npm run examples
node bin/stocklint.js check examples/valid --platform adobe-stock
node bin/stocklint.js check examples/invalid --platform adobe-stock
```

## Servidor MCP

StockLint incluye un servidor MCP sobre stdio con el mismo núcleo de validación para que los asistentes de IA puedan revisar un lote por ti:

```sh
node bin/stocklint-mcp.js
```

Herramientas: `stocklint_check`, `stocklint_platforms`, `stocklint_rules`.

Ejemplo de configuración para un cliente:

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

## Qué comprueba

| Área | Comprobaciones |
| --- | --- |
| CSV | presencia, encabezados exactos, límites de filas y tamaño, filas duplicadas, campos entrecomillados, BOM |
| Nombres de archivo | coincidencia entre cada fila del CSV y un archivo real, archivos sobrantes, límite de longitud, espacios |
| Metadatos | título vacío o demasiado largo, número de palabras clave, duplicados, entradas vacías, categoría obligatoria |
| Archivos | extensiones permitidas, límites de tamaño, duplicados exactos mediante SHA-256 |
| Imágenes | dimensiones para PNG, JPEG, WebP, GIF, SVG; rango de megapíxeles; lado más corto y más largo |
| Elementos PNG | margen transparente alrededor del contenido (cuadro delimitador alfa), archivos completamente transparentes |
| SVG | mapas de bits incrustados, texto vivo, referencias a fuentes |
| Privacidad | puntero GPS en datos EXIF de archivos JPEG |
| Vídeo | duración, fps, resolución, códec, tasa de bits y pista de audio mediante `ffprobe` |

Lista completa de reglas: [docs/rules.md](docs/rules.md). Ejecuta `stocklint rules` para ver la misma lista desde la CLI.

## Perfiles de plataformas

Los perfiles se guardan en [`profiles/`](profiles/) como archivos JSON simples, separados del motor, para que cualquiera pueda corregir un límite o añadir una plataforma sin tocar el código de validación. Cada perfil registra sus fuentes y una fecha `lastVerified`. Cuando las fuentes de una plataforma discrepan, las notas del perfil lo indican y StockLint muestra una advertencia en lugar de adivinar. Cuando un límite no se pudo verificar, queda en `null` y no se aplica.

## Limitaciones

- StockLint revisa los archivos y metadatos, no la calidad artística, el valor comercial, las marcas registradas visibles en la imagen ni las cesiones de modelo o propiedad.
- En esta versión la detección de contenido similar se limita a duplicados exactos. La detección de imágenes casi duplicadas está en la hoja de ruta.
- La decodificación de margen alfa en PNG admite archivos PNG de 8 y 16 bits no entrelazados, incluidos archivos con paleta de 8 bits (respetando tRNS). Los archivos entrelazados o con paleta de baja profundidad de bits se marcan como omitidos.
- Todavía no se verifica si un bucle de vídeo es continuo sin saltos. Solo se reportan los metadatos del flujo.
- Los archivos EPS y AI solo se validan por extensión y tamaño; no se analiza su contenido interno.

## Contribuir

Las contribuciones son bienvenidas, especialmente actualizaciones de perfiles de plataformas, nuevas reglas y casos de prueba. Consulta [CONTRIBUTING.md](CONTRIBUTING.md) y [docs/GOOD_FIRST_ISSUES.md](docs/GOOD_FIRST_ISSUES.md).

## Hoja de ruta

Consulta [ROADMAP.md](ROADMAP.md).

## Licencia

MIT. Consulta [LICENSE](LICENSE).
