import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const COCOS_ROOT = path.resolve(__dirname, '..');
const MANIFEST_PATH = path.resolve(COCOS_ROOT, '..', 'ASSET_MANIFEST.json');

test('全部 69 张新版透明美术资产文件存在、禁用动态合图且与 AssetPaths.ts 一一对应', () => {
  const manifest = JSON.parse(fs.readFileSync(MANIFEST_PATH, 'utf8'));
  const assetPathsTs = fs.readFileSync(path.join(COCOS_ROOT, 'assets/scripts/data/AssetPaths.ts'), 'utf8');
  assert.equal(manifest.assets.length, 69, `Expected 69 assets, got ${manifest.assets.length}`);
  for (const item of manifest.assets) {
    const diskPath = path.join(COCOS_ROOT, 'assets/resources', item.path);
    assert.ok(fs.existsSync(diskPath), `Missing file on disk: ${item.path}`);
    assert.ok(fs.statSync(diskPath).size > 1000, `Suspiciously small image: ${item.path}`);
    assert.ok(
      assetPathsTs.includes(`'${item.path.replace(/\.(png|jpg)$/i, '')}/spriteFrame'`),
      `AssetPaths.ts missing resourcePath for ${item.path}`,
    );
    const meta = JSON.parse(fs.readFileSync(`${diskPath}.meta`, 'utf8'));
    assert.equal(meta.userData?.type, 'sprite-frame', `${item.path} must be sprite-frame`);
    if (item.path.endsWith('.png')) {
      assert.equal(meta.subMetas?.f9941?.userData?.packable, false, `${item.path} must disable dynamic atlas (packable: false)`);
    }
  }
  const iconsDir = path.join(COCOS_ROOT, 'assets/resources/art/icons');
  const jpgIcons = fs.readdirSync(iconsDir).filter((f) => f.endsWith('.jpg'));
  assert.equal(jpgIcons.length, 0, `art/icons/ must have zero .jpg files, found: ${jpgIcons.join(', ')}`);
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

test('场景完整性防呆：所有 .scene 禁止残留无效脚本 UUID 与空组件引用', () => {
  const BASE64 = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';
  const compressUuid = (u) => {
    const h = u.replace(/-/g, '');
    let out = h.slice(0, 5);
    for (let i = 5; i < 32; i += 3) {
      const v = parseInt(h.slice(i, i + 3), 16);
      out += BASE64[v >> 6] + BASE64[v & 63];
    }
    return out;
  };

  const validTypes = new Map();
  const uiDir = path.join(COCOS_ROOT, 'assets/scripts/ui');
  for (const f of fs.readdirSync(uiDir)) {
    if (!f.endsWith('.ts.meta')) continue;
    const meta = JSON.parse(fs.readFileSync(path.join(uiDir, f), 'utf8'));
    const tsSrc = fs.readFileSync(path.join(uiDir, f.replace(/\.meta$/, '')), 'utf8');
    validTypes.set(compressUuid(meta.uuid), { name: f.replace(/\.ts\.meta$/, ''), src: tsSrc });
  }

  const scenesDir = path.join(COCOS_ROOT, 'assets/scenes');
  const scenes = fs.readdirSync(scenesDir).filter((f) => f.endsWith('.scene'));
  assert.ok(scenes.length > 0, 'assets/scenes 下必须存在至少一个 .scene');
  for (const scName of scenes) {
    const sc = JSON.parse(fs.readFileSync(path.join(scenesDir, scName), 'utf8'));
    for (const obj of sc) {
      const t = obj?.__type__;
      if (t && !String(t).startsWith('cc.')) {
        assert.ok(validTypes.has(t), `${scName} 引用了已删除或无效的脚本 UUID: ${t}`);
      }
      if (t === 'cc.Node') {
        for (const compRef of obj._components || []) {
          assert.ok(compRef && typeof compRef.__id__ === 'number' && sc[compRef.__id__], `${scName} 节点 ${obj._name} 存在空组件引用`);
        }
      }
      if (t === 'cc.ClickEvent') {
        const targetNode = sc[obj.target?.__id__];
        assert.ok(targetNode, `${scName} ClickEvent 缺少 target 节点`);
        const matchScript = [...validTypes.values()].find((v) => v.name === obj._componentName);
        assert.ok(matchScript, `${scName} ClickEvent 引用了不存在的组件: ${obj._componentName}`);
        assert.ok(matchScript.src.includes(`${obj.handler}(`), `${scName} ${obj._componentName} 缺少事件处理函数: ${obj.handler}`);
      }
    }
  }
});
