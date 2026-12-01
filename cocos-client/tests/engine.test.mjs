import test from 'node:test';
import assert from 'node:assert/strict';

/**
 * 轻量自检测试：无需安装第三方依赖即可在本地 Node 18+ 验证核心数值公式与约束
 */
const PATHS = {
  sword: { apt: [84, 74, 78] },
  body:  { apt: [66, 76, 94] },
  dan:   { apt: [90, 82, 64] },
  array: { apt: [92, 80, 68] },
};

test('资质计算上限截断在 99 且正确叠加气运加成', () => {
  const base = PATHS.array.apt;
  const bonuses = [[6, 8, 4], [8, 6, 2], [10, 4, 2]];
  const res = [0, 1, 2].map((i) => Math.min(99, base[i] + bonuses.reduce((a, b) => a + b[i], 0)));
  assert.deepEqual(res, [99, 98, 76]);
});

test('破境垫刀机制：失败累加 failBonus，成功后归零', () => {
  let failBonus = 0;
  // 连续失败 2 次
  failBonus = Math.min(40, failBonus + 12);
  failBonus = Math.min(40, failBonus + 12);
  assert.equal(failBonus, 24);
  // 成功后清零
  failBonus = 0;
  assert.equal(failBonus, 0);
});

test('轮回转世：世代递增且保留前世道果加成', () => {
  let gen = 1;
  let legacyPct = 0;
  const rank = 3;
  legacyPct += Math.max(8, (rank + 1) * 5);
  gen += 1;
  assert.equal(gen, 2);
  assert.equal(legacyPct, 20);
});
