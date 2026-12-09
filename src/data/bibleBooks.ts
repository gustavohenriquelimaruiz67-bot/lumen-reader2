// Canonical list of the 66 books (public knowledge). `usfm` ids are the standard
// 3-letter codes used by open Bible data services.

export interface BibleBook {
  /** 1..66 */
  n: number;
  usfm: string;
  pt: string;
  en: string;
  /** Short label for compact grids. */
  abbrPt: string;
  chapters: number;
  testament: 'OT' | 'NT';
}

const B = (n: number, usfm: string, pt: string, en: string, abbrPt: string, chapters: number): BibleBook => ({
  n,
  usfm,
  pt,
  en,
  abbrPt,
  chapters,
  testament: n <= 39 ? 'OT' : 'NT',
});

export const BIBLE_BOOKS: BibleBook[] = [
  B(1, 'GEN', 'Gênesis', 'Genesis', 'Gn', 50),
  B(2, 'EXO', 'Êxodo', 'Exodus', 'Êx', 40),
  B(3, 'LEV', 'Levítico', 'Leviticus', 'Lv', 27),
  B(4, 'NUM', 'Números', 'Numbers', 'Nm', 36),
  B(5, 'DEU', 'Deuteronômio', 'Deuteronomy', 'Dt', 34),
  B(6, 'JOS', 'Josué', 'Joshua', 'Js', 24),
  B(7, 'JDG', 'Juízes', 'Judges', 'Jz', 21),
  B(8, 'RUT', 'Rute', 'Ruth', 'Rt', 4),
  B(9, '1SA', '1 Samuel', '1 Samuel', '1Sm', 31),
  B(10, '2SA', '2 Samuel', '2 Samuel', '2Sm', 24),
  B(11, '1KI', '1 Reis', '1 Kings', '1Rs', 22),
  B(12, '2KI', '2 Reis', '2 Kings', '2Rs', 25),
  B(13, '1CH', '1 Crônicas', '1 Chronicles', '1Cr', 29),
  B(14, '2CH', '2 Crônicas', '2 Chronicles', '2Cr', 36),
  B(15, 'EZR', 'Esdras', 'Ezra', 'Ed', 10),
  B(16, 'NEH', 'Neemias', 'Nehemiah', 'Ne', 13),
  B(17, 'EST', 'Ester', 'Esther', 'Et', 10),
  B(18, 'JOB', 'Jó', 'Job', 'Jó', 42),
  B(19, 'PSA', 'Salmos', 'Psalms', 'Sl', 150),
  B(20, 'PRO', 'Provérbios', 'Proverbs', 'Pv', 31),
  B(21, 'ECC', 'Eclesiastes', 'Ecclesiastes', 'Ec', 12),
  B(22, 'SNG', 'Cantares', 'Song of Solomon', 'Ct', 8),
  B(23, 'ISA', 'Isaías', 'Isaiah', 'Is', 66),
  B(24, 'JER', 'Jeremias', 'Jeremiah', 'Jr', 52),
  B(25, 'LAM', 'Lamentações', 'Lamentations', 'Lm', 5),
  B(26, 'EZK', 'Ezequiel', 'Ezekiel', 'Ez', 48),
  B(27, 'DAN', 'Daniel', 'Daniel', 'Dn', 12),
  B(28, 'HOS', 'Oseias', 'Hosea', 'Os', 14),
  B(29, 'JOL', 'Joel', 'Joel', 'Jl', 3),
  B(30, 'AMO', 'Amós', 'Amos', 'Am', 9),
  B(31, 'OBA', 'Obadias', 'Obadiah', 'Ob', 1),
  B(32, 'JON', 'Jonas', 'Jonah', 'Jn', 4),
  B(33, 'MIC', 'Miqueias', 'Micah', 'Mq', 7),
  B(34, 'NAM', 'Naum', 'Nahum', 'Na', 3),
  B(35, 'HAB', 'Habacuque', 'Habakkuk', 'Hc', 3),
  B(36, 'ZEP', 'Sofonias', 'Zephaniah', 'Sf', 3),
  B(37, 'HAG', 'Ageu', 'Haggai', 'Ag', 2),
  B(38, 'ZEC', 'Zacarias', 'Zechariah', 'Zc', 14),
  B(39, 'MAL', 'Malaquias', 'Malachi', 'Ml', 4),
  B(40, 'MAT', 'Mateus', 'Matthew', 'Mt', 28),
  B(41, 'MRK', 'Marcos', 'Mark', 'Mc', 16),
  B(42, 'LUK', 'Lucas', 'Luke', 'Lc', 24),
  B(43, 'JHN', 'João', 'John', 'Jo', 21),
  B(44, 'ACT', 'Atos', 'Acts', 'At', 28),
  B(45, 'ROM', 'Romanos', 'Romans', 'Rm', 16),
  B(46, '1CO', '1 Coríntios', '1 Corinthians', '1Co', 16),
  B(47, '2CO', '2 Coríntios', '2 Corinthians', '2Co', 13),
  B(48, 'GAL', 'Gálatas', 'Galatians', 'Gl', 6),
  B(49, 'EPH', 'Efésios', 'Ephesians', 'Ef', 6),
  B(50, 'PHP', 'Filipenses', 'Philippians', 'Fp', 4),
  B(51, 'COL', 'Colossenses', 'Colossians', 'Cl', 4),
  B(52, '1TH', '1 Tessalonicenses', '1 Thessalonians', '1Ts', 5),
  B(53, '2TH', '2 Tessalonicenses', '2 Thessalonians', '2Ts', 3),
  B(54, '1TI', '1 Timóteo', '1 Timothy', '1Tm', 6),
  B(55, '2TI', '2 Timóteo', '2 Timothy', '2Tm', 4),
  B(56, 'TIT', 'Tito', 'Titus', 'Tt', 3),
  B(57, 'PHM', 'Filemom', 'Philemon', 'Fm', 1),
  B(58, 'HEB', 'Hebreus', 'Hebrews', 'Hb', 13),
  B(59, 'JAS', 'Tiago', 'James', 'Tg', 5),
  B(60, '1PE', '1 Pedro', '1 Peter', '1Pe', 5),
  B(61, '2PE', '2 Pedro', '2 Peter', '2Pe', 3),
  B(62, '1JN', '1 João', '1 John', '1Jo', 5),
  B(63, '2JN', '2 João', '2 John', '2Jo', 1),
  B(64, '3JN', '3 João', '3 John', '3Jo', 1),
  B(65, 'JUD', 'Judas', 'Jude', 'Jd', 1),
  B(66, 'REV', 'Apocalipse', 'Revelation', 'Ap', 22),
];

export const TOTAL_CHAPTERS = BIBLE_BOOKS.reduce((s, b) => s + b.chapters, 0); // 1189

export function bookByNumber(n: number): BibleBook | undefined {
  return BIBLE_BOOKS[n - 1];
}

export function bookName(n: number, lang: 'pt' | 'en'): string {
  const b = bookByNumber(n);
  return b ? (lang === 'pt' ? b.pt : b.en) : String(n);
}
