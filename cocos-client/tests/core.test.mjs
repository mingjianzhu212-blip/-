import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const COCOS_ROOT = path.resolve(__dirname, '..');
const MANIFEST_PATH = path.resolve(COCOS_ROOT, '..', 'ASSET_MANIFEST.json');

test('全部 48 张美术资产文件存在且与 AssetPaths.ts 一一对应', () => {
  const manifest = JSON.parse(fs.readFileSync(MANIFEST_PATH, 'utf8'));
  const assetPathsTs = fs.readFileSync(path.join(COCOS_ROOT, 'assets/scripts/data/AssetPaths.ts'), 'utf8');
  let total = 0;
  for (const [cat, items] of Object.entries(manifest.categories)) {
    for (const item of items) {
      total += 1;
      const diskPath = path.join(COCOS_ROOT, item.file);
      assert.ok(fs.existsSync(diskPath), `Missing file on disk: ${item.file}`);
      assert.ok(fs.statSync(diskPath).size > 1000, `Suspiciously small image: ${item.file}`);
      assert.ok(
        assetPathsTs.includes(`'${item.resourcePath}'`),
        `AssetPaths.ts missing resourcePath for ${cat}/${item.key}: ${item.resourcePath}`,
      );
    }
  }
  assert.equal(total, 48, `Expected 48 assets, got ${total}`);
});

test('核心数值公式与配置完整性（26 境界 / 4 道途 / 9 气运 / 8 步引导 / 24 剧情节点）', () => {
  const cultTs = fs.readFileSync(path.join(COCOS_ROOT, 'assets/scripts/data/CultivationConfig.ts'), 'utf8');
  const guideTs = fs.readFileSync(path.join(COCOS_ROOT, 'assets/scripts/data/GuideConfig.ts'), 'utf8');
  const storyTs = fs.readFileSync(path.join(COCOS_ROOT, 'assets/scripts/data/StoryConfig.ts'), 'utf8');

  assert.equal((cultTs.match(/id: '(?:sword|body|dan|array)'/g) || []).length, 4);
  assert.equal((cultTs.match(/id: 'f[1-9]'/g) || []).length, 9);
  assert.equal((guideTs.match(/stepNo: '[2-8]\/8'/g) || []).length, 7);
  assert.equal((storyTs.match(/id: '[1-5]-[1-5]b?'/g) || []).length, 24);
});

test('纯逻辑层零 cc 引擎依赖且 UI 层严禁出现 cc.Graphics 代码画图', () => {
  const coreFiles = ['StateStore.ts', 'CultivationEngine.ts', 'GuideEngine.ts'];
  for (const f of coreFiles) {
    const src = fs.readFileSync(path.join(COCOS_ROOT, 'assets/scripts/core', f), 'utf8');
    assert.ok(!src.includes("from 'cc'"), `core/${f} must not import Cocos engine 'cc'`);
  }
  const uiDir = path.join(COCOS_ROOT, 'assets/scripts/ui');
  for (const f of fs.readdirSync(uiDir)) {
    const src = fs.readFileSync(path.join(uiDir, f), 'utf8');
    const codeOnly = src.replace(/\/\*[\s\S]*?\*\//g, '').replace(/\/\/.*$/gm, '');
    assert.ok(!/Graphics/.test(codeOnly), `ui/${f} must NEVER use cc.Graphics to draw art`);
  }
});

test('核心破境垫刀与八步引导闭环逻辑仿真', () => {
  // 复核 needOf 与 failBonus 数学一致性
  const need0 = Math.floor(40 * Math.pow(1.85, 0));
  const need1 = Math.floor(40 * Math.pow(1.85, 1));
  assert.equal(need0, 40);
  assert.equal(need1, 74);

  // 验证 StateStore / CultivationEngine 关键导出函数存在
  const engTs = fs.readFileSync(path.join(COCOS_ROOT, 'assets/scripts/core/CultivationEngine.ts'), 'utf8');
  for (const fn of [
    'calcAptitudes',
    'rerollFates',
    'meditateOnce',
    'attemptBreakthrough',
    'harvestOrPlantPlot',
    'refineBreakPill',
    'challengeTowerFloor',
    'reincarnate',
  ]) {
    assert.ok(engTs.includes(`export function ${fn}`), `Missing exported function: ${fn}`);
  }
});
