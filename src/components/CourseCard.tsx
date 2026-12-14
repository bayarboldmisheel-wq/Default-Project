import { Link } from 'react-router-dom';
import { ArrowUpRight, Clock3, Sparkles } from 'lucide-react';
import type { Course } from '../lib/types';
import { percent } from '../lib/labels';
import { ProgressBar } from './Progress';

export function CourseCard({ course }: { course: Course }) {
  return (
    <Link to={`/courses/${course.slug}`} className={`course-card accent-${course.accent}`}>
      <div className="course-cover">
        <span className="course-level">{course.level}</span>
        <span className="course-jp">{course.japaneseTitle}</span>
        <Sparkles size={20} className="course-sparkle" aria-hidden="true" />
      </div>
      <div className="course-body">
        <div className="course-topline">
          <span className="pill pill-soft">JLPT {course.level}</span>
          <span className="course-hours">
            <Clock3 size={14} /> {course.hours} цаг
          </span>
        </div>
        <div className="course-title-row">
          <h3>{course.title}</h3>
          <ArrowUpRight size={19} className="card-arrow" />
        </div>
        <p className="course-desc">{course.description}</p>
        <div className="course-meta">
          <span>{course.lessonCount} хичээл</span>
          {course.completedCount > 0 && (
            <>
              <span className="dot-sep">·</span>
              <span>{course.completedCount} дууссан</span>
            </>
          )}
        </div>
        {course.completedCount > 0 && (
          <ProgressBar value={course.completedCount} total={course.lessonCount} tone="ink" />
        )}
      </div>
    </Link>
  );
}

export function CourseProgressRow({ course }: { course: Course }) {
  const pct = percent(course.completedCount, course.lessonCount);
  return (
    <Link to={`/courses/${course.slug}`} className="course-progress-row">
      <span className={`course-level-chip accent-${course.accent}`}>{course.level}</span>
      <div className="course-progress-main">
        <div className="course-progress-title">
          <strong>{course.title}</strong>
          <span className="muted small">
            {course.completedCount}/{course.lessonCount} хичээл
          </span>
        </div>
        <ProgressBar value={course.completedCount} total={course.lessonCount} tone="mint" />
      </div>
      <span className="course-progress-pct">{pct}%</span>
    </Link>
  );
}
