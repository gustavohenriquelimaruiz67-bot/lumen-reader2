# Formato `lumen-pack`

Um *pack* é um arquivo JSON (UTF-8) que descreve **uma publicação**: metadados, documentos de texto e, opcionalmente, itens de mídia. É assim que o conteúdo chega ao Lumen Reader — o app não traz publicações de terceiros embutidas.

Como instalar um pack:

- **Biblioteca → ícone de importar** (seletor de arquivos);
- abrir o arquivo `.json` a partir de outro app (o Android oferece o Lumen Reader);
- **Catálogos** (veja `CATALOG_FORMAT.md`), que aponta para a URL https do pack;
- **Catálogos → Instalação manual**, colando uma URL https.

Tudo é validado antes de gravar. Se algo estiver errado, nada é instalado e o app mostra o motivo.

## Estrutura

```json
{
  "format": "lumen-pack",
  "version": 1,
  "publication": {
    "id": "minha.publicacao.pt",
    "title": "Título completo",
    "shortTitle": "Título curto",
    "kind": "book",
    "year": 2026,
    "lang": "pt",
    "description": "Texto curto exibido nos detalhes.",
    "color": "#6C8CFF",
    "version": 1
  },
  "documents": [
    {
      "key": "cap-1",
      "title": "Capítulo 1",
      "kind": "chapter",
      "group": "Parte I",
      "blocks": [
        { "type": "heading", "text": "Um título" },
        { "type": "para", "text": "Um parágrafo.", "footnotes": ["Uma nota de rodapé."] },
        { "type": "verse", "num": 1, "text": "Texto numerado." },
        { "type": "quote", "text": "Uma citação." },
        { "type": "list", "text": "Primeiro item\nSegundo item" }
      ]
    }
  ],
  "media": [
    {
      "id": "faixa-1",
      "kind": "audio",
      "title": "Faixa 1",
      "url": "https://exemplo.com/faixa-1.mp3",
      "durationMs": 180000
    }
  ]
}
```

## Campos

### Raiz

| Campo | Obrigatório | Descrição |
|---|---|---|
| `format` | sim | Exatamente `"lumen-pack"`. |
| `version` | sim | Exatamente `1`. |
| `publication` | sim | Metadados (abaixo). |
| `documents` | sim | Lista **não vazia** de documentos. |
| `media` | não | Lista de itens de mídia ligados à publicação. |

### `publication`

| Campo | Obrigatório | Descrição |
|---|---|---|
| `id` | sim | Identificador estável. Regex `[A-Za-z0-9._-]{1,64}`. Reinstalar um pack com o mesmo `id` **atualiza** a publicação. |
| `title` | sim | Título completo (não pode ser vazio). |
| `shortTitle` | não | Título curto, usado em rótulos. Padrão: `title`. |
| `kind` | sim | `bible`, `book`, `brochure`, `tract`, `magazine`, `manual`, `workbook`, `weekly` ou `other`. |
| `lang` | sim | Código de idioma, por exemplo `pt` ou `en`. Usado nos filtros de idioma. |
| `year` | não | Número. |
| `description` | não | Texto curto. |
| `color` | não | Cor `#RRGGBB` usada na capa gerada. Padrão `#6C8CFF`. |
| `version` | não | Inteiro. Aumente a cada revisão para o catálogo indicar "atualização disponível". Padrão `1`. |
| `weekStart` | não | Só para `kind: "weekly"`. Data ISO (`AAAA-MM-DD`) de uma **segunda-feira**, ou `"auto"` para "a semana atual no momento da instalação". |

### `documents[]`

| Campo | Obrigatório | Descrição |
|---|---|---|
| `title` | sim | Título exibido no sumário e no leitor. |
| `blocks` | sim | Lista de blocos (pode ser vazia, mas o documento fica sem texto). |
| `key` | não | Chave estável dentro da publicação (use letras, números, `-` e `_`). **Notas, marcações e marcadores ficam ligados a `(publication.id, key)`**; manter a chave estável entre versões preserva os dados do usuário. Padrão: `b{book}c{chapter}` se houver `book` e `chapter`; senão, a posição (1, 2, 3…). Chaves repetidas recebem `_` no final. |
| `kind` | não | `chapter`, `article` ou `section`. Padrão: `chapter` se houver `book`, senão `article`. |
| `book`, `chapter` | não | Números. Habilitam a navegação "outra tradução" quando duas publicações usam a mesma numeração. |
| `group` | não | Rótulo de agrupamento no sumário (por exemplo "Parte I"). Documentos consecutivos com o mesmo `group` ficam juntos. |

### `blocks[]`

| Campo | Obrigatório | Descrição |
|---|---|---|
| `type` | sim | `heading`, `para`, `verse`, `quote` ou `list`. |
| `text` | sim | Texto simples (sem HTML). Em `list`, **cada linha (`\n`) é um item**. |
| `num` | não | Número do versículo, só faz sentido em `verse`. |
| `footnotes` | não | Lista de textos. Um indicador aparece no bloco e abre as notas num painel. |

Cada bloco pode ser selecionado, marcado com uma das 6 cores, receber nota e marcador, e entra na pesquisa.

### `media[]`

| Campo | Obrigatório | Descrição |
|---|---|---|
| `id` | sim | Identificador único do item (global no app). |
| `kind` | sim | `audio`, `video` ou `image`. |
| `title` | sim | Título. |
| `url` | sim | URL **https** absoluta do arquivo. O app não hospeda mídia. |
| `thumb` | não | URL https de uma miniatura. |
| `durationMs` | não | Duração em milissegundos (é atualizada quando o item é reproduzido). |
| `size` | não | Tamanho em bytes, usado só para exibir. |
| `lang` | não | Padrão: o `lang` da publicação. |
| `group` | não | Rótulo de agrupamento. |
| `weekStart` | não | Segunda-feira ISO ou `"auto"`. Se ausente, herda o `weekStart` da publicação. A aba **Reuniões** agrupa mídia por essa data. |

## Regras e limites

- Só **https** é aceito para baixar packs e mídia remota (exceto `https://localhost`).
- Nenhuma credencial é lida do pack; o app não executa código vindo de packs.
- O tamanho não tem limite fixo, mas packs muito grandes (dezenas de MB de texto) levam mais tempo para instalar. Divida em várias publicações quando fizer sentido.
- Reinstalar um pack substitui **documentos e blocos** da publicação. Notas, marcações, marcadores, histórico e o estado de favorito **não são tocados**.
- Você é responsável pelos direitos sobre o conteúdo que colocar num pack.

## Outros formatos de arquivo

O app também reconhece, na importação e na abertura de arquivos:

- `lumen-playlist` — lista de reprodução exportada (`{ "format": "lumen-playlist", "version": 1, "name": "…", "items": [ … ] }`);
- `lumen-backup` — backup das notas, marcações, marcadores, etiquetas, listas, histórico e preferências.

Ambos são gerados pelo próprio app (menu da lista / Configurações → Backup).

## Exemplos

Veja `assets/packs/*.json` — o guia do app e a "semana de exemplo" são packs reais embutidos.
