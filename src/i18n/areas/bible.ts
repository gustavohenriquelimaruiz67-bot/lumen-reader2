// Strings for the "bible" area. Keys are prefixed with "bible." and every key in `pt` must
// exist in `en` (enforced by the type of `en`). Keys ending in ".one" are the singular form used
// automatically when the `count` variable is 1.
export const pt = {
  'bible.addTranslation': 'Adicionar tradução',
  'bible.added': '{name} adicionada.',
  'bible.chapters': '{count} capítulos',
  'bible.chapters.one': '1 capítulo',
  'bible.customId': 'Outro identificador',
  'bible.customIdHint': 'Use o identificador de uma tradução disponível em bible-api.com.',
  'bible.customIdInvalid': 'Use de 2 a 24 letras, números ou hífens.',
  'bible.emptyMessage': 'Adicione uma tradução para começar. Os capítulos são baixados quando você os abre e ficam salvos para ler off-line.',
  'bible.emptyTitle': 'Nenhuma Bíblia instalada',
  'bible.importHint': 'Instale uma Bíblia completa a partir de um arquivo de pacote (.json).',
  'bible.newTestament': 'Novo Testamento',
  'bible.oldTestament': 'Antigo Testamento',
  'bible.remoteInfo': 'Os capítulos são baixados ao abrir e ficam salvos no aparelho. Capítulos ainda não abertos precisam de internet.',
  'bible.resume': 'Continuar leitura',
  'bible.sourceFooter': 'Texto fornecido por bible-api.com, um serviço gratuito com limite de requisições. O app espera alguns segundos entre um capítulo e outro.',
  'bible.translation': 'Tradução',
  'bible.translationAdded': 'Tradução adicionada',
} as const;

export const en: Record<keyof typeof pt, string> = {
  'bible.addTranslation': 'Add translation',
  'bible.added': '{name} added.',
  'bible.chapters': '{count} chapters',
  'bible.chapters.one': '1 chapter',
  'bible.customId': 'Another identifier',
  'bible.customIdHint': 'Use the identifier of a translation available at bible-api.com.',
  'bible.customIdInvalid': 'Use 2 to 24 letters, numbers or hyphens.',
  'bible.emptyMessage': 'Add a translation to get started. Chapters are downloaded when you open them and stay saved for offline reading.',
  'bible.emptyTitle': 'No Bible installed',
  'bible.importHint': 'Install a complete Bible from a pack file (.json).',
  'bible.newTestament': 'New Testament',
  'bible.oldTestament': 'Old Testament',
  'bible.remoteInfo': 'Chapters are downloaded when opened and stored on the device. Chapters you have not opened yet need internet.',
  'bible.resume': 'Continue reading',
  'bible.sourceFooter': 'Text provided by bible-api.com, a free service with request limits. The app waits a few seconds between chapters.',
  'bible.translation': 'Translation',
  'bible.translationAdded': 'Translation added',
};
