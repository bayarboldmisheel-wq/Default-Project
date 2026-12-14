export type User = {
  id: number;
  name: string;
  email: string;
  createdAt: string;
};

export type Accent = 'yellow' | 'pink' | 'mint' | 'peri' | 'lav' | 'coral';
export type Difficulty = 'beginner' | 'intermediate' | 'advanced';
export type Level = 'N5' | 'N4' | 'N3' | 'N2' | 'N1';
export type CardStatus = 'learned' | 'difficult' | 'learning';

export type Collection = {
  id: number;
  title: string;
  description: string;
  category: string;
  difficulty: Difficulty;
  level: Level | null;
  isPublic: boolean;
  accent: Accent;
  ownerId: number | null;
  ownerName: string | null;
  cardCount: number;
  learnedCount?: number;
  createdAt: string;
  updatedAt: string;
};

export type Flashcard = {
  id: number;
  collectionId: number;
  japanese: string;
  reading: string;
  romaji: string;
  mongolian: string;
  exampleJp: string;
  exampleMn: string;
  position: number;
};

export type CollectionDetail = {
  collection: Collection;
  cards: Flashcard[];
  progress: Record<string, CardStatus>;
  canEdit: boolean;
};

export type Course = {
  id: number;
  slug: string;
  title: string;
  japaneseTitle: string;
  level: Level;
  description: string;
  objectives: string[];
  accent: Accent;
  hours: number;
  lessonCount: number;
  completedCount: number;
};

export type LessonExample = { jp: string; mn: string };
export type LessonSection = {
  title: string;
  body: string;
  examples?: LessonExample[];
  tip?: string;
};
export type VocabularyItem = { jp: string; reading: string; mn: string };

export type Lesson = {
  id: number;
  courseId: number;
  position: number;
  title: string;
  japaneseTitle: string;
  summary: string;
  duration: number;
  vocabulary: VocabularyItem[];
  content?: LessonSection[];
  completed?: boolean;
};

export type CourseDetail = {
  course: Course;
  lessons: Lesson[];
  nextLessonId: number | null;
};

export type LessonDetail = {
  course: Course;
  lesson: Lesson;
  completed: boolean;
  previous: { id: number; position: number; title: string } | null;
  next: { id: number; position: number; title: string } | null;
  lessonNumber: number;
  totalLessons: number;
};

export type Activity = {
  id: number;
  type: string;
  title: string;
  detail: string;
  createdAt: string;
};

export type DashboardData = {
  user: User;
  stats: {
    personalCollections: number;
    personalCards: number;
    learned: number;
    difficult: number;
    lessonsCompleted: number;
    studiedCards: number;
    streak: number;
    todayCards: number;
    dailyGoal: number;
  };
  collections: Collection[];
  courses: Course[];
  recentCollections: Collection[];
  activity: Activity[];
  week: { date: string; count: number }[];
};
