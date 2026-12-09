// Strings for the "meetings" area. Keys are prefixed with "meetings." and every key in `pt` must
// exist in `en` (enforced by the type of `en`). Keys ending in ".one" are the singular form used
// automatically when the `count` variable is 1.
export const pt = {
  'meetings.createPlaylist': 'Criar playlist da semana',
  'meetings.emptyMessage': 'Pacotes semanais e mídia com data de semana aparecem aqui. Importe um pacote ou sincronize um catálogo.',
  'meetings.emptyTitle': 'Nenhuma semana disponível',
  'meetings.materials': 'Materiais da semana',
  'meetings.media': 'Mídia da semana',
  'meetings.newerWeek': 'Semana seguinte',
  'meetings.noMaterials': 'Nenhuma publicação para esta semana.',
  'meetings.noMedia': 'Nenhuma mídia para esta semana.',
  'meetings.olderWeek': 'Semana anterior',
  'meetings.playAll': 'Reproduzir tudo',
  'meetings.playlistCreated': 'Playlist criada',
  'meetings.playlistName': 'Semana {week}',
  'meetings.thisWeek': 'Esta semana',
  'meetings.week': 'Semana',
} as const;

export const en: Record<keyof typeof pt, string> = {
  'meetings.createPlaylist': 'Create playlist from week',
  'meetings.emptyMessage': 'Weekly packs and media with a week date show up here. Import a pack or sync a catalog.',
  'meetings.emptyTitle': 'No weeks available',
  'meetings.materials': 'This week’s materials',
  'meetings.media': 'This week’s media',
  'meetings.newerWeek': 'Next week',
  'meetings.noMaterials': 'No publication for this week.',
  'meetings.noMedia': 'No media for this week.',
  'meetings.olderWeek': 'Previous week',
  'meetings.playAll': 'Play all',
  'meetings.playlistCreated': 'Playlist created',
  'meetings.playlistName': 'Week {week}',
  'meetings.thisWeek': 'This week',
  'meetings.week': 'Week',
};
