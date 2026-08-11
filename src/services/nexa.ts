// Service layer. Today every function reads from the mock data module.
// Later, swap these bodies for Lovable Cloud queries or server functions —
// the UI only ever talks to this file.

import {
  courses,
  internships,
  projects,
  recommendations,
  routine,
  student,
  suggestedPrompts,
  trends,
  type Course,
  type Internship,
  type Project,
  type Recommendation,
  type RoutineTask,
  type Trend,
} from "@/data/mock";

export const getStudent = () => student;
export const getRoutine = (): RoutineTask[] => routine;
export const getCourses = (): Course[] => courses;
export const getProjects = (): Project[] => projects;
export const getInternships = (): Internship[] => internships;
export const getRecommendations = (): Recommendation[] => recommendations;
export const getTrends = (): Trend[] => trends;
export const getSuggestedPrompts = (): string[] => suggestedPrompts;

export const routineCompletion = (tasks: RoutineTask[]) =>
  tasks.length === 0 ? 0 : Math.round((tasks.filter((t) => t.done).length / tasks.length) * 100);
