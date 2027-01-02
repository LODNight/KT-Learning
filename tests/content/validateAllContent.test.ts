import { describe, expect, it } from 'vitest';
import {
  CHAPTERS,
  LESSONS,
  LEVELS,
  getChapter,
  getLesson,
  getLessonsByChapter,
  getLevel,
  getLevelsByChapter,
} from '@/content';
import { LESSON_CATALOG, LEVEL_CATALOG } from '@/content/catalog';
import { getLessonGuide } from '@/content/lessonGuides';
import { evaluateLevel } from '@/engine/evaluator';
import { runPython } from '@/engine/python';
import type { EditorMode, LabSceneType } from '@/types/content';
import { MAX_MVP_LEVELS } from '@/types/progress';

const EXPECTED_CHAPTER_IDS = ['ch1', 'ch2', 'ch3', 'ch4', 'ch5', 'ch6', 'ch7', 'ch8', 'ch9', 'ch10'] as const;

const EXPECTED_LESSON_COUNTS: Record<string, number> = {
  ch1: 3,
  ch2: 3,
  ch3: 4,
  ch4: 4,
  ch5: 3,
  ch6: 3,
  ch7: 4,
  ch8: 3,
  ch9: 4,
  ch10: 3,
};

const EXPECTED_SCENE_TYPES: Record<string, LabSceneType> = {
  ch1: 'variables',
  ch2: 'branching',
  ch3: 'loop',
  ch4: 'list',
  ch5: 'function',
  ch6: 'string',
  ch7: 'dict',
  ch8: 'function',
  ch9: 'oop',
  ch10: 'algo',
};

const EXPECTED_LEVEL_MODES: Record<string, EditorMode[]> = {
  ch1: ['fill-blank', 'debug', 'free'],
  ch2: ['fill-blank', 'debug', 'free', 'free'],
  ch3: ['fill-blank', 'fill-blank', 'debug', 'free', 'free'],
  ch4: ['fill-blank', 'debug', 'free'],
  ch5: ['fill-blank', 'debug', 'free'],
  ch6: ['fill-blank', 'debug', 'free', 'free'],
  ch7: ['fill-blank', 'debug', 'free', 'free', 'free'],
  ch8: ['fill-blank', 'debug', 'free', 'free'],
  ch9: ['fill-blank', 'debug', 'free', 'free', 'free'],
  ch10: ['fill-blank', 'debug', 'free', 'free'],
};

describe('KT-Learning 5-chapter curriculum content validation', () => {
  it('keeps lightweight catalog metadata 100% synchronized with full LESSONS and LEVELS', () => {
    expect(LESSON_CATALOG).toEqual(
      LESSONS.map(({ id, chapterId, order, title, subtitleVi, sceneType }) => ({
        id,
        chapterId,
        order,
        title,
        subtitleVi,
        sceneType,
      }))
    );
    expect(LEVEL_CATALOG).toEqual(
      LEVELS.map(({ id, chapterId, order, title, descriptionVi, editorMode }) => ({
        id,
        chapterId,
        order,
        title,
        descriptionVi,
        editorMode,
      }))
    );
  });

  it('exposes all chapters, lessons, and MAX_MVP_LEVELS levels with unique IDs', () => {
    expect(CHAPTERS).toHaveLength(EXPECTED_CHAPTER_IDS.length);
    expect(CHAPTERS.map((c) => c.id)).toEqual([...EXPECTED_CHAPTER_IDS]);
    expect(CHAPTERS.map((c) => c.order)).toEqual(
      EXPECTED_CHAPTER_IDS.map((_, idx) => idx + 1)
    );

    for (const chapter of CHAPTERS) {
      expect(chapter.title.trim().length).toBeGreaterThan(0);
      expect(chapter.subtitleVi.trim().length).toBeGreaterThan(0);
      expect(chapter.descriptionVi.trim().length).toBeGreaterThan(0);
      expect(chapter.accentColor.trim().length).toBeGreaterThan(0);
      expect(chapter.concepts.length).toBeGreaterThan(0);
      expect(getChapter(chapter.id)).toEqual(chapter);
    }

    const expectedTotalLessons = Object.values(EXPECTED_LESSON_COUNTS).reduce(
      (sum, count) => sum + count,
      0
    );
    expect(LESSONS).toHaveLength(expectedTotalLessons);
    expect(new Set(LESSONS.map((l) => l.id)).size).toBe(LESSONS.length);

    expect(LEVELS).toHaveLength(MAX_MVP_LEVELS);
    expect(new Set(LEVELS.map((l) => l.id)).size).toBe(LEVELS.length);

    for (const chapterId of EXPECTED_CHAPTER_IDS) {
      const chLessons = getLessonsByChapter(chapterId);
      expect(chLessons).toHaveLength(EXPECTED_LESSON_COUNTS[chapterId]);
      expect(chLessons.map((l) => l.order)).toEqual(
        chLessons.map((_, idx) => idx + 1)
      );
      for (const lesson of chLessons) {
        expect(lesson.sceneType).toBe(EXPECTED_SCENE_TYPES[chapterId]);
        expect(getLesson(chapterId, lesson.id)).toEqual(lesson);
      }

      const chLevels = getLevelsByChapter(chapterId);
      expect(chLevels.map((lv) => lv.editorMode)).toEqual(
        EXPECTED_LEVEL_MODES[chapterId]
      );
      const baseOrder = chLevels[0]?.order === 0 ? 0 : 1;
      expect(chLevels.map((lv) => lv.order)).toEqual(
        chLevels.map((_, idx) => idx + baseOrder)
      );
      for (const level of chLevels) {
        expect(getLevel(chapterId, level.id)).toEqual(level);
      }
    }

    expect(getChapter('missing')).toBeUndefined();
    expect(getLesson('ch1', 'missing')).toBeUndefined();
    expect(getLevel('ch1', 'missing')).toBeUndefined();
  });

  it('links lessons to valid levels inside the same chapter', () => {
    for (const chapterId of EXPECTED_CHAPTER_IDS) {
      const chLessons = getLessonsByChapter(chapterId);
      const chLevelIds = new Set(getLevelsByChapter(chapterId).map((lv) => lv.id));

      for (const lesson of chLessons) {
        if (lesson.nextLevelId !== undefined) {
          expect(
            chLevelIds.has(lesson.nextLevelId),
            `Lesson ${lesson.id} nextLevelId '${lesson.nextLevelId}' not found in ${chapterId}`
          ).toBe(true);
        }
      }

      const lastLesson = chLessons[chLessons.length - 1];
      expect(
        lastLesson.nextLevelId,
        `Last lesson ${lastLesson.id} should point to a valid nextLevelId`
      ).toBeDefined();
      expect(chLevelIds.has(lastLesson.nextLevelId!)).toBe(true);
    }
  });

  it('executes every Module 1 lesson starterCode cleanly with trace steps and Vietnamese explanations', () => {
    for (const lesson of LESSONS) {
      expect(lesson.title.trim().length, `${lesson.id} title`).toBeGreaterThan(0);
      expect(lesson.subtitleVi.trim().length, `${lesson.id} subtitleVi`).toBeGreaterThan(0);
      expect(lesson.goalVi.trim().length, `${lesson.id} goalVi`).toBeGreaterThan(0);
      const guide = getLessonGuide(lesson.id);
      expect(guide, `Missing LessonGuide for ${lesson.id}`).toBeDefined();
      expect(guide!.analogyVi.trim().length, `${lesson.id} analogyVi`).toBeGreaterThan(0);
      expect(guide!.keyPointsVi.length, `${lesson.id} keyPointsVi`).toBeGreaterThanOrEqual(2);
      expect(guide!.syntaxCode.trim().length, `${lesson.id} syntaxCode`).toBeGreaterThan(0);
      expect(guide!.pitfallVi.trim().length, `${lesson.id} pitfallVi`).toBeGreaterThan(0);
      expect(guide!.tryItVi.trim().length, `${lesson.id} tryItVi`).toBeGreaterThan(0);

      const totalLines = lesson.starterCode.split(/\r?\n/).length;
      const explanationEntries = Object.entries(lesson.lineExplanationsVi);
      expect(
        explanationEntries.length,
        `${lesson.id} should define lineExplanationsVi`
      ).toBeGreaterThan(0);

      for (const [lineKey, explanation] of explanationEntries) {
        const lineNum = Number(lineKey);
        expect(Number.isInteger(lineNum), `${lesson.id} line key ${lineKey}`).toBe(true);
        expect(lineNum, `${lesson.id} line ${lineNum} >= 1`).toBeGreaterThanOrEqual(1);
        expect(
          lineNum,
          `${lesson.id} line ${lineNum} <= ${totalLines}`
        ).toBeLessThanOrEqual(totalLines);
        expect(
          explanation.trim().length,
          `${lesson.id} explanation for line ${lineNum}`
        ).toBeGreaterThan(0);
      }

      const result = runPython(lesson.starterCode);
      expect(
        result.error,
        `Lesson ${lesson.id} failed to execute: ${result.error?.messageVi ?? ''}`
      ).toBeUndefined();
      expect(
        result.steps.length,
        `Lesson ${lesson.id} produced no trace steps`
      ).toBeGreaterThan(0);
    }
  });

  it('validates every level world geometry, hints, and fill-blank lockedLines', () => {
    for (const level of LEVELS) {
      expect(level.title.trim().length, `${level.id} title`).toBeGreaterThan(0);
      expect(level.descriptionVi.trim().length, `${level.id} descriptionVi`).toBeGreaterThan(0);
      expect(level.hintsVi.length, `${level.id} hints count`).toBeGreaterThanOrEqual(2);
      for (const hint of level.hintsVi) {
        expect(hint.trim().length, `${level.id} hint text`).toBeGreaterThan(0);
      }

      const world = level.initialWorld;
      expect(world.width, `${level.id} width`).toBeGreaterThanOrEqual(4);
      expect(world.width, `${level.id} width`).toBeLessThanOrEqual(6);
      expect(world.height, `${level.id} height`).toBeGreaterThanOrEqual(3);
      expect(world.height, `${level.id} height`).toBeLessThanOrEqual(5);
      expect(world.tiles, `${level.id} tiles height`).toHaveLength(world.height);
      for (const row of world.tiles) {
        expect(row, `${level.id} tiles row width`).toHaveLength(world.width);
      }

      expect(world.robot.x).toBeGreaterThanOrEqual(0);
      expect(world.robot.x).toBeLessThan(world.width);
      expect(world.robot.y).toBeGreaterThanOrEqual(0);
      expect(world.robot.y).toBeLessThan(world.height);
      const spawnTile = world.tiles[world.robot.y][world.robot.x];
      expect(spawnTile).not.toBe('wall');
      expect(spawnTile).not.toBe('void');

      if (level.editorMode === 'fill-blank') {
        const lineCount = level.starterCode.split(/\r?\n/).length;
        expect(
          level.lockedLines,
          `fill-blank level ${level.id} must define lockedLines`
        ).toBeDefined();
        expect(
          level.lockedLines!.length,
          `fill-blank level ${level.id} lockedLines must be non-empty`
        ).toBeGreaterThan(0);

        const uniqueLocked = new Set(level.lockedLines!);
        expect(uniqueLocked.size, `${level.id} lockedLines should be unique`).toBe(
          level.lockedLines!.length
        );
        for (const lineNum of level.lockedLines!) {
          expect(Number.isInteger(lineNum)).toBe(true);
          expect(lineNum, `${level.id} locked line ${lineNum}`).toBeGreaterThanOrEqual(1);
          expect(lineNum, `${level.id} locked line ${lineNum}`).toBeLessThanOrEqual(lineCount);
        }
        expect(
          uniqueLocked.size,
          `fill-blank level ${level.id} must leave at least 1 editable line`
        ).toBeLessThan(lineCount);
      }
    }
  });

  it('earns 3 stars on every Module 2 level referenceSolution and does not pre-pass starterCode', () => {
    for (const level of LEVELS) {
      const refExec = runPython(level.referenceSolution, level.initialWorld);
      expect(
        refExec.error,
        `Level ${level.id} referenceSolution errored: ${refExec.error?.messageVi ?? ''}`
      ).toBeUndefined();

      const refEval = evaluateLevel(level, level.referenceSolution, refExec, false);
      expect(
        refEval.passed,
        `Level ${level.id} failed evaluation: ${refEval.reasonsVi.join(' | ')}`
      ).toBe(true);
      expect(
        refEval.stars,
        `Level ${level.id} earned ${refEval.stars} stars (lines ${refEval.effectiveLines}/${level.starThresholds.parLines}, steps ${refEval.stepCount}/${level.starThresholds.maxSteps})`
      ).toBe(3);

      const starterExec = runPython(level.starterCode, level.initialWorld);
      const starterEval = evaluateLevel(level, level.starterCode, starterExec, false);
      expect(
        starterEval.passed,
        `Level ${level.id} starterCode should not already pass before learner edits`
      ).toBe(false);
    }
  });
});
