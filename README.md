# Lumen Reader

Leitor e app de estudo para **Android**, feito com **React Native + Expo (SDK 58) + TypeScript + Expo Router**, com visual **Glass** (vidro translúcido com desfoque real, bordas luminosas, sombras suaves e micro-animações) em todas as telas.

O projeto nasceu da análise de um APK de referência (um app de leitura e estudo com Bíblia, biblioteca de publicações, reuniões semanais, notas, playlists e player). A estrutura, as telas, a navegação, os fluxos e o comportamento foram recriados; o **visual foi totalmente refeito** e a **identidade é própria** (nome, ícone e textos originais).

> **Estado da entrega — leia antes de compilar**
> Este código foi escrito e verificado num ambiente **sem acesso ao npm**. Não foi possível instalar dependências, rodar `tsc` com os tipos reais, abrir o Metro, nem gerar um APK. O que foi verificado e o que não foi está em [Verificação](#verificação). Siga o passo a passo abaixo; os primeiros comandos (`expo install --fix` e `npm run check`) existem justamente para fechar essa lacuna.

---

## Sumário

1. [Instalação e execução](#instalação-e-execução)
2. [Gerar o APK](#gerar-o-apk)
3. [O que o app faz](#o-que-o-app-faz)
4. [Conteúdo: packs e catálogos](#conteúdo-packs-e-catálogos)
5. [Design system Glass](#design-system-glass)
6. [Arquitetura](#arquitetura)
7. [Dados, permissões e privacidade](#dados-permissões-e-privacidade)
8. [O que dependia de servidor (e como foi tratado)](#o-que-dependia-de-servidor-e-como-foi-tratado)
9. [Verificação](#verificação)
10. [Limitações conhecidas](#limitações-conhecidas)
11. [Solução de problemas](#solução-de-problemas)

---

## Instalação e execução

Requisitos: Node 20+ (recomendado 22), JDK 17, Android Studio (SDK Platform 35/36 e um emulador ou aparelho com depuração USB).

```bash
npm install
npx expo install --fix      # alinha TODAS as versões ao SDK instalado (importante: veja a nota abaixo)
npm run check               # verificação estática + tsc --noEmit
```

> **Nota sobre versões.** As versões em `package.json` foram escritas de memória para o SDK 58 e **não puderam ser conferidas contra o registro**. `npx expo install --fix` corrige o que estiver fora do intervalo. Se algum pacote não existir na versão indicada, o `npm install` avisará — rode `npx expo install <pacote>` para obter a versão certa.

Rodar no Android:

```bash
npx expo run:android        # compila e abre um *development build* (recomendado)
```

Use **development build**, não o Expo Go: o desfoque real em Android (`BlurTargetView`), o picture-in-picture do `expo-video` e os filtros de abertura de arquivos (`intentFilters`) dependem de código nativo do projeto.

Scripts:

| Comando | O que faz |
|---|---|
| `npm start` | Metro / Expo CLI |
| `npm run android` | build de desenvolvimento + execução |
| `npm run typecheck` | `tsc --noEmit` com os tipos reais |
| `npm run verify` | checagens estáticas do projeto (`scripts/verify.mjs`) |
| `npm run check` | `verify` + `typecheck` |
| `npm run align` | `expo install --fix` |
| `npm run doctor` | `expo-doctor` |
| `npm run prebuild` | gera a pasta `android/` |
| `python3 scripts/i18n-keys.py --missing` | confere as chaves de tradução pt/en |
| `python3 scripts/make-icons.py` | regenera os ícones (requer Pillow) |

## Gerar o APK

Um comando, sem perguntas, pensado também para ser executado por IDE ou assistente. Passo a passo completo, códigos de saída e triagem de erros em [`docs/BUILD.md`](docs/BUILD.md):

```bash
npm run build:apk          # local (JDK 17 + Android SDK) → dist/lumen-reader.apk
npm run build:apk:cloud    # na nuvem da Expo (EAS), sem Android SDK local
```

As opções manuais abaixo fazem a mesma coisa.

**Opção A — EAS Build (nuvem, não exige Android SDK local)**

```bash
npm i -g eas-cli
eas login
eas build -p android --profile preview      # gera um .apk instalável
```

O perfil `preview` de `eas.json` produz APK; o `production` produz AAB para a Play Store.

**Opção B — local, com Android Studio**

```bash
npx expo prebuild --platform android        # cria android/
cd android && ./gradlew assembleRelease     # APK em android/app/build/outputs/apk/release/
```

Também dá para abrir a pasta `android/` no Android Studio e usar *Build → Build APK(s)*. O `release` gerado pelo template é assinado com a chave de debug — serve para testes. Para publicar, crie seu próprio keystore (não incluído, e ignorado pelo `.gitignore`).

Pacote Android: `app.lumen.reader` (altere em `app.json` → `android.package`, antes de publicar).

## O que o app faz

Cinco abas, como no app de referência:

| Aba | Funções |
|---|---|
| **Início** | continuar leitura, recentes, favoritos, texto do dia, novidades, menu (histórico, marcadores, catálogos, novidades, configurações) |
| **Bíblia** | 66 livros e 1.189 capítulos, grade por livro, escolha de tradução, texto carregado sob demanda e guardado offline |
| **Biblioteca** | publicações e mídia, filtros por tipo e idioma, ordenação, favoritos, importar pack, download de mídia |
| **Reuniões** | navegação por semana, materiais e mídia da semana, "tocar tudo", criar lista da semana |
| **Estudo pessoal** | notas com etiquetas e busca, listas de reprodução (criar, renomear, exportar, importar), atalhos para marcadores, histórico e backup |

Telas e fluxos adicionais:

- **Leitor** — seleção por toque longo, 6 cores de marcação, nota ligada ao trecho, 10 marcadores por publicação, notas de rodapé, busca dentro da publicação, tamanho/entrelinha/fonte com prévia ao vivo, anterior/próximo, posição de leitura lembrada, "outra tradução" para a Bíblia, compartilhar e copiar.
- **Publicação** — capa, continuar/começar, sumário agrupado, mídia ligada, atualizar a partir da origem, favoritar, excluir.
- **Pesquisa** — texto (agrupado por documento, termo destacado), publicações, notas e mídia; filtros e escopo; histórico de buscas.
- **Notas** — editor com cor, etiquetas, citação do trecho, proteção contra sair com alterações pendentes; página de etiqueta (renomear/excluir).
- **Playlists** — itens com trecho inicial/final e ação ao terminar (continuar / parar / congelar), reordenar, duplicar, adicionar da biblioteca, de arquivos ou da galeria.
- **Player** — áudio, vídeo e imagem em fila; ±10 s, anterior/próximo, velocidade, repetição (desligada / tudo / um), tela cheia, imagem em imagem (Android), respeito aos trechos inicial/final, tratamento de erro com tentar de novo / pular.
- **Configurações** — tema, idioma (pt/en), idiomas de conteúdo, glass (reduzir transparência, intensidade do desfoque, vibração), leitura, mídia e downloads (dados móveis, modo offline, início e fim de listas), armazenamento (tamanhos e limpar cache), catálogos e links online, backup/restauração, limpeza de dados, termos, privacidade e sobre.
- **Abertura de arquivos** — o Android oferece o app para `.json`, áudio e vídeo; o conteúdo é detectado (pack, lista, backup ou mídia) e importado.
- **Boas-vindas e termos** na primeira execução.

Nada é "botão de enfeite": cada ação chama a camada de dados/serviços, mostra estado de carregamento, erro e sucesso, e persiste.

## Conteúdo: packs e catálogos

**O app não traz publicações de terceiros.** O conteúdo entra por dois formatos JSON abertos:

- **`lumen-pack`** — uma publicação (texto em blocos + mídia opcional). Veja [`docs/PACK_FORMAT.md`](docs/PACK_FORMAT.md).
- **`lumen-catalog`** — um índice https que lista packs, mídia, notícias, textos do dia. Veja [`docs/CATALOG_FORMAT.md`](docs/CATALOG_FORMAT.md) e [`catalog.example.json`](catalog.example.json).

Já vêm incluídos (em `assets/packs/`, texto próprio): o **Guia do Lumen Reader** (pt e en) e uma **semana de exemplo**, que serve para testar a aba Reuniões sem nenhum conteúdo externo.

Importar: Biblioteca → ícone de importar; abrir um `.json` pelo Android; ou Catálogos → instalação manual por URL https.

**Bíblia.** O texto vem do serviço público [bible-api.com](https://bible-api.com), um capítulo por vez, com intervalo mínimo de ~2,2 s entre pedidos novos (o serviço limita a taxa) e cache em SQLite — depois de aberto, o capítulo funciona offline. Traduções iniciais: `arc1911`, `blivre`, `web`, `kjv`; outras podem ser adicionadas em Catálogos → Traduções. Verifique os termos e a licença de cada tradução antes de distribuir o app.

## Design system Glass

Todas as superfícies usam **um único material** (`GlassSurface`):

```
desfoque do papel de parede  +  preenchimento translúcido  +  reflexo no topo  +  borda luminosa de 1 px  +  sombra suave
```

- **Tokens centralizados** em `src/theme/tokens.ts` (espaçamento, raios, níveis de blur `thin/regular/thick`, opacidades, animação, tipografia, cores claro/escuro, cores de marcação) e `src/theme/ThemeProvider.tsx`.
- **Android:** o `expo-blur` no Android amostra os pixels de uma view-alvo. O `GlassProvider` renderiza **um papel de parede estático** (gradiente + manchas de cor) dentro de um `BlurTargetView`, e todos os `BlurView` do app apontam para ele — um custo baixo e um material consistente. `expo-glass-effect` é exclusivo de iOS e **não é usado**.
- **Fallback:** se não houver alvo de blur, ou se o usuário ligar "reduzir transparência", a superfície vira um preenchimento translúcido/opaco com o mesmo visual — a leitura nunca depende do desfoque. Linhas de lista usam `blur={false}` (só a camada translúcida) por desempenho.
- **Feedback:** `PressableScale` (escala + opacidade), vibração (`expo-haptics`, desligável), transições de entrada em menus, diálogos e painéis.

Componentes reutilizáveis (`src/components/glass/`):

| Componente | Uso |
|---|---|
| `GlassSurface` | material base |
| `GlassCard`, `GlassPanel`, `GlassListRow` | cartões, painéis agrupados, linhas |
| `GlassButton`, `GlassIconButton` | botões (variantes `glass`, `primary`, `danger`, `plain`; tamanhos `sm/md/lg`) |
| `GlassChip`, `GlassSegmented`, `GlassSlider`, `GlassSwitch` | controles |
| `GlassInput` | campo de texto com ícone, rótulo, limpar |
| `GlassHeader` (via `Screen`) | cabeçalho com blur e cantos inferiores arredondados |
| `GlassTabBar` | barra inferior flutuante |
| `UIProvider` / `useUI()` | `alert`, `confirm`, `prompt`, `menu` (dropdown), `sheet`, `choose`, `toast` — todos em vidro |

Fontes: o app usa as **fontes do sistema** (sans e serif), sem arquivos de fonte embutidos, para não carregar licenças. Para usar outra, adicione o arquivo em `assets/fonts/`, carregue com `expo-font` em `app/_layout.tsx` e troque os nomes em `fonts` (`tokens.ts`).

## Arquitetura

```
src/
  app/            rotas (Expo Router): (tabs)/, reader/, pub/, note/, tag/, playlist/, player, search,
                  settings, catalog, bookmarks, history, news, welcome, legal/
  components/
    glass/        material e controles Glass, UIProvider (alert/menu/sheet/toast)
    ui/           Screen, Text, Icon, PressableScale, States (vazio/carregando/erro)
    domain/       cartões e menus de domínio (PubCard, NoteCard, useMediaMenu, useImportFlow, …)
    reader/       BlockView, SelectionBar, TextSizeSheet, BookmarkSheets
    player/       fila de reprodução
  db/             SQLite (expo-sqlite): schema, publicações, dados do usuário, playlists, misc, eventos
  services/       network, packs, catálogos, bibleApi, media, importer, backup, share
  store/          configurações (store externo mínimo, persistido)
  i18n/           pt/en por área, `t()` e `useT()` tipados
  theme/          tokens e ThemeProvider
  types/, utils/, hooks/, data/
assets/           ícones, packs embutidos
docs/             formatos de pack e catálogo
scripts/          verify.mjs, i18n-keys.py, make-icons.py
```

Pontos de projeto:

- **Dados reativos:** `emitChange(topics)` + `useLive(topics, fetcher, deps)` — telas se atualizam quando os dados mudam, sem estado duplicado.
- **Notas, marcações e marcadores não têm chave estrangeira para a publicação.** Atualizar ou excluir uma publicação não destrói o que o usuário escreveu.
- **Rede centralizada** em `services/network.ts`: só https, tempo-limite, modo offline, regra de dados móveis para downloads.
- **i18n tipado:** `t('chave.inexistente')` é erro de compilação; `scripts/i18n-keys.py` confere pt/en.
- **Sem `typedRoutes`:** os links usam helpers em `utils/nav.ts`.

## Dados, permissões e privacidade

- Tudo fica em **SQLite local** e em arquivos no armazenamento do app. Sem conta, sem analytics, sem servidor próprio.
- Conexões de rede apenas por ação do usuário: baixar pack/catálogo/mídia, abrir link, buscar capítulos da Bíblia.
- Permissões Android declaradas: `INTERNET`, `ACCESS_NETWORK_STATE`, `WAKE_LOCK`. Bloqueadas: `READ/WRITE_EXTERNAL_STORAGE`, `RECORD_AUDIO`, `SYSTEM_ALERT_WINDOW`. Arquivos e galeria usam os seletores do sistema (sem permissão de armazenamento); a câmera não é usada.
- **Backup** (`lumen-backup`): notas, etiquetas, marcações, marcadores, listas, histórico e preferências, em um JSON que você exporta e restaura.

## O que dependia de servidor (e como foi tratado)

A análise do APK mostrou que o app de referência depende de serviços online que **não fazem parte do APK** e que não podem ser recuperados dele:

| Dependência no original | Tratamento aqui |
|---|---|
| Catálogo online de publicações e mídia (API e CDN do publicador) | **Não replicado.** Substituído por catálogos `lumen-catalog` que o *usuário* configura. Nenhuma URL ou chave do original foi usada. |
| Conteúdo das publicações (texto, imagens, áudio, vídeo) | **Não incluído.** O app só lê packs que o usuário fornece. Não há contorno de proteção de conteúdo. |
| Contas, sincronização e serviços de backup do publicador | **Não replicado.** Substituído por backup/restauração manual em arquivo. |
| Notificações push e telemetria | **Não replicado** (sem servidor; o app não envia dados). |
| Marca, logotipos, ícones e textos do original | **Não usados.** Nome, ícone e textos são originais. |

Nenhuma credencial, endpoint privado ou chave foi inventada ou extraída. O único serviço externo embutido é a API pública do bible-api.com, sem chave.

Este projeto **não é afiliado** ao app de referência nem ao seu publicador.

## Verificação

**Feito (neste ambiente):**

- Sintaxe de todos os 93 arquivos `.ts/.tsx` (`scripts/verify.mjs`).
- Todos os imports resolvem (aliases `@/`, relativos, pacotes listados no `package.json`) e **todo nome importado existe** no módulo de origem.
- Todas as rotas usadas em `router.push/replace` e nos helpers de `utils/nav.ts` correspondem a uma tela.
- Packs embutidos válidos; arquivos de `app.json` existem; a lista da Bíblia soma 66 livros / 1.189 capítulos.
- i18n: 0 chaves faltando em pt e en.
- **`tsc` em modo `strict`** sobre todo o código com *stubs* para react/react-native/expo (tipos reais indisponíveis offline): sem erros nos nossos próprios tipos, chaves de tradução, assinaturas internas e exports. Isso foi comprovado com erros plantados, que o verificador detectou.
- Nomes de todos os ícones Ionicons conferidos contra a lista oficial (via `react-icons/io5`, mesma família).
- APIs de terceiros conferidas na documentação: `expo-file-system` (objetos `File`/`Directory`; `File.copy` é assíncrono e usa `await`), `expo-video`, `BottomTabNavigationOptions.sceneStyle` e `tabBar`.

**Não feito (impossível aqui — faça você):**

- `npm install` e versões das dependências (rode `npx expo install --fix`).
- `npm run typecheck` com os **tipos reais**. Os stubs tratam React Native e Expo como `any`, então props inválidas passadas a componentes nativos e assinaturas de bibliotecas de terceiros **não** foram checadas. Podem aparecer poucos erros de tipo na primeira execução; são correções pequenas.
- Execução no Metro, em emulador ou aparelho; **geração do APK**; aparência real do desfoque em diferentes aparelhos; desempenho.
- Leitura de arquivos `content://` entregues por outros apps em todos os provedores (há *fallback*, mas não foi testado).

Ordem sugerida para o primeiro teste: `npm install` → `npx expo install --fix` → `npm run check` → `npx expo run:android` → abrir o **Guia** na Biblioteca → importar um pack seu → abrir um capítulo da Bíblia (com internet).

## Limitações conhecidas

- **O player para ao sair da tela** (não há mini-player nem controle em segundo plano/notificação). O `expo-video` está configurado para segundo plano e PiP, mas a UI de mini-player não foi implementada.
- A Bíblia depende de internet na **primeira** abertura de cada capítulo e do limite de taxa do serviço; um capítulo por vez, com espera entre eles.
- Sem sincronização entre aparelhos (só backup manual).
- Sem suporte a iOS/web: o projeto é Android-first (nada específico de iOS é usado, mas não foi configurado nem testado).
- Sem pesquisa dentro de imagens, sem leitura de formatos além de `lumen-pack` (por exemplo EPUB/PDF).
- Apenas pt e en na interface.

## Solução de problemas

- **`npm install` reclama de peer dependencies:** o `.npmrc` já define `legacy-peer-deps=true`; use `npx expo install --fix` em seguida.
- **Erro de tipo em `Tabs`/`sceneStyle` ou em `expo-video`:** confirme as versões instaladas (`npx expo-doctor`) e compare com a documentação do SDK instalado; os pontos de contato com essas APIs são `src/app/(tabs)/_layout.tsx` e `src/app/player.tsx`.
- **Sem desfoque no aparelho:** ligue/desligue *Reduzir transparência* em Configurações; em aparelhos muito simples o app usa o preenchimento translúcido de propósito. Confirme que está rodando um *development build* e não o Expo Go.
- **Capítulo da Bíblia não carrega:** o serviço pode estar limitando pedidos; aguarde alguns segundos e toque em tentar novamente.
- **Limpar tudo e recomeçar:** `npx expo prebuild --platform android --clean` recria `android/`; para zerar os dados do app, desinstale-o.
