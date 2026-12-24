export type BubbleKind = 'head' | 'body' | 'drag' | 'drop' | 'error';

const BUBBLES: Record<BubbleKind, string> = {
  head: '摸摸头～',
  body: '好舒服呀！',
  drag: '哇，要飞起来啦！',
  drop: '安全着陆～',
  error: '我还没准备好，请检查模型文件。'
};

export function chooseBubble(kind: BubbleKind): string {
  return BUBBLES[kind];
}

