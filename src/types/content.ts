import type { PyValue, WorldState } from './trace';

export type LabSceneType =
  | 'variables'
  | 'branching'
  | 'loop'
  | 'list'
  | 'function'
  | 'string'
  | 'dict'
  | 'oop'
  | 'algo';

export type EditorMode = 'fill-blank' | 'debug' | 'free';

export interface ChapterMeta {
  id: string;
  order: number;
  title: string;
  subtitleVi: string;
  descriptionVi: string;
  accentColor: string;
  concepts: string[];
}

export interface LessonGuide {
  analogyVi: string;
  keyPointsVi: string[];
  syntaxTitleVi: string;
  syntaxCode: string;
  pitfallVi: string;
  tryItVi: string;
}

export interface LessonSpec {
  id: string;
  chapterId: string;
  order: number;
  title: string;
  subtitleVi: string;
  goalVi: string;
  sceneType: LabSceneType;
  starterCode: string;
  lineExplanationsVi: Record<number, string>;
  nextLevelId?: string;
}

export interface WinCondition {
  reachGoal?: boolean;
  collectedItems?: boolean | number | string[];
  unlockedGates?: boolean | string[];
  expectedOutput?: string[];
  expectedVariables?: Record<string, PyValue>;
  expectedCrates?: PyValue[];
  terminalCodes?: Record<string, PyValue>;
}

export interface LevelSpec {
  id: string;
  chapterId: string;
  order: number;
  title: string;
  descriptionVi: string;
  editorMode: EditorMode;
  starterCode: string;
  lockedLines?: number[];
  referenceSolution: string;
  initialWorld: WorldState;
  winCondition: WinCondition;
  starThresholds: {
    parLines: number;
    maxSteps: number;
  };
  hintsVi: string[];
}
