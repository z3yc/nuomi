import { describe, expect, it } from 'vitest';
import { chooseBubble } from '../bubble';

describe('chooseBubble', () => {
  it.each([
    ['head', '摸摸头～'],
    ['body', '好舒服呀！'],
    ['drag', '哇，要飞起来啦！'],
    ['drop', '安全着陆～'],
    ['error', '我还没准备好，请检查模型文件。']
  ] as const)('returns the expected text for %s', (kind, expected) => {
    expect(chooseBubble(kind)).toBe(expected);
  });
});

