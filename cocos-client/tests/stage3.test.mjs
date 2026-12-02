import { ROOT, SCRIPTS_ROOT, fs, path, test, assert, loadTsModule } from './helpers.mjs';
import vm from 'node:vm';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const ts = require('typescript');

const readScript = rel => fs.readFileSync(path.join(SCRIPTS_ROOT, rel), 'utf8');
const readScene = name => JSON.parse(fs.readFileSync(path.join(ROOT, `assets/scenes/${name}.scene`), 'utf8'));
const BASE64_KEYS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';
const compressUuid = uuid => {
  const hex = uuid.replaceAll('-', '');
  let out = hex.slice(0, 5);
  for (let i = 5; i < 32; i += 3) {
    const value = parseInt(hex.slice(i, i + 3), 16);
    out += BASE64_KEYS[(value >> 6) & 63] + BASE64_KEYS[value & 63];
  }
  return out;
};
const findComponent = (scene, key) => {
  const hits = scene.filter(item => item && typeof item === 'object' && Object.prototype.hasOwnProperty.call(item, key));
  assert.equal(hits.length, 1, `${key} 在场景中必须唯一`);
  return hits[0];
};
const makeEngine = (fateIds = ['f9', 'f9', 'f9'], random = () => 0.99) => {
  const { GameEngine } = loadTsModule('core/GameEngine.ts');
  const { createInitialState, recomputeDerived } = loadTsModule('core/GameState.ts');
  const state = createInitialState({ fateIds });
  state.guide.done = true;
  state.guide.skipped = false;
  recomputeDerived(state);
  return new GameEngine(state, { random, now: () => Date.UTC(2026, 10, 29, 12) });
};

class MockNode {
  constructor(name = '') {
    this._name = name;
    this.children = [];
    this.components = new Map();
    this.listeners = new Map();
    this.active = true;
  }
  addComponent(type) {
    const component = new type();
    component.node = this;
    this.components.set(type, component);
    return component;
  }
  getComponent(type) { return this.components.get(type) ?? null; }
  addChild(node) { this.children.push(node); }
  getChildByName(name) { return this.children.find(node => node._name === name) ?? null; }
  getChildByPath(name) { return name.split('/').reduce((node, part) => node?.getChildByName(part) ?? null, this); }
  setPosition(x, y, z) { this.position = { x, y, z }; }
  on(event, callback) {
    const callbacks = this.listeners.get(event) ?? [];
    callbacks.push(callback);
    this.listeners.set(event, callbacks);
  }
  click() { (this.listeners.get('click') ?? []).forEach(callback => callback()); }
}

function makeConfirmationHarness() {
  class Component {}
  class Button { constructor() { this.interactable = true; } }
  class Label {}
  class Sprite {}
  class UITransform { setContentSize() { return this; } }
  class Color {
    constructor(...values) { this.values = values; }
    fromHEX(hex) { return { hex }; }
  }
  const cc = {
    _decorator: { ccclass: () => target => target, property: () => () => {} },
    Component, Node: MockNode, Button, Label, Sprite, UITransform, Color,
  };
  const calls = { cleared: 0, scene: null, saveCleared: false };
  const modules = new Map();
  class GameApp {
    static instance = null;
    returnToCreation() { calls.cleared++; calls.scene = 'CreateRoleScene'; calls.saveCleared = true; }
  }
  GameApp.instance = new GameApp();
  const loadUi = rel => {
    if (modules.has(rel)) return modules.get(rel).exports;
    const full = path.join(SCRIPTS_ROOT, rel);
    const compiled = ts.transpileModule(fs.readFileSync(full, 'utf8'), {
      compilerOptions: { target: ts.ScriptTarget.ES2020, module: ts.ModuleKind.CommonJS, experimentalDecorators: true },
      fileName: full,
    }).outputText;
    const module = { exports: {} };
    modules.set(rel, module);
    const req = spec => {
      if (spec === 'cc') return cc;
      if (spec === './GameApp') return { GameApp };
      if (spec === './PaperModalLayer') return loadUi('ui/PaperModalLayer.ts');
      if (spec === './StoryView') return { StoryView: class {} };
      if (spec === './CocosArtLoader') return { CocosArtLoader: { shared: { apply: async () => false } } };
      if (spec === '../data/AssetPaths') return { ART_PATHS: { UI_PAPER_BUTTON: 'ui/paper_button' } };
      if (spec === '../data/ItemData') return loadTsModule('data/ItemData.ts');
      if (spec === '../data/ThemeTokens') return loadTsModule('data/ThemeTokens.ts');
      throw new Error(`未模拟的 UI 依赖：${spec}`);
    };
    vm.runInThisContext(`(function(exports,require,module){${compiled}\n})`, { filename: rel })(module.exports, req, module);
    return module.exports;
  };
  const { PaperModalLayer } = loadUi('ui/PaperModalLayer.ts');
  const { DaoPathPanel } = loadUi('ui/DaoPathPanel.ts');
  const root = new MockNode('ModalRoot');
  const panel = new MockNode('PaperPanel');
  root.addChild(panel);
  const closeNode = new MockNode('BtnClose');
  panel.addChild(closeNode);
  const modal = new PaperModalLayer();
  modal.modalRoot = root;
  modal.closeButton = closeNode.addComponent(Button);
  modal.onLoad();
  return { modal, panel, DaoPathPanel, Label, calls };
}

test('五页签：洞府/城镇/历练/仙途/人物映射完整，点击统一交给 TabBarController', () => {
  const source = readScript('ui/TabBarController.ts');
  for (const id of ['cave', 'town', 'explore', 'story', 'role']) assert.ok(source.includes(`id: '${id}'`));
  assert.match(source, /panel\.active = item\.id === current/);
  assert.match(source, /applySprite\(background, item\.art/);
  const scene = readScene('MainGameScene');
  const controller = findComponent(scene, 'tabButtons');
  const tabMeta = JSON.parse(fs.readFileSync(path.join(SCRIPTS_ROOT, 'ui/TabBarController.ts.meta'), 'utf8'));
  assert.equal(controller.__type__, compressUuid(tabMeta.uuid));
  assert.deepEqual(controller.tabPanels.map(ref => scene[ref.__id__]._name), ['CavePane', 'TownPane', 'ExplorePane', 'StoryPane', 'RolePane']);
  assert.deepEqual(controller.tabBackgrounds.map(ref => scene[ref.__id__].node.__id__), [197, 271, 327, 367, 410]);
  const tabNode = scene.find(item => item?._name === 'BottomTabBar');
  controller.tabButtons.forEach((button, index) => {
    const event = scene[button.__id__]._clickEvents[0];
    assert.equal(event.target.__id__, scene.indexOf(tabNode));
    assert.equal(event.handler, 'onSwitchTab');
    assert.equal(event.customEventData, ['cave', 'town', 'explore', 'story', 'role'][index]);
  });
  const engine = makeEngine();
  engine.switchTab('town');
  assert.equal(engine.state.curTab, 'town');
});

test('洞府：破境成功率可见，失败垫刀生效，同地块灵田与服丹闭环', () => {
  const { needOf, WISDOM } = loadTsModule('data/ProgressionData.ts');
  const engine = makeEngine(['f9', 'f9', 'f9'], () => 0.999999);
  engine.state.exp = needOf(engine.state.rank);
  assert.ok(engine.getBreakthroughChance() > 0 && engine.getBreakthroughChance() < 1);
  const result = engine.breakthrough();
  assert.equal(result.ok, true);
  assert.equal(engine.state.failBonus, WISDOM.failStep);
  assert.match(result.message, /失败祝福/);
  engine.interactPlot(2);
  assert.equal(engine.state.plots[2], 1);
  engine.interactPlot(2);
  assert.equal(engine.state.plots[2], 0);
  assert.equal(engine.state.herb, 2);
  engine.state.bag.push({ t: 'dan1', n: '下品破境丹', q: 1 });
  assert.equal(engine.eatBreakPill().ok, true);
  assert.equal(engine.state.bag.some(item => item.t === 'dan1'), false);
  assert.ok(engine.state.pillBonus > 0);
  const cave = readScript('ui/CavePanel.ts');
  assert.match(cave, /getBreakthroughChance\(\)/);
  assert.match(cave, /破境成功率/);
});

test('城镇：镇妖塔首通结算入袋，坊市按固定价格买卖丹药与草种', () => {
  const { recomputeDerived } = loadTsModule('core/GameState.ts');
  const engine = makeEngine();
  engine.state.rank = 1;
  recomputeDerived(engine.state);
  engine.state.stone = 1000;
  const beforeTower = engine.state.stone;
  const tower = engine.attackTowerFoe(true);
  assert.equal(tower.ok, true);
  assert.equal(engine.state.towerMax, 1);
  assert.ok(engine.state.stone > beforeTower);
  assert.ok(engine.state.bag.some(item => item.t === 'mat_bone'));
  const marketBefore = engine.getMarketView();
  const herb = marketBefore.find(row => row.id === 'herb');
  const stoneBeforeBuy = engine.state.stone;
  assert.equal(engine.buyFromMarket('herb').ok, true);
  assert.equal(engine.state.herb, 20);
  assert.equal(engine.state.stone, stoneBeforeBuy - herb.buyPrice);
  assert.equal(engine.sellToMarket('herb').ok, true);
  assert.equal(engine.state.herb, 0);
  assert.equal(engine.buyFromMarket('dan1').ok, true);
  assert.ok(engine.state.bag.some(item => item.t === 'dan1'));
  assert.equal(engine.sellToMarket('dan1').ok, true);
  assert.equal(engine.state.bag.some(item => item.t === 'dan1'), false);
  assert.equal(engine.buyFromMarket('dan3').ok, false, '低境界不能购买高阶货品');
  assert.match(readScript('ui/PaperModalLayer.ts'), /buyFromMarket|sellToMarket/);
});

test('历练：猎妖掉落写入会话日志，日志最多 30 条，福缘倍率联动', () => {
  const { AdventureSystem, fortuneMultiplier, ADVENTURE_LOG_LIMIT } = loadTsModule('core/AdventureSystem.ts');
  const { createInitialState, recomputeDerived } = loadTsModule('core/GameState.ts');
  const plain = createInitialState({ fateIds: ['f9', 'f9', 'f9'] });
  const lucky = createInitialState({ fateIds: ['f4', 'f9', 'f9'] });
  assert.equal(fortuneMultiplier(plain), 1);
  assert.equal(fortuneMultiplier(lucky), 1.12);
  for (let i = 1; i <= 35; i++) AdventureSystem.append(plain, `奇遇${i}`);
  const logs = AdventureSystem.getLogs(plain);
  assert.equal(logs.length, ADVENTURE_LOG_LIMIT);
  assert.equal(logs[0], '奇遇6');
  assert.equal(logs.at(-1), '奇遇35');
  const engine = makeEngine();
  engine.state.rank = 1;
  recomputeDerived(engine.state);
  engine.state.huntBeast = 'rat';
  engine.state.huntProg = 0;
  engine.tickIdle(20);
  assert.ok(engine.state.bag.some(item => item.t === 'mat_core'));
  assert.ok(engine.getExploreView().logs.some(line => line.includes('猎杀')));
  assert.equal(engine.getExploreView().fortuneMult, 1);
});

test('仙途：飞升转世结算道韵、历史、遗物与前世残影，并清空当世背包', () => {
  const { TOP_RANK } = loadTsModule('data/GameConfigs.ts');
  const engine = makeEngine(['f2', 'f9', 'f9']);
  engine.state.rank = TOP_RANK;
  engine.state.equipment.weapon = 'eq_qingfeng';
  engine.state.bag.push({ t: 'eq_chixiao', n: '赤霄剑', q: 1 });
  engine.state.bag.push({ t: 'dan1', n: '下品破境丹', q: 1 });
  const result = engine.reincarnate();
  assert.equal(result.ok, true);
  assert.equal(engine.state.rank, 0);
  assert.equal(engine.state.dao, 1);
  assert.equal(engine.state.legacy.gens, 1);
  assert.equal(engine.state.legacy.hist.length, 1);
  assert.equal(engine.state.legacy.relic, 'eq_chixiao');
  assert.ok(engine.state.bag.some(item => item.t === 'eq_chixiao'));
  assert.equal(engine.state.bag.some(item => item.t === 'dan1'), false);
  assert.match(engine.state.worldFoot, /前世残影·第1世/);
  assert.deepEqual(engine.getExploreView().logs, ['前世入册，开启第 1 世修行。']);
  assert.match(engine.getStoryView().historyText, /第1世/);
  assert.match(engine.getStoryView().relicText, /赤霄剑/);
});

test('回创角：先弹宣纸风二次确认，取消不删档，确认才清档回创角', () => {
  const { modal, panel, DaoPathPanel, Label, calls } = makeConfirmationHarness();
  modal.titleLabel = new Label();
  modal.bodyLabel = new Label();
  const view = new DaoPathPanel();
  view.onClickBackToCreation();
  assert.equal(modal.modalRoot.active, true);
  assert.equal(modal.titleLabel.string, '重开仙途');
  assert.equal(modal.bodyLabel.string, '重开仙途将清空当前存档，是否确认？');
  assert.equal(calls.saveCleared, false);
  assert.equal(calls.cleared, 0);
  const cancel = panel.getChildByName('BtnConfirmcancel');
  const confirm = panel.getChildByName('BtnConfirmconfirm');
  assert.ok(cancel && confirm, '确认弹窗必须提供取消与确认两个按钮');
  const buttonText = node => node.getChildByName(`${node._name}Text`)?.getComponent(Label)?.string;
  assert.equal(buttonText(cancel), '取消');
  assert.equal(buttonText(confirm), '确认重开');
  assert.match(readScript('ui/PaperModalLayer.ts'), /addChild\(labelNode\)/);
  assert.match(readScript('ui/PaperModalLayer.ts'), /applyPackSprite\(sprite, texPath, true\)/);
  assert.equal(modal.closeButton.node.active, false, '确认模式只保留两个选择按钮');
  cancel.click();
  assert.equal(modal.modalRoot.active, false);
  assert.equal(calls.saveCleared, false);
  assert.equal(calls.cleared, 0);
  assert.equal(calls.scene, null);
  view.onClickBackToCreation();
  confirm.click();
  assert.equal(modal.modalRoot.active, false);
  assert.equal(calls.saveCleared, true);
  assert.equal(calls.cleared, 1);
  assert.equal(calls.scene, 'CreateRoleScene');
  confirm.click();
  assert.equal(calls.cleared, 1, '关闭后的确认按钮不得重复触发');
  modal.onDestroy();
});

test('人物：四维资质复用 AptitudeSystem，命格与三位识人录状态完整绑定', () => {
  const { calculateAptitudes } = loadTsModule('core/AptitudeSystem.ts');
  const { FATE_POOL } = loadTsModule('data/GameConfigs.ts');
  const engine = makeEngine(['f4', 'f5', 'f9']);
  engine.state.path = 'body';
  const fates = engine.state.fateIds.map(id => FATE_POOL.find(fate => fate.id === id));
  const apt = calculateAptitudes('body', fates);
  const view = engine.getRoleView();
  assert.equal(view.aptitudeText, `根骨 ${apt.root} · 悟性 ${apt.comprehension}\n气运 ${apt.fortune} · 道心 ${apt.mind}`);
  assert.match(view.fateText, /福缘深厚/);
  assert.match(view.fateText, /道心通明/);
  assert.match(view.npcText, /太虚/);
  assert.match(view.npcText, /沈碑/);
  assert.match(view.npcText, /崔九/);
  const panel = readScript('ui/CharacterPanel.ts');
  assert.match(panel, /sf\(ART_132\.portraits\.female\) : sf\(ART_132\.portraits\.male\)/);
  assert.match(panel, /view\.aptitudeText/);
  assert.match(panel, /view\.fateText/);
});

test('场景与美术：五个阶段三面板、新增节点、资源路径与 meta 全部落位', () => {
  const scene = readScene('MainGameScene');
  const expected = [
    ['e04c7f593a624b819d137c6e5a8f20b7', 'CavePanel'],
    ['f15d8a604b734c92a1e48d7f6b3c95e2', 'TownPanel'],
    ['a26e9b715c844d06b7f31e9a6d8c4f25', 'AdventurePanel'],
    ['b37fa0826d954e18a3c62f7d9b5e80c4', 'DaoPathPanel'],
    ['c48db1937ea64f298b509d2c7a6e15f3', 'CharacterPanel'],
  ];
  for (const [uuid, name] of expected) {
    const meta = JSON.parse(fs.readFileSync(path.join(SCRIPTS_ROOT, `ui/${name}.ts.meta`), 'utf8'));
    assert.equal(meta.uuid.replaceAll('-', ''), uuid);
    assert.ok(scene.some(item => item?.__type__ === compressUuid(meta.uuid)), `${name} 必须挂入主场景`);
  }
  const requiredNodes = ['BreakChanceLabel', 'CuiJiuPortrait', 'FortuneLabel', 'AdventureLogLabel', 'RankProgress', 'HistoryLabel', 'BtnBackToCreation', 'AptitudeLabel', 'FateLabel'];
  for (const name of requiredNodes) assert.ok(scene.some(item => item?._name === name), `${name} 必须存在`);
  const loader = readScript('ui/ArtLoaderController.ts');
  assert.match(loader, /TownPane\/CuiJiuPortrait', ART_132\.portraits\.cuijiu/);
  assert.match(loader, /RolePane\/HeroPortrait', ART_132\.portraits\.male/);
  assert.match(readScript('ui/TabBarController.ts'), /ART_132\.scenes\.qingxuzhen/);
  assert.match(readScript('ui/DaoPathPanel.ts'), /returnToCreation\(\)/);
});

test('存档结构：阶段三不新增 market、历练日志或 mind 字段', () => {
  const stateSource = readScript('core/GameState.ts');
  const stateType = stateSource.match(/export interface GameStateData[\s\S]*?\n}/)?.[0] ?? '';
  assert.doesNotMatch(stateType, /\b(market|adventureLogs|mind)\??\s*:/);
  assert.match(readScript('core/AdventureSystem.ts'), /new WeakMap<GameStateData, string\[\]>/);
  assert.match(readScript('core/MarketSystem.ts'), /固定 1\.0 行情/);
});
