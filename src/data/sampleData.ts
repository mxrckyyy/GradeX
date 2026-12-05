import type { Activity, Settings, Subject, Template } from '../types'

// Sample data only — illustrative UI content. No real calculations or persistence.
export const sampleSettings: Settings = {
  gradingScale: 'percentage',
  passingMark: 75,
  targetGrade: 90,
}

export const sampleSubjects: Subject[] = [
  {
    id: 'sub-math',
    name: 'Mathematics in the Modern World',
    units: 3,
    components: [
      {
        id: 'm-q',
        name: 'Quizzes',
        weight: 30,
        dropLowest: 1,
        scores: [
          { id: 'm-q1', label: 'Quiz 1', score: 18, maxScore: 20, date: '2026-11-10' },
          { id: 'm-q2', label: 'Quiz 2', score: 15, maxScore: 20, date: '2026-11-18' },
          { id: 'm-q3', label: 'Quiz 3', score: null, maxScore: 20, date: '2026-11-28' },
        ],
      },
      {
        id: 'm-m',
        name: 'Midterm Exam',
        weight: 30,
        scores: [{ id: 'm-m1', label: 'Midterm Exam', score: 84, maxScore: 100, date: '2026-11-20' }],
      },
      {
        id: 'm-f',
        name: 'Final Exam',
        weight: 40,
        scores: [{ id: 'm-f1', label: 'Final Exam', score: null, maxScore: 100 }],
      },
    ],
  },
  {
    id: 'sub-eng',
    name: 'Purposive Communication',
    units: 3,
    components: [
      { id: 'e-p', name: 'Performance Tasks', weight: 40, scores: [
        { id: 'e-p1', label: 'Speech', score: 92, maxScore: 100, date: '2026-11-12' },
        { id: 'e-p2', label: 'Essay', score: 88, maxScore: 100, date: '2026-11-25' },
      ]},
      { id: 'e-q', name: 'Quizzes', weight: 20, scores: [
        { id: 'e-q1', label: 'Quiz 1', score: 9, maxScore: 10, date: '2026-11-08' },
      ]},
      { id: 'e-f', name: 'Final Project', weight: 40, scores: [
        { id: 'e-f1', label: 'Final Project', score: null, maxScore: 100 },
      ]},
    ],
  },
  {
    id: 'sub-prog',
    name: 'Computer Programming 1',
    units: 3,
    components: [
      { id: 'p-l', name: 'Laboratory', weight: 40, scores: [
        { id: 'p-l1', label: 'Lab 1', score: 95, maxScore: 100, date: '2026-11-05' },
        { id: 'p-l2', label: 'Lab 2', score: 100, maxScore: 100, date: '2026-11-19' },
        { id: 'p-l3', label: 'Lab 3', score: 90, maxScore: 100, date: '2026-11-26' },
      ]},
      { id: 'p-q', name: 'Quizzes', weight: 20, dropLowest: 1, scores: [
        { id: 'p-q1', label: 'Quiz 1', score: 14, maxScore: 20, date: '2026-11-11' },
        { id: 'p-q2', label: 'Quiz 2', score: 18, maxScore: 20, date: '2026-11-22' },
      ]},
      { id: 'p-e', name: 'Major Exam', weight: 40, scores: [
        { id: 'p-e1', label: 'Major Exam', score: 91, maxScore: 100, date: '2026-11-29' },
      ]},
    ],
  },
  {
    id: 'sub-pe',
    name: 'PATHFit 1',
    units: 2,
    excludeFromGWA: true,
    components: [
      { id: 'pe-a', name: 'Attendance', weight: 30, scores: [
        { id: 'pe-a1', label: 'Attendance', score: 28, maxScore: 30, date: '2026-11-30' },
      ]},
      { id: 'pe-p', name: 'Performance', weight: 70, scores: [
        { id: 'pe-p1', label: 'Fitness Test', score: 85, maxScore: 100, date: '2026-11-15' },
      ]},
    ],
  },
  {
    id: 'sub-sts',
    name: 'Science, Technology and Society',
    units: 3,
    components: [
      { id: 's-r', name: 'Reports', weight: 30, scores: [
        { id: 's-r1', label: 'Report 1', score: 0, maxScore: 100, date: '2026-11-14' }, // score of zero (not missing)
      ]},
      { id: 's-m', name: 'Midterm', weight: 30, scores: [
        { id: 's-m1', label: 'Midterm Exam', score: 72, maxScore: 100, date: '2026-11-21' },
      ]},
      { id: 's-f', name: 'Final', weight: 40, scores: [
        { id: 's-f1', label: 'Final Exam', score: null, maxScore: 100 },
      ]},
    ],
  },
]

export const sampleTemplates: Template[] = [
  {
    id: 'tpl-1',
    name: 'Lecture (Quizzes / Midterm / Final)',
    components: [
      { name: 'Quizzes', weight: 30, dropLowest: 1 },
      { name: 'Midterm Exam', weight: 30 },
      { name: 'Final Exam', weight: 40 },
    ],
  },
  {
    id: 'tpl-2',
    name: 'Laboratory + Lecture',
    components: [
      { name: 'Laboratory', weight: 40 },
      { name: 'Quizzes', weight: 20 },
      { name: 'Major Exam', weight: 40 },
    ],
  },
  {
    id: 'tpl-3',
    name: 'Performance-Based',
    components: [
      { name: 'Performance Tasks', weight: 50 },
      { name: 'Quizzes', weight: 20 },
      { name: 'Final Project', weight: 30 },
    ],
  },
]

export const sampleActivities: Activity[] = [
  { id: 'a1', subjectName: 'Computer Programming 1', label: 'Major Exam', score: 91, maxScore: 100, date: '2026-11-29' },
  { id: 'a2', subjectName: 'PATHFit 1', label: 'Attendance', score: 28, maxScore: 30, date: '2026-11-30' },
  { id: 'a3', subjectName: 'Purposive Communication', label: 'Essay', score: 88, maxScore: 100, date: '2026-11-25' },
  { id: 'a4', subjectName: 'Science, Technology and Society', label: 'Midterm Exam', score: 72, maxScore: 100, date: '2026-11-21' },
  { id: 'a5', subjectName: 'Mathematics in the Modern World', label: 'Midterm Exam', score: 84, maxScore: 100, date: '2026-11-20' },
  { id: 'a6', subjectName: 'Science, Technology and Society', label: 'Report 1', score: 0, maxScore: 100, date: '2026-11-14' },
]
