import { describe, it, expect } from 'vitest';
import { createEmptyWorldState } from '@/types/trace';
import { MAX_MVP_LEVELS, MAX_MVP_STARS } from '@/types/progress';
import { LEVEL_CATALOG } from '@/content/catalog';

describe('Core contracts', () => {
  it('creates an immutable default world state with robot facing East', () => {
    const world = createEmptyWorldState(5, 5);
    expect(world.width).toBe(5);
    expect(world.height).toBe(5);
    expect(world.robot.facing).toBe('E');
    expect(world.robot.x).toBe(0);
    expect(world.robot.y).toBe(0);
    expect(world.robot.inventory).toEqual([]);
    expect(world.tiles).toHaveLength(5);
    expect(world.tiles[0]).toHaveLength(5);
    expect(world.tiles[0][0]).toBe('floor');
    expect(world.items).toEqual([]);
    expect(world.switches).toEqual([]);
    expect(world.gates).toEqual([]);
    expect(world.terminals).toEqual([]);
    expect(world.crates).toEqual([]);
  });

  it('defines consistent MVP star ceiling', () => {
    expect(MAX_MVP_LEVELS).toBe(LEVEL_CATALOG.length);
    expect(MAX_MVP_STARS).toBe(MAX_MVP_LEVELS * 3);
  });
});
