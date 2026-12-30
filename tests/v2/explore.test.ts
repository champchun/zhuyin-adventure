import { describe, expect, it } from 'vitest';
import { adjacentObstacle, findPath, obstacleAt, reachableFrom } from '../../src/v2/core/explore';
import { newSaveV2 } from '../../src/v2/core/save';
import { activeObstacles } from '../../src/v2/core/obstacle';
import { OBSTACLES } from '../../src/v2/data/obstacles';

describe('reachableFrom', () => {
  it('BFS 回傳可達格（key = y*1000+x）', () => {
    const grid = ['..#.', '..#.', '....'];
    const seen = reachableFrom({ x: 0, y: 0 }, (x, y) => grid[y]?.[x] === '.');
    expect(seen.size).toBe(10);
    expect(seen.has(3 + 0 * 1000)).toBe(true);
    const blocked = reachableFrom({ x: 0, y: 0 }, (x, y) => grid[y]?.[x] === '.' && y < 2);
    expect(blocked.has(3)).toBe(false);
  });
});

describe('obstacleAt / adjacentObstacle', () => {
  const all = OBSTACLES; // ob_rps (9,7)、ob_leaves (14,7)
  it('obstacleAt：只認所在格', () => {
    expect(obstacleAt(9, 7, all)?.id).toBe('ob_rps');
    expect(obstacleAt(14, 7, all)?.id).toBe('ob_leaves');
    expect(obstacleAt(19, 11, all)).toBeUndefined();
    expect(obstacleAt(20, 10, all)).toBeUndefined();
  });
  it('adjacentObstacle：朝向那一格有擋路者才回傳', () => {
    expect(adjacentObstacle({ x: 8, y: 7 }, 'right', all)?.id).toBe('ob_rps');
    expect(adjacentObstacle({ x: 8, y: 7 }, 'left', all)).toBeUndefined();
    expect(adjacentObstacle({ x: 8, y: 7 }, 'up', all)).toBeUndefined();
    expect(adjacentObstacle({ x: 10, y: 7 }, 'left', all)?.id).toBe('ob_rps');
    expect(adjacentObstacle({ x: 7, y: 7 }, 'right', all)).toBeUndefined(); // 隔一格不算
  });
  it('已通過的（不在 activeObstacles）不會回傳', () => {
    const solved = { ...newSaveV2(), solved: ['ob_rps'] };
    expect(adjacentObstacle({ x: 8, y: 7 }, 'right', activeObstacles(solved))).toBeUndefined();
    expect(adjacentObstacle({ x: 13, y: 7 }, 'right', activeObstacles(solved))?.id).toBe('ob_leaves');
  });
});

describe('findPath', () => {
  const grid = ['..#.', '..#.', '....'];
  const walk = (x: number, y: number) => grid[y]?.[x] === '.';
  it('繞過障礙走到目標，不含起點', () => {
    const p = findPath({ x: 0, y: 0 }, (x, y) => x === 3 && y === 0, walk)!;
    expect(p[p.length - 1]).toEqual({ x: 3, y: 0 });
    expect(p.length).toBe(7);
    expect(p.some((s) => s.x === 2 && s.y < 2)).toBe(false);
  });
  it('起點就是目標：回空陣列；走不到：回 null', () => {
    expect(findPath({ x: 0, y: 0 }, (x, y) => x === 0 && y === 0, walk)).toEqual([]);
    expect(findPath({ x: 0, y: 0 }, (x, y) => x === 9 && y === 9, walk)).toBeNull();
  });
});
