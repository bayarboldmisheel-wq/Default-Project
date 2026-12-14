import type { Accent, Difficulty, Level } from './types';

export const difficultyLabels: Record<Difficulty, string> = {
  beginner: 'Анхан',
  intermediate: 'Дунд',
  advanced: 'Ахисан',
};

export const difficultyOptions = [
  { value: 'beginner', label: 'Анхан шат' },
  { value: 'intermediate', label: 'Дунд шат' },
  { value: 'advanced', label: 'Ахисан шат' },
];

export const levelOptions: { value: Level; label: string }[] = [
  { value: 'N5', label: 'N5 · Анхан' },
  { value: 'N4', label: 'N4 · Суурь' },
  { value: 'N3', label: 'N3 · Дунд' },
  { value: 'N2', label: 'N2 · Ахисан' },
  { value: 'N1', label: 'N1 · Эзэмших' },
];

export const categoryOptions = [
  'Өдөр тутмын',
  'Кана',
  'Канжи',
  'Дүрэм',
  'Аялал',
  'Хоол',
  'Ажил',
  'Соёл',
  'Бусад',
];

export const accents: Accent[] = ['yellow', 'pink', 'mint', 'peri', 'lav', 'coral'];

export const accentLabels: Record<Accent, string> = {
  yellow: 'Нарны шар',
  pink: 'Сакура ягаан',
  mint: 'Ногоон цай',
  peri: 'Тэнгэрийн цэнхэр',
  lav: 'Лаванда',
  coral: 'Шүрэн улбар',
};

export function parseDate(value: string | null | undefined): Date | null {
  if (!value) return null;
  const normalized = value.includes('T') ? value : value.replace(' ', 'T') + 'Z';
  const date = new Date(normalized);
  return Number.isNaN(date.getTime()) ? null : date;
}

export function formatDate(value: string | null | undefined): string {
  const date = parseDate(value);
  if (!date) return '—';
  return `${date.getFullYear()} оны ${date.getMonth() + 1} сарын ${date.getDate()}`;
}

export function relativeTime(value: string | null | undefined): string {
  const date = parseDate(value);
  if (!date) return '—';
  const diff = Date.now() - date.getTime();
  const minutes = Math.floor(diff / 60000);
  if (minutes < 1) return 'саяхан';
  if (minutes < 60) return `${minutes} мин өмнө`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours} цаг өмнө`;
  const days = Math.floor(hours / 24);
  if (days === 1) return 'өчигдөр';
  if (days < 7) return `${days} өдрийн өмнө`;
  return formatDate(value);
}

export function dayLabel(value: string): string {
  const date = new Date(value + 'T00:00:00Z');
  const names = ['Ня', 'Да', 'Мя', 'Лх', 'Пү', 'Ба', 'Бя'];
  return names[date.getUTCDay()] ?? '';
}

export function todayLabel(): string {
  const date = new Date();
  const weekdays = ['Ням', 'Даваа', 'Мягмар', 'Лхагва', 'Пүрэв', 'Баасан', 'Бямба'];
  const months = [
    'нэгдүгээр',
    'хоёрдугаар',
    'гуравдугаар',
    'дөрөвдүгээр',
    'тавдугаар',
    'зургаадугаар',
    'долоодугаар',
    'наймдугаар',
    'есдүгээр',
    'аравдугаар',
    'арван нэгдүгээр',
    'арван хоёрдугаар',
  ];
  return `${weekdays[date.getDay()]}, ${date.getFullYear()} оны ${months[date.getMonth()]} сарын ${date.getDate()}`;
}

export function initials(name: string): string {
  return name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? '')
    .join('');
}

export function speakJapanese(text: string): boolean {
  if (!('speechSynthesis' in window) || !text) return false;
  window.speechSynthesis.cancel();
  const utterance = new SpeechSynthesisUtterance(text);
  utterance.lang = 'ja-JP';
  utterance.rate = 0.82;
  const voices = window.speechSynthesis.getVoices();
  const japanese = voices.find((voice) => voice.lang.toLowerCase().startsWith('ja'));
  if (japanese) utterance.voice = japanese;
  window.speechSynthesis.speak(utterance);
  return true;
}

export function percent(value: number, total: number): number {
  if (!total) return 0;
  return Math.min(100, Math.round((value / total) * 100));
}
