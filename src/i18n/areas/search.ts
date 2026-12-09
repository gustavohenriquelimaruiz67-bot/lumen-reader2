// Strings for the "search" area. Keys are prefixed with "search." and every key in `pt` must
// exist in `en` (enforced by the type of `en`). Keys ending in ".one" are the singular form used
// automatically when the `count` variable is 1.
export const pt = {
  'search.all': 'Tudo',
  'search.emptyMessage': 'Busque em publicações, no texto, nas notas e na mídia. Digite pelo menos 2 letras.',
  'search.emptyTitle': 'O que você procura?',
  'search.inPublication': 'Somente nesta publicação',
  'search.noResultsMessage': 'Nada encontrado para “{q}”.',
  'search.placeholder': 'Buscar em tudo',
  'search.placeholderScoped': 'Buscar nesta publicação',
  'search.recent': 'Buscas recentes',
  'search.searchEverywhere': 'Buscar em tudo',
  'search.text': 'Texto',
  'search.truncated': 'Mostrando os primeiros resultados. Refine a busca para ver outros.',
} as const;

export const en: Record<keyof typeof pt, string> = {
  'search.all': 'All',
  'search.emptyMessage': 'Search publications, text, notes and media. Type at least 2 letters.',
  'search.emptyTitle': 'What are you looking for?',
  'search.inPublication': 'Only in this publication',
  'search.noResultsMessage': 'Nothing found for “{q}”.',
  'search.placeholder': 'Search everything',
  'search.placeholderScoped': 'Search this publication',
  'search.recent': 'Recent searches',
  'search.searchEverywhere': 'Search everywhere',
  'search.text': 'Text',
  'search.truncated': 'Showing the first results. Refine your search to see others.',
};
