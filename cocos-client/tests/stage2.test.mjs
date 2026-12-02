import { ROOT, SCRIPTS_ROOT, fs, path, test, assert, loadTsModule } from './helpers.mjs';

const readScript = rel => fs.readFileSync(path.join(SCRIPTS_ROOT, rel), 'utf8');
const readScene = name => JSON.parse(fs.readFileSync(path.join(ROOT, `assets/scenes/${name}.scene`), 'utf8'));
const nodeName = (scene, id) => {
  const node = scene[id];
  assert.ok(node && (node.__type__ === 'cc.Node' || node._name !== undefined), `引用 ${id} 必须指向节点`);
  return node._name;
};
const componentName = (scene, component) => {
  if (component.__type__ === 'cc.Node') return component._name;
  if (component.node) return nodeName(scene, component.node.__id__);
  const owner = scene.find(item => item && item._components?.some(ref => ref.__id__ === scene.indexOf(component)));
  assert.ok(owner, `组件 ${scene.indexOf(component)} 必须挂载到节点`);
  return owner._name;
};
const findComponent = (scene, key) => {
  const hits = scene.filter(item => item && typeof item === 'object' && Object.prototype.hasOwnProperty.call(item, key));
  assert.equal(hits.length, 1, `${key} 在场景中必须唯一`);
  return hits[0];
};
const resolveNode = (scene, ref) => nodeName(scene, ref.__id__);

test('四维资质：旧字段别名与四大道途偏移映射正确', () => {
  const { calculateAptitudes } = loadTsModule('core/AptitudeSystem.ts');
  const { PATHS } = loadTsModule('data/GameConfigs.ts');
  const expectedOffsets = { sword: 4, body: 6, dan: 2, array: 3 };
  for (const p of PATHS) {
    const apt = calculateAptitudes(p.id, []);
    assert.deepEqual([apt.root, apt.comprehension, apt.fortune], [p.apt[2], p.apt[0], p.apt[1]]);
    assert.equal(apt.mind, Math.round((p.apt[2] + p.apt[0]) / 2) + expectedOffsets[p.id]);
    assert.equal(apt.wuxing, apt.comprehension);
    assert.equal(apt.qiyun, apt.fortune);
    assert.equal(apt.gengu, apt.root);
    assert.ok(apt.mind >= 30 && apt.mind <= 99);
  }
});

test('道心：已有 mind 优先、缺失派生、命格叠加与 30..99 钳制', () => {
  const { resolveMind, calculateAptitudes } = loadTsModule('core/AptitudeSystem.ts');
  const { PATHS, FATE_POOL } = loadTsModule('data/GameConfigs.ts');
  const input = { root: 70, comprehension: 80, path: 'sword', fateMindBonus: 5 };
  assert.equal(resolveMind(input), 84, '派生道心=(70+80)/2+剑修偏移4+命格5');
  assert.equal(resolveMind({ ...input, existingMind: 61 }), 66, '已有 mind 优先再叠加命格修正');
  assert.equal(resolveMind({ ...input, existingMind: Number.NaN }), 84);
  assert.equal(resolveMind({ ...input, existingMind: '75' }), 84);
  assert.equal(resolveMind({ ...input, existingMind: 0 }), 30, '已有值叠加后低于下限也必须钳制');
  assert.equal(resolveMind({ ...input, existingMind: 100 }), 99);
  const fate = { ...FATE_POOL[0], mindBonus: 7 };
  assert.equal(calculateAptitudes('dan', [fate]).mind,
    calculateAptitudes('dan', [{ ...fate, mindBonus: 0 }]).mind + 7);
  assert.equal(PATHS.find(p => p.id === 'sword').mindOffset, 4);
});

test('创角逻辑：切道途与重骰命格实时联动四维，既有 mind 仍优先', () => {
  const { CreationLogic } = loadTsModule('core/CreationLogic.ts');
  const c = new CreationLogic();
  const sword = c.getAptitudes();
  c.setPath('body');
  const body = c.getAptitudes();
  assert.notEqual(body.mind, sword.mind);
  assert.notDeepEqual([body.root, body.comprehension, body.fortune], [sword.root, sword.comprehension, sword.fortune]);
  c.lockedSlots = [true, true, true];
  const before = [...c.fates];
  assert.deepEqual(c.rerollFates(() => 0.2), before);
  c.lockedSlots = [false, false, false];
  const lockedFates = [...c.fates];
  const lockedAptitudes = c.getAptitudes();
  let fatesChanged = false;
  let aptitudesChanged = false;
  for (let i = 0; i < 20; i++) {
    const rng = () => ((i * 37 + 11) % 97) / 97;
    c.rerollFates(rng);
    fatesChanged ||= c.fates.some((fate, index) => fate.id !== lockedFates[index].id);
    aptitudesChanged ||= JSON.stringify(c.getAptitudes()) !== JSON.stringify(lockedAptitudes);
  }
  assert.equal(fatesChanged, true, '重骰应产生新的三槽组合');
  assert.equal(aptitudesChanged, true, '重骰命格后四维资质必须实时重算');
  const rolled = c.getAptitudes();
  assert.ok(rolled.mind >= 30 && rolled.mind <= 99);
  assert.equal(rolled.wuxing, rolled.comprehension);
  c.setExistingMind(73);
  assert.equal(c.getAptitudes().mind, 73, '当前命格没有 mind 修正，既有值保持 73');
  c.setExistingMind(undefined);
  assert.notEqual(c.getAptitudes().mind, 73, '清空既有值后恢复道途与命格派生');
});

test('创角场景：恰有四条资质条，四列布局与面板四维标签绑定完整', () => {
  const scene = readScene('CreateRoleScene');
  const panel = findComponent(scene, 'barMind');
  const barIds = [panel.barWuxing.__id__, panel.barQiyun.__id__, panel.barGengu.__id__, panel.barMind.__id__];
  assert.equal(new Set(barIds).size, 4);
  assert.equal(barIds[3], 650);
  assert.equal(scene[panel.barMind.__id__].__type__, 'cc.ProgressBar');
  assert.equal(panel.aptitudeLabels.length, 4);
  const names = panel.aptitudeLabels.map(ref => componentName(scene, scene[ref.__id__]));
  assert.deepEqual(names, ['AptName0', 'AptName1', 'AptName2', 'AptName3']);
  assert.equal(scene[panel.aptitudeLabels[3].__id__].__type__, 'cc.Label');
  const barNodes = barIds.map(id => scene[id].node.__id__);
  assert.deepEqual(barNodes.map(id => nodeName(scene, id)), ['AptBar0', 'AptBar1', 'AptBar2', 'AptBar3']);
  const positions = barNodes.map(id => {
    const transform = scene[id]._lpos;
    assert.ok(transform && typeof transform.x === 'number');
    return transform.x;
  });
  assert.deepEqual(positions, [-240, -80, 80, 240]);
  const labels = readScript('ui/CreateRolePanel.ts');
  for (const text of ['悟性 ${apt.comprehension}', '气运 ${apt.fortune}', '根骨 ${apt.root}', '道心 ${apt.mind}']) {
    assert.ok(labels.includes(text), `面板必须显示 ${text}`);
  }
  assert.match(labels, /barMind\.progress = apt\.mind \/ 100/);
  assert.match(labels, /this\.logic\.fates\.forEach/);
});

test('创角布局：12%/36%/52% 三段互不重叠，人物舞台与交互面板分区', () => {
  const scene = readScene('CreateRoleScene');
  const layer = scene.find(item => item?._name === 'CreateRoleLayer');
  assert.ok(layer);
  assert.deepEqual(layer._children.map(ref => nodeName(scene, ref.__id__)), ['BG', 'CharacterStage', 'HeaderRoot', 'InteractionPanel']);
  const expectedSizes = [[750, 160], [750, 480], [750, 694]];
  for (const [index, name] of ['HeaderRoot', 'CharacterStage', 'InteractionPanel'].entries()) {
    const node = scene.find(item => item?._name === name);
    assert.ok(node, `${name} 必须存在`);
    const transform = node._components.map(component => scene[component.__id__]).find(component => component?.__type__ === 'cc.UITransform');
    assert.deepEqual([transform._contentSize.width, transform._contentSize.height], expectedSizes[index]);
  }
  const stage = scene.find(item => item?._name === 'CharacterStage');
  assert.deepEqual(stage._children.map(ref => nodeName(scene, ref.__id__)), ['FootMask', 'HeroPortrait', 'Taixu', 'MottoSeal', 'MottoLabel', 'PathBriefLabel']);
  assert.equal(scene.find(item => item?._name === 'Taixu')._active, false, '错位小立绘必须默认隐藏');
  const seal = scene.find(item => item?._name === 'MottoSeal');
  const sealSprite = seal._components.map(component => scene[component.__id__]).find(component => component?.__type__ === 'cc.Sprite');
  assert.equal(sealSprite._spriteFrame, null, '印章底图必须运行时挂载，避免预览预加载裸 SpriteFrame');
  const panel = scene.find(item => item?._name === 'InteractionPanel');
  assert.ok(panel._children.some(ref => nodeName(scene, ref.__id__) === 'PaperPanel'));
  assert.ok(panel._children.some(ref => nodeName(scene, ref.__id__) === 'NameBox'));
  assert.ok(panel._children.some(ref => nodeName(scene, ref.__id__) === 'BtnEnterCave'));
  assert.equal(scene.some(item => /Profiler|FPS/i.test(item?._name ?? '')), false, '创角场景不得残留调试统计节点');
});

test('创角交互：自动随机道号、九宫格 inset、选中态与主次按钮配色完整', () => {
  const scene = readScene('CreateRoleScene');
  const panel = findComponent(scene, 'sexButtons');
  assert.deepEqual(panel.sexButtons.map(ref => componentName(scene, scene[ref.__id__])), ['BtnMale', 'BtnFemale']);
  assert.deepEqual(panel.pathButtons.map(ref => componentName(scene, scene[ref.__id__])), ['BtnPath_sword', 'BtnPath_body', 'BtnPath_dan', 'BtnPath_array']);
  assert.equal(panel.fateLockButtons.length, 3);
  assert.equal(componentName(scene, scene[panel.rerollButton.__id__]), 'BtnRerollFates');
  assert.equal(componentName(scene, scene[panel.enterButton.__id__]), 'BtnEnterCave');
  for (const ref of [...panel.sexButtons, ...panel.pathButtons, ...panel.fateLockButtons, panel.rerollButton, panel.enterButton]) {
    const component = scene[ref.__id__];
    const node = scene[component.node.__id__];
    const sprite = node._components.map(entry => scene[entry.__id__]).find(entry => entry?.__type__ === 'cc.Sprite');
    assert.equal(sprite._sizeMode, 0, `${node._name} 必须保留自定义尺寸`);
    assert.ok(sprite._insetLeft > 0 && sprite._insetRight > 0 && sprite._insetTop > 0 && sprite._insetBottom > 0);
  }
  const nameSprite = scene.find(item => item?._name === 'NameBox')._components
    .map(component => scene[component.__id__]).find(component => component?.__type__ === 'cc.Sprite');
  assert.equal(nameSprite._sizeMode, 0);
  assert.ok(nameSprite._insetLeft > 0 && nameSprite._insetRight > 0);
  const source = readScript('ui/CreateRolePanel.ts');
  assert.match(source, /this\.logic\.rollRandomName\(\)/);
  assert.match(source, /this\.nameInput\.textLabel\.string = name/);
  assert.match(source, /this\.nameInput\.textLabel\.node\.setPosition\(0, 0, 0\)/);
  assert.match(source, /this\.nameInput\.placeholderLabel\.node\.active = !name/);
  assert.match(source, /Array\.from\(p\.motto\)\.join\('\\n'\)/);
  assert.match(source, /jade: '#2F6F62'/);
  assert.match(source, /setButtonVisual\(button, this\.logic\.sex/);
  assert.match(source, /setButtonVisual\(this\.enterButton, true, CREATE_COLORS\.cinnabar\)/);
});

test('预览修复：原始 SpriteFrame 占位对象绕过 setter 清理，避免中断 GameApp.onLoad', () => {
  const source = readScript('ui/GameApp.ts');
  assert.match(source, /__preload\(\): void \{\s*this\.repairSceneBindings\(\)/);
  assert.match(source, /\(item as unknown as \{ _spriteFrame: SpriteFrame \| null \}\)\._spriteFrame = null/);
  assert.match(source, /assetManager\.loadAny/);
  assert.match(source, /sprite\.spriteFrame = asset/);
  assert.match(source, /sizeMode: number \}\)\.sizeMode = 0/);
  assert.match(source, /profiler\._showFPS = false/);
  assert.match(source, /_rootNode\?: Node/);
  const artLoader = readScript('ui/CocosArtLoader.ts');
  assert.match(artLoader, /transform\.setContentSize\(width, height\)/);
});

test('创角美术：测灵台与透明男女立绘按新舞台路径实时切换', () => {
  const loader = readScript('ui/ArtLoaderController.ts');
  const panel = readScript('ui/CreateRolePanel.ts');
  assert.match(loader, /\['CreateRoleLayer\/BG', ART_132\.scenes\.celingtai\]/);
  assert.match(loader, /\['CreateRoleLayer\/CharacterStage\/HeroPortrait', ART_132\.portraits\.male\]/);
  assert.match(loader, /\['CreateRoleLayer\/CharacterStage\/Taixu', ART_132\.portraits\.taixu\]/);
  assert.match(loader, /\['CreateRoleLayer\/CharacterStage\/MottoSeal', ART_132\.ui\.btnCinnabar\]/);
  assert.match(panel, /this\.logic\.sex === 'f' \? sf\(ART_132\.portraits\.female\) : sf\(ART_132\.portraits\.male\)/);
  assert.match(panel, /applySprite\(this\.heroSprite, artKey\)/);
  assert.match(panel, /if \(this\.portraitSex === artKey\) return/);
});

test('引导场景：两个场景均有墨色遮罩、太虚立绘与真实状态绑定', () => {
  for (const name of ['CreateRoleScene', 'MainGameScene']) {
    const scene = readScene(name);
    const guide = findComponent(scene, 'shadeBackdrop');
    assert.equal(guide.shadeBackdrop.__id__, name === 'CreateRoleScene' ? 651 : 641);
    assert.equal(nodeName(scene, guide.shadeBackdrop.__id__), 'SpotlightShade');
    assert.equal(scene[guide.shadeBackdrop.__id__]._active, false, '遮罩默认隐藏，不能挡住创角操作');
    assert.equal(componentName(scene, scene[guide.taixuPortrait.__id__]), 'TaixuPortrait');
    assert.equal(componentName(scene, scene[guide.barRoot.__id__]), 'GuideBarRoot');
    assert.equal(nodeName(scene, guide.sceneRoot.__id__), 'Canvas');
    const layerIndex = scene.findIndex(item => item && item._name === 'GuideOverlayLayer');
    assert.ok(layerIndex >= 0);
    assert.ok(scene[layerIndex]._children.some(ref => ref.__id__ === guide.shadeBackdrop.__id__));
  }
  const guide = readScript('ui/GuideOverlay.ts');
  assert.match(guide, /GuideSystem\.getViewState\(engine\.state\)/);
  assert.match(guide, /shadeBackdrop\.active = visible/);
  assert.match(guide, /pillLabel\.string = view\.pillText/);
  assert.match(guide, /barRoot\.active = visible/);
  assert.match(guide, /const visible = view\.visible && mainActive/);
  assert.match(guide, /director\.getScene\(\)\?\.name === 'MainGameScene'/);
  assert.match(guide, /ART_132\.portraits\.taixu/);
  assert.match(guide, /engine\.clickGuideBar\(\)/);
});

test('引导 UI 不写死进度，步骤文案与高亮均来自 GuideSystem', () => {
  const source = readScript('ui/GuideOverlay.ts');
  assert.doesNotMatch(source, /引路\s*\d\s*\/\s*8|step\s*[:=]\s*[2-8]/);
  assert.match(source, /whoLabel\.string = view\.step\.who/);
  assert.match(source, /textLabel\.string = view\.afterText \?\? view\.step\.text/);
  assert.match(source, /ctaLabel\.string = view\.afterText \?/);
  assert.match(source, /resolveHighlight\(view\.highlightNode\)/);
  const { GuideSystem } = loadTsModule('core/GuideSystem.ts');
  const { createInitialState } = loadTsModule('core/GameState.ts');
  const initial = GuideSystem.getViewState(createInitialState());
  assert.equal(initial.pillText, '引路 2/8');
  assert.equal(initial.step.stepNo, '2/8');
  const done = createInitialState();
  done.guide.done = true;
  done.guide.step = 8;
  assert.equal(GuideSystem.getViewState(done).visible, false);
});

test('阶段二不改变旧存档结构，也不给既有命格擅自追加数值', () => {
  const stateSource = readScript('core/GameState.ts');
  const stateType = stateSource.match(/export interface GameStateData[\s\S]*?\n}/)?.[0] ?? '';
  assert.doesNotMatch(stateType, /\bmind\??\s*:/);
  const { FATE_POOL } = loadTsModule('data/GameConfigs.ts');
  for (const fate of FATE_POOL) assert.equal(fate.mindBonus, undefined);
});
