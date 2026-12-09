# Gerar o APK (guia para execução automática)

Este guia é escrito para ser seguido por uma IDE ou um assistente de código, passo a passo, sem perguntas. Cada comando tem código de saída próprio (ver `scripts/build-apk.mjs`).

## Pré-requisitos

| Item | Como verificar | Obrigatório para |
|---|---|---|
| Node 20+ (22 recomendado) | `node -v` | tudo |
| `node_modules/` instalado | existe a pasta `node_modules/expo` | tudo |
| JDK 17 ou mais novo | `java -version` | build local |
| Android SDK | `ANDROID_HOME` definido ou Android Studio instalado | build local |
| EAS CLI e login | `eas whoami` | build na nuvem |

## Sequência

```bash
npm install
npx expo install --fix          # alinha as versões ao SDK 58
npm run build:apk               # verificação + build local → dist/lumen-reader.apk
```

Build na nuvem (sem Android SDK local):

```bash
npm install -g eas-cli
eas login
npm run build:apk:cloud         # EAS compila o perfil "preview" (APK) e imprime o link de download
```

Se a pasta `android/` estiver desatualizada ou corrompida: `npm run build:apk:clean`.

## Saídas esperadas

- `dist/lumen-reader.apk`: APK local (o script copia para cá).
- Build na nuvem: link e QR code no terminal.

## Triagem de erros

| Código | Causa | Ação |
|---|---|---|
| 10 | Node antigo | instalar Node 22 LTS |
| 11 | Java ausente ou < 17 | instalar JDK 17 e definir `JAVA_HOME` |
| 12 | Android SDK não encontrado | instalar pelo Android Studio e definir `ANDROID_HOME` |
| 20 | sem `node_modules` | `npm install` |
| 21 | `npm run check` falhou | corrigir o erro de tipo/verificação indicado na saída |
| 30 | `expo prebuild` falhou | rodar `npx expo-doctor` e `npx expo install --fix` |
| 31 | Gradle falhou | procurar `FAILURE:` no log; geralmente versão de SDK/JDK ou dependência nativa |
| 32 | APK não gerado | refazer com `npm run build:apk:clean` |
| 40 | EAS ausente ou sem login | `npm install -g eas-cli && eas login` |

## Notas

- O APK local é assinado com a chave de debug (é o padrão do template). Serve para teste. Para a Play Store, use o perfil `production` do EAS (gera AAB) ou configure um keystore próprio.
- `android/` é gerada pelo `expo prebuild` e está no `.gitignore`. Não edite à mão; mudanças nativas vão em `app.json` (plugins) ou em `expo-*`.
- Na primeira vez, o Gradle baixa várias centenas de MB. Não interrompa o processo.
