# Formato `lumen-catalog`

Um *catálogo* é um índice JSON hospedado em qualquer endereço **https**. Ele lista os packs disponíveis e, opcionalmente, mídia avulsa, notícias, textos diários e links. O Lumen Reader **não vem com nenhum catálogo configurado** — o usuário adiciona o seu em **Configurações → Conteúdo → Catálogos** (ou pelo atalho no menu da tela inicial).

Ao sincronizar, o app:

1. baixa o JSON e valida `format`/`version`;
2. guarda as notícias (`news`), textos diários (`daily`) e mídia (`media`) no banco local;
3. guarda a lista de publicações e mostra, para cada uma, *Instalar*, *Atualizar* ou *Instalada* (comparando `version` com o que está instalado);
4. só baixa um pack quando o usuário toca em instalar.

## Estrutura

```json
{
  "format": "lumen-catalog",
  "version": 1,
  "title": "Meu catálogo",
  "updatedAt": "2026-12-01",
  "publications": [
    {
      "id": "minha.publicacao.pt",
      "title": "Título completo",
      "shortTitle": "Curto",
      "kind": "book",
      "lang": "pt",
      "year": 2026,
      "version": 2,
      "description": "Texto curto.",
      "color": "#6C8CFF",
      "size": 412000,
      "packUrl": "packs/minha.publicacao.pt.json",
      "updatedAt": "2026-12-01"
    }
  ],
  "media": [
    {
      "id": "faixa-1",
      "kind": "audio",
      "title": "Faixa 1",
      "url": "media/faixa-1.mp3",
      "weekStart": "auto"
    }
  ],
  "news": [
    { "id": "n1", "title": "Novidade", "body": "Texto.", "url": "https://exemplo.com/n1", "date": "2026-12-01" }
  ],
  "daily": [
    { "date": "12-06", "ref": "Origem do texto", "text": "Texto do dia." }
  ],
  "links": [
    { "title": "Meu site", "url": "https://exemplo.com" }
  ]
}
```

## Campos

### Raiz

| Campo | Obrigatório | Descrição |
|---|---|---|
| `format` | sim | `"lumen-catalog"`. |
| `version` | sim | `1`. |
| `publications` | sim | Lista (pode ser vazia). |
| `title` | não | Nome exibido na tela de catálogos. Padrão: a URL. |
| `updatedAt` | não | Texto livre (data). |
| `media`, `news`, `daily`, `links` | não | Veja abaixo. |

### `publications[]`

Os mesmos campos de `publication` em `PACK_FORMAT.md` (`id`, `title`, `shortTitle`, `kind`, `lang`, `year`, `description`, `color`, `version`, `weekStart`), mais:

| Campo | Obrigatório | Descrição |
|---|---|---|
| `packUrl` | sim | Endereço do pack. Pode ser absoluto (`https://…`) ou **relativo** à URL do catálogo. |
| `size` | não | Bytes, só informativo. |
| `updatedAt` | não | Texto livre. |

Entradas sem `id`, `title` ou `packUrl` são ignoradas.

### `media[]`

Mesmos campos de `media[]` do pack (`id`, `kind`, `title`, `url`, `thumb`, `durationMs`, `size`, `lang`, `group`, `weekStart`). `url` e `thumb` podem ser relativos ao catálogo. O app guarda cada item como `c-<id>`. Itens sem `id`, `url` ou `kind` válido são ignorados.

### `news[]`

| Campo | Obrigatório | Descrição |
|---|---|---|
| `id` | sim | Único dentro do catálogo (o app guarda como `c-<id>`). |
| `title` | sim | Título. |
| `body` | sim | Texto simples. |
| `date` | sim | `AAAA-MM-DD`. |
| `url` | não | Link https aberto no navegador interno. |

### `daily[]`

| Campo | Obrigatório | Descrição |
|---|---|---|
| `date` | sim | `MM-DD` (repete todo ano) ou `AAAA-MM-DD`. |
| `text` | sim | Texto exibido no card "do dia" da tela inicial. |
| `ref` | sim | Origem ou referência do texto. |

### `links[]`

Reservado para indicar links úteis do catálogo. O app não os adiciona sozinho às "Links online" do usuário.

## Hospedagem

Qualquer hospedagem de arquivos estáticos serve (GitHub Pages, S3, um servidor seu). Requisitos:

- **https** com certificado válido;
- o servidor precisa responder `200` com JSON; CORS não é necessário (o app não roda num navegador);
- URLs relativas são resolvidas a partir do endereço do catálogo.

Veja `catalog.example.json` na raiz do projeto.
