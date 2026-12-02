import { ROOT, SCRIPTS_ROOT, fs, path, test, assert, loadTsModule } from './helpers.mjs';

const makeEngine = (fateIds = ['f9', 'f9', 'f9']) => {
  const { GameEngine } = loadTsModule('core/GameEngine.ts');
  const { createInitialState } = loadTsModule('core/GameState.ts');
  return new GameEngine(createInitialState({ fateIds }), { random: () => 0, now: () => Date.UTC(2026, 10, 29, 12) });
};

test('创角：四大道途数值、三槽独立锁与重骰去重', () => {
  const { CreationLogic } = loadTsModule('core/CreationLogic.ts');
  const { PATHS } = loadTsModule('data/GameConfigs.ts');
  assert.deepEqual(PATHS.map(p => p.apt), [[84,74,78],[66,76,94],[90,82,64],[92,80,68]]);
  const c = new CreationLogic();
  for (let i = 0; i < 3; i++) assert.equal(c.toggleLock(i), true);
  const before = [...c.fates];
  c.rerollFates(() => 0.5);
  assert.deepEqual(c.fates, before, '全部锁定时重骰必须原样保留');
  assert.equal(c.toggleLock(-1), false);
  assert.equal(c.toggleLock(3), false);
  c.toggleLock(0); c.toggleLock(1); c.toggleLock(2);
  for (let i = 0; i < 20; i++) {
    c.rerollFates(() => ((i * 37) % 97) / 97);
    assert.equal(new Set(c.fates.map(f => f.id)).size, 3);
  }
});

test('引导：新档为 2/8，八步真实操作贯通并持久化完成状态', () => {
  const { GuideSystem } = loadTsModule('core/GuideSystem.ts');
  const { SaveManager, MemoryStorage } = loadTsModule('core/SaveManager.ts');
  const { GUIDE_STEPS } = loadTsModule('data/GameConfigs.ts');
  const e = makeEngine();
  assert.equal(GUIDE_STEPS.length, 8);
  assert.equal(e.state.guideStep, 2);
  assert.equal(e.state.guideCompleted, false);
  assert.equal(e.state.guide.completed, undefined);
  assert.equal(e.clickGuideBar(), true);
  assert.equal(e.state.guideStep, 3);
  assert.equal(e.clickGuideBar(), false, '动作拍不能点引导条跳过');
  e.sitAndMeditate();
  assert.equal(e.state.guideStep, 3);
  e.sitAndMeditate();
  assert.equal(e.state.rank, 0);
  assert.equal(e.state.guideStep, 4);
  e.breakthrough();
  assert.equal(e.state.rank, 1);
  assert.equal(e.state.guideStep, 5);
  e.interactPlot(0);
  assert.equal(e.state.guideStep, 5, '播种后仍需收获');
  e.interactPlot(0);
  assert.equal(e.state.herb, 2);
  assert.equal(e.state.guideStep, 6);
  assert.equal(e.state.bag.filter(x => x.t === 'dan1').reduce((n,x) => n + x.q, 0), 1);
  e.eatBreakPill();
  assert.equal(e.state.guideStep, 7);
  assert.equal(e.state.curTab, 'town');
  e.attackTowerFoe(true);
  assert.equal(e.state.towerMax, 1);
  assert.ok(e.state.stone > 120);
  assert.equal(e.state.guideStep, 8);
  assert.equal(e.state.guideCompleted, false, '第 8 步仍须展示交棒沈碑');
  assert.equal(e.state.curTab, 'role');
  assert.equal(GuideSystem.getViewState(e.state).visible, true);
  e.talkToNpc('stele');
  e.chooseNpcOption('stele', 'first:ask_who');
  assert.equal(e.state.guideCompleted, true);
  assert.equal(GuideSystem.getViewState(e.state).visible, false);
  const storage = new MemoryStorage();
  const save = new SaveManager(storage);
  save.save(e.state);
  const loaded = save.load();
  assert.equal(loaded.guideStep, 8);
  assert.equal(loaded.guideCompleted, true);
  assert.equal(save.storageKey, undefined);
  assert.equal(SaveManager.STORAGE_KEY, 'jiuxiao_wendao_cocos_client_v1');
});

test('吐纳与破境：失败积累垫刀，成功清空祝福', () => {
  const { needOf, WISDOM } = loadTsModule('data/ProgressionData.ts');
  const { breakthrough } = loadTsModule('core/TribulationSystem.ts');
  const { createInitialState } = loadTsModule('core/GameState.ts');
  const s = createInitialState({ fateIds: ['f9','f9','f9'] });
  s.guide.done = true;
  s.exp = needOf(s.rank);
  const fail = breakthrough(s, { rng: () => 0.999999, now: 0 });
  assert.equal(fail.success, false);
  assert.equal(s.failBonus, WISDOM.failStep);
  assert.ok(s.exp < s.need);
  s.exp = needOf(s.rank);
  const win = breakthrough(s, { rng: () => 0, now: 0 });
  assert.equal(win.success, true);
  assert.equal(s.rank, 1);
  assert.equal(s.failBonus, 0);
});

test('灵田与丹药：同一块田播种收获，丹药入袋可服食', () => {
  const e = makeEngine();
  e.interactPlot(1);
  assert.equal(e.state.plots[1], 1);
  e.interactPlot(1);
  assert.equal(e.state.plots[1], 0);
  assert.equal(e.state.stats.farmN, 1);
  e.state.bag.push({ t: 'dan1', n: '下品破境丹', q: 1 });
  const result = e.eatDan('dan1');
  assert.equal(result.ok, true);
  assert.equal(e.state.bag.some(x => x.t === 'dan1'), false);
  assert.ok(e.state.pillBonus > 0);
});

test('轮回转世：飞升主动转世、道韵、历史、遗物与前世残影留痕', () => {
  const { LifecycleSystem } = loadTsModule('core/LifecycleSystem.ts');
  const { createInitialState } = loadTsModule('core/GameState.ts');
  const { TOP_RANK } = loadTsModule('data/GameConfigs.ts');
  const s = createInitialState({ fateIds: ['f2','f9','f9'] });
  s.rank = TOP_RANK;
  s.guide.done = true;
  s.equipment.weapon = 'eq_qingfeng';
  const life = new LifecycleSystem();
  const r = life.reincarnate(s, 1000, true);
  assert.equal(r.ok, true);
  assert.equal(r.generation, 1);
  assert.equal(r.daoGain, 1);
  assert.equal(s.dao, 1);
  assert.equal(s.rank, 0);
  assert.equal(s.legacy.gens, 1);
  assert.equal(s.legacy.hist.length, 1);
  assert.equal(s.bag.some(x => x.t === 'eq_qingfeng'), true);
  assert.match(s.worldFoot, /前世残影/);
});

test('气运：明确倍率接入破境、修炼、悟道、战力、打坐与炼丹', () => {
  const { createInitialState } = loadTsModule('core/GameState.ts');
  const { expRate, combatPower, wisdomGainAt } = loadTsModule('core/ProgressionMath.ts');
  const { breakChanceParts } = loadTsModule('core/TribulationSystem.ts');
  const base = createInitialState({ fateIds: ['f9','f9','f9'] });
  const withFate = ids => createInitialState({ fateIds: ids });
  const exp = withFate(['f3','f9','f9']);
  assert.ok(Math.abs(expRate(exp, 0) / expRate(base, 0) - 1.25) < 1e-9);
  const pow = withFate(['f6','f9','f9']);
  assert.ok(Math.abs(combatPower(pow) / combatPower(base) - 1.12) < 1e-9);
  const brk = withFate(['f1','f9','f9']);
  assert.ok(Math.abs((breakChanceParts(brk).raw - breakChanceParts(base).raw) - 0.08) < 1e-9);
  const wisdom = withFate(['f5','f9','f9']);
  assert.equal(wisdomGainAt(wisdom, 10), Math.floor(wisdomGainAt(base, 10) * 1.2));
  const { GameEngine } = loadTsModule('core/GameEngine.ts');
  const sit = (fates) => {
    const s = createInitialState({ fateIds: fates }); s.guide.done = true;
    return new GameEngine(s, { random: () => 0, now: () => 0 }).sitAndMeditate();
  };
  const sitBase = makeEngine(); sitBase.state.guide.done = true;
  const sitFate = makeEngine(['f8','f9','f9']); sitFate.state.guide.done = true;
  sitBase.sitAndMeditate(); sitFate.sitAndMeditate();
  assert.ok(Math.abs(sitFate.state.exp / sitBase.state.exp - 1.18) < 0.01);
  const craft = (fates) => {
    const s = createInitialState({ fateIds: fates }); s.guide.done = true;
    s.dan = 1; s.herb = 20; s.stone = 200;
    const e = new GameEngine(s, { random: () => 0.93, now: () => 0 });
    e.craftItem('alchemy', 'dan1');
    return s.bag.some(x => x.t === 'dan1');
  };
  assert.equal(craft(['f7','f9','f9']), true);
  assert.equal(craft(['f9','f9','f9']), false);
});

test('福缘深厚：奇遇触发率 +15%、稀有事件权重 +20%、上限钳制与重复槽位不叠乘', () => {
  const { createInitialState } = loadTsModule('core/GameState.ts');
  const {
    AdventureSystem,
    fortuneEncounterRateMult,
    fortuneRareWeightMult,
  } = loadTsModule('core/AdventureSystem.ts');

  const plain = createInitialState({ fateIds: ['f9', 'f9', 'f9'] });
  const lucky = createInitialState({ fateIds: ['f4', 'f9', 'f9'] });
  const dupLucky = createInitialState({ fateIds: ['f4', 'f4', 'f4'] });

  assert.equal(fortuneEncounterRateMult(plain), 1);
  assert.equal(fortuneRareWeightMult(plain), 1);
  assert.ok(Math.abs(fortuneEncounterRateMult(lucky) - 1.15) < 1e-9);
  assert.ok(Math.abs(fortuneRareWeightMult(lucky) - 1.20) < 1e-9);
  assert.equal(fortuneEncounterRateMult(dupLucky), fortuneEncounterRateMult(lucky));
  assert.equal(fortuneRareWeightMult(dupLucky), fortuneRareWeightMult(lucky));

  // 基础触发率 0.40 -> 有福缘提升至 0.46；random=0.43 时普通不触发、福缘触发
  const rPlain = AdventureSystem.rollEncounter(plain, 0.40, 0.25, () => 0.43);
  const rLucky = AdventureSystem.rollEncounter(lucky, 0.40, 0.25, () => 0.43);
  assert.equal(rPlain.triggered, false);
  assert.equal(rLucky.triggered, true);
  assert.ok(Math.abs(rLucky.effectiveRate - 0.46) < 1e-9);
  assert.ok(Math.abs(rLucky.effectiveRareWeight - 0.30) < 1e-9);

  // 触发率上限钳制为 1.0，负数容错为 0
  const capped = AdventureSystem.rollEncounter(lucky, 0.95, 0.2, () => 0.99);
  assert.equal(capped.effectiveRate, 1);
  assert.equal(capped.triggered, true);
  const zero = AdventureSystem.rollEncounter(lucky, -0.5, -1, () => 0);
  assert.equal(zero.effectiveRate, 0);
  assert.equal(zero.effectiveRareWeight, 0);
  assert.equal(zero.triggered, false);
});

test('前世残影：每世 +3% 灵气吸收与悟性效率，上限 +30%，0 世与无气运不加成', () => {
  const { createInitialState } = loadTsModule('core/GameState.ts');
  const { expRate, wisdomGainAt, fatePastLifeMult } = loadTsModule('core/ProgressionMath.ts');

  const plain = createInitialState({ fateIds: ['f9', 'f9', 'f9'] });
  const echo = createInitialState({ fateIds: ['f2', 'f9', 'f9'] });
  const dupEcho = createInitialState({ fateIds: ['f2', 'f2', 'f2'] });

  // 第 0 世：不破坏开荒曲线
  assert.equal(fatePastLifeMult(plain), 1);
  assert.equal(fatePastLifeMult(echo), 1);
  assert.equal(expRate(echo, 0), expRate(plain, 0));
  assert.equal(wisdomGainAt(echo, 100), wisdomGainAt(plain, 100));

  // 第 1 世：+3%
  plain.legacy.gens = 1;
  echo.legacy.gens = 1;
  dupEcho.legacy.gens = 1;
  assert.equal(fatePastLifeMult(plain), 1);
  assert.equal(fatePastLifeMult(echo), 1.03);
  assert.equal(fatePastLifeMult(dupEcho), 1.03);
  assert.ok(Math.abs(expRate(echo, 0) / expRate(plain, 0) - 1.03) < 1e-9);
  assert.equal(wisdomGainAt(echo, 100), Math.floor(wisdomGainAt(plain, 100) * 1.03));

  // 第 10 世与第 15 世：封顶 +30%
  plain.legacy.gens = 10;
  echo.legacy.gens = 10;
  assert.equal(fatePastLifeMult(echo), 1.3);
  assert.ok(Math.abs(expRate(echo, 0) / expRate(plain, 0) - 1.3) < 1e-9);
  echo.legacy.gens = 15;
  assert.equal(fatePastLifeMult(echo), 1.3);

  // 异常负数世数容错
  echo.legacy.gens = -3;
  assert.equal(fatePastLifeMult(echo), 1);
});

test('读档续玩闭环：无档走 CreationScene，有有效角色存档直达 MainGameScene，清档后回归 CreationScene', () => {
  const { createInitialState } = loadTsModule('core/GameState.ts');
  const { MemoryStorage, SaveManager } = loadTsModule('core/SaveManager.ts');
  const storage = new MemoryStorage();
  const sm = new SaveManager(storage);

  assert.equal(sm.hasValidSave(), false);
  assert.equal(SaveManager.resolveStartScene(storage), 'CreationScene');

  // 写入无效/空名存档不视为有效续玩
  storage.setItem(SaveManager.STORAGE_KEY, JSON.stringify({ name: '   ' }));
  assert.equal(sm.hasValidSave(), false);
  assert.equal(SaveManager.resolveStartScene(storage), 'CreationScene');

  // 写入有效角色存档后自动直达 MainGameScene
  const saved = createInitialState({ name: '听竹', sex: 'f', path: 'dan', fateIds: ['f1', 'f3', 'f4'] });
  sm.save(saved);
  assert.equal(sm.hasValidSave(), true);
  assert.equal(SaveManager.resolveStartScene(storage), 'MainGameScene');
  assert.equal(sm.load().name, '听竹');

  // 清档重开后回归 CreationScene
  sm.clear();
  assert.equal(sm.hasValidSave(), false);
  assert.equal(SaveManager.resolveStartScene(storage), 'CreationScene');
});

test('一键换装闭环：镇妖塔首通掉落青锋剑后一键佩带，战力暴涨且旧装自动退包', () => {
  const engine = makeEngine();
  engine.state.guide.done = true;
  engine.state.rank = 1;
  assert.equal(engine.hasEquippableUpgrade(), false);

  // 通关第 1 层掉落青锋剑（战力 +500）
  const win1 = engine.attackTowerFoe(true);
  assert.equal(win1.ok, true);
  assert.equal(engine.hasEquippableUpgrade(), true);

  const before = engine.getTotalPower();
  const eq1 = engine.autoEquipBest();
  assert.equal(eq1.ok, true);
  assert.equal(engine.state.equipment.weapon, 'eq_qingfeng');
  assert.equal(engine.getTotalPower(), before + 500);
  assert.equal(engine.hasEquippableUpgrade(), false);

  // 获得更高阶赤霄剑后再次一键替换，青锋剑安全退回储物袋
  engine.state.bag.push({ t: 'eq_chixiao', n: '赤霄剑', q: 1 });
  assert.equal(engine.hasEquippableUpgrade(), true);
  const eq2 = engine.autoEquipBest();
  assert.equal(eq2.ok, true);
  assert.equal(engine.state.equipment.weapon, 'eq_chixiao');
  assert.equal(engine.state.bag.some(x => x.t === 'eq_qingfeng'), true);
});

test('离线闭关收益结算：不足 60 秒不触发，超时自动结算修为/灵石并受 8 小时上限保护', () => {
  const { createInitialState } = loadTsModule('core/GameState.ts');
  const { GameEngine } = loadTsModule('core/GameEngine.ts');
  let curNow = 1_700_000_000_000;
  const s = createInitialState();
  s.guide.done = true;
  s.last = curNow;
  const engine = new GameEngine(s, { now: () => curNow, random: () => 0.5 });

  curNow += 30 * 1000;
  assert.equal(engine.settleOffline(curNow).settled, false);

  // 离线 2 小时：结算修为与灵石
  curNow += 2 * 3600 * 1000;
  const off2h = engine.settleOffline(curNow);
  assert.equal(off2h.settled, true);
  assert.ok(off2h.expGain > 0);
  assert.ok(off2h.stoneGain > 0);
  assert.match(off2h.summary, /闭关/);

  // 离线 24 小时：单次最多按 8 小时（28800 秒）封顶
  curNow += 24 * 3600 * 1000;
  const off24h = engine.settleOffline(curNow);
  assert.equal(off24h.settled, true);
  assert.equal(off24h.seconds, 8 * 3600);
});

test('云渊山水奇遇：寻访机缘触发天机/寻常奖励、写入奇遇见闻并遵守每日 5 次上限', () => {
  const { createInitialState } = loadTsModule('core/GameState.ts');
  const { GameEngine } = loadTsModule('core/GameEngine.ts');
  const s = createInitialState({ fateIds: ['f4', 'f9', 'f9'] });
  s.guide.done = true;
  // random=0.05 必触发且命中天机稀有分支（拾得下品破境丹）
  const engine = new GameEngine(s, { now: () => 1_700_000_000_000, random: () => 0.05 });

  for (let i = 0; i < 5; i++) {
    const r = engine.exploreEncounter();
    assert.equal(r.ok, true);
  }
  assert.equal(engine.exploreEncounter().ok, false, '第 6 次应受每日上限拦截');
  assert.ok(engine.getExploreView().logs.some(line => line.includes('奇遇') || line.includes('机缘')));
  assert.equal(engine.state.bag.some(x => x.t === 'dan1'), true);
});

test('大境界渡劫演出：炼气九层冲筑基识别为天劫，无论成败均生成三重天雷战报', () => {
  const { createInitialState, recomputeDerived } = loadTsModule('core/GameState.ts');
  const { GameEngine } = loadTsModule('core/GameEngine.ts');
  const { isMajorTribulation } = loadTsModule('core/TribulationSystem.ts');

  assert.equal(isMajorTribulation(0), false, '炼气一→二非大劫');
  assert.equal(isMajorTribulation(8), true, '炼气九层→筑基初期为大境界天劫');
  assert.equal(isMajorTribulation(11), true, '筑基后期→金丹初期为大境界天劫');

  // 渡劫受挫分支：生成渡劫受挫三重劫雷战报并累加垫刀
  const failState = createInitialState();
  failState.guide.done = true;
  failState.rank = 8;
  recomputeDerived(failState);
  failState.exp = failState.need;
  const failEng = new GameEngine(failState, { now: () => 1_700_000_000_000, random: () => 0.999 });
  assert.equal(failEng.isNextMajorTribulation(), true);
  const failRes = failEng.breakthrough();
  assert.equal(failRes.ok, true);
  assert.equal(failRes.majorTribulation, true);
  assert.equal(failRes.modal.stamp, '渡劫受挫');
  assert.match(failRes.modal.body, /玄冥罡风雷/);

  // 渡劫证道分支：晋入筑基初期，寿元提升并生成九霄渡劫战报
  const winState = createInitialState();
  winState.guide.done = true;
  winState.rank = 8;
  recomputeDerived(winState);
  winState.exp = winState.need;
  const winEng = new GameEngine(winState, { now: () => 1_700_000_000_000, random: () => 0.001 });
  const winRes = winEng.breakthrough();
  assert.equal(winRes.ok, true);
  assert.equal(winRes.majorTribulation, true);
  assert.equal(winState.rank, 9);
  assert.equal(winRes.modal.stamp, '九霄渡劫');
  assert.match(winRes.modal.title, /筑基初期/);
  assert.match(winRes.modal.body, /紫微问心雷/);
});

test('丹房与器室多配方卷轴：列出 4 阶丹方/器谱，材料与等级齐备时可直接开炉炼制', () => {
  const { createInitialState } = loadTsModule('core/GameState.ts');
  const { GameEngine } = loadTsModule('core/GameEngine.ts');
  const s = createInitialState();
  s.guide.done = true;
  s.dan = 1;
  s.forge = 1;
  s.herb = 30;
  s.ore = 30;
  s.stone = 500;
  const engine = new GameEngine(s, { now: () => 1_700_000_000_000, random: () => 0.01 });

  const alch = engine.getWorkshopView('alchemy');
  assert.equal(alch.title, '清虚丹鼎谱');
  assert.equal(alch.recipes.length, 4);
  const dan1Entry = alch.recipes.find(r => r.recipeId === 'dan1');
  assert.ok(dan1Entry && dan1Entry.canCraft);

  const craftDan = engine.craftItem('alchemy', 'dan1');
  assert.equal(craftDan.ok, true);
  assert.equal(s.bag.some(x => x.t === 'dan1'), true);

  const forge = engine.getWorkshopView('forge');
  assert.equal(forge.title, '百炼器道谱');
  assert.ok(forge.recipes.length >= 1);
});

test('藏经悟道与天机宗门：三阶功法境界解锁、悟道三树参悟、护道至宝兑换、宗门演武与镇塔扫荡', () => {
  const { createInitialState, recomputeDerived } = loadTsModule('core/GameState.ts');
  const { GameEngine } = loadTsModule('core/GameEngine.ts');
  const s = createInitialState();
  s.guide.done = true;
  s.stone = 200_000;
  s.wisdom = 5_000;
  const engine = new GameEngine(s, { now: () => 1_700_000_000_000, random: () => 0.1 });

  // 炼气一层不能学凝神诀，踏入筑基（rank=9）后可学
  assert.equal(engine.upgradeGongById('gong2').ok, false);
  s.rank = 9;
  recomputeDerived(s);
  assert.equal(engine.upgradeGongById('gong2').ok, true);
  assert.equal(s.gong2, 1);

  // 参悟悟道三树：剑道·锋芒第 1 重（战力 +8%）
  const powBefore = engine.getTotalPower();
  const wuRes = engine.upgradeWuTree('sword');
  assert.equal(wuRes.ok, true);
  assert.equal(s.wu.sword, 1);
  assert.ok(engine.getTotalPower() > powBefore);

  // 天机阁兑换三大护道至宝
  assert.equal(engine.buyBreakGuard('heart_mirror').ok, true);
  assert.equal(engine.buyBreakGuard('guard_array').ok, true);
  assert.equal(engine.buyBreakGuard('tianji').ok, true);
  assert.equal(s.guardMirror, 1);
  assert.equal(s.guardArray, 1);
  assert.equal(s.tianji, 1);

  // 宗门演武论剑（每日 5 场上限）与镇妖塔每日扫荡（每日 1 次）
  for (let i = 0; i < 5; i++) assert.equal(engine.sparSectArena().ok, true);
  assert.equal(engine.sparSectArena().ok, false);
  assert.ok(s.arena.rep >= 50);

  s.towerMax = 3;
  assert.equal(engine.sweepTowerDaily().ok, true);
  assert.equal(engine.sweepTowerDaily().ok, false, '同日不可重复扫荡');
});

test('法宝洗练、自选猎场、照胆心魔镜与五大洞天福地闭环', () => {
  const { createInitialState, recomputeDerived } = loadTsModule('core/GameState.ts');
  const { GameEngine } = loadTsModule('core/GameEngine.ts');
  const s = createInitialState();
  s.guide.done = true;
  s.stone = 5_000_000;
  s.ore = 50;
  s.weapon = 1;
  s.rank = 15; // 元婴初期：解锁青华洞天第 1 阶
  s.legacy.gens = 1;
  s.mirror.pow = 2_000;
  s.mirror.done = 0;
  recomputeDerived(s);
  const engine = new GameEngine(s, { now: () => 1_700_000_000_000, random: () => 0.85 });

  // 法宝词条淬灵洗练（生成 3 条增益词条）
  const aff = engine.reforgeWeaponAffix();
  assert.equal(aff.ok, true);
  assert.equal(s.affix.length, 3);

  // 自选猎场轮换锁定不同妖兽
  const c1 = engine.cycleHuntTarget();
  const firstBeast = s.huntBeast;
  const c2 = engine.cycleHuntTarget();
  assert.equal(c1.ok, true);
  assert.equal(c2.ok, true);
  assert.notEqual(s.huntBeast, firstBeast);

  // 挑战照胆心魔镜斩灭前世道影（本世限 1 次）
  assert.equal(engine.challengeInnerDemon().ok, true);
  assert.equal(s.mirror.wins, 1);
  assert.equal(engine.challengeInnerDemon().ok, false);

  // 元婴期开辟青华洞天第 1 阶并奉为主洞天
  const dtRes = engine.upgradeDongtian('qing');
  assert.equal(dtRes.ok, true);
  assert.equal(s.dt.qing, 1);
  assert.equal(s.dtMain, 'qing');
});

test('完整宗门系统：四大仙门择宗、上香俸禄、捐石建宗、职位晋升、三档差事、传功秘法与藏宝阁兑换闭环', () => {
  const { createInitialState, recomputeDerived } = loadTsModule('core/GameState.ts');
  const { GameEngine } = loadTsModule('core/GameEngine.ts');
  const s = createInitialState();
  s.guide.done = true;
  s.rank = 9; // 筑基初期
  s.stone = 20_000;
  recomputeDerived(s);
  const engine = new GameEngine(s, { now: () => 1_700_000_000_000, random: () => 0.1 });

  // 1. 拜入太虚剑宗：战力立涨 +12%，获入门贡献 60
  const powBase = engine.getTotalPower();
  assert.equal(engine.joinSect('taixu').ok, true);
  assert.equal(s.sect.id, 'taixu');
  assert.equal(s.sect.contrib, 60);
  assert.ok(engine.getTotalPower() > powBase, '太虚剑宗应直接提升全战力');

  // 2. 晨昏上香与每日俸禄（每日各限一次）
  assert.equal(engine.worshipSectIncense().ok, true);
  assert.equal(engine.worshipSectIncense().ok, false);
  assert.equal(engine.claimSectSalary().ok, true);
  assert.equal(engine.claimSectSalary().ok, false);

  // 3. 捐石建宗提升大殿等级 Lv.1 -> Lv.2
  assert.equal(engine.donateSectHall().ok, true);
  assert.equal(engine.donateSectHall().ok, true);
  assert.ok(s.sect.hallLv >= 2, '累计灵脉经验达标应晋升宗门大殿等级');

  // 4. 宗门职位晋升（外门 -> 内门）
  assert.equal(engine.promoteSectRank().ok, true);
  assert.equal(s.sect.rank, 1);

  // 5. 宗门差事（含内门解锁的灵谷采药，每日上限 3 次）
  assert.equal(engine.doSectErrand('patrol').ok, true);
  assert.equal(engine.doSectErrand('herb_collect').ok, true);
  assert.equal(engine.doSectErrand('patrol').ok, true);
  assert.equal(engine.doSectErrand('patrol').ok, false, '每日差事上限 3 次');

  // 6. 传功阁参悟镇宗秘法（御剑真诀提战力、天机护心术提破境率）
  const powBeforeSkill = engine.getTotalPower();
  assert.equal(engine.learnSectSkill('sword_art').ok, true);
  assert.equal(s.sect.skills.sword_art, 1);
  assert.ok(engine.getTotalPower() > powBeforeSkill);

  const brkBefore = engine.getBreakthroughChance();
  assert.equal(engine.learnSectSkill('heart_art').ok, true);
  assert.ok(engine.getBreakthroughChance() >= brkBefore);

  // 7. 藏宝阁贡献兑换护心镜与镇宗灵兽卵
  s.sect.contrib += 500;
  const mirrorBefore = s.guardMirror;
  assert.equal(engine.redeemSectTreasure('heart_mirror').ok, true);
  assert.equal(s.guardMirror, mirrorBefore + 1);
  const eggsBefore = s.eggs.length;
  assert.equal(engine.redeemSectTreasure('sect_egg').ok, true);
  assert.equal(s.eggs.length, eggsBefore + 1);

  // 8. 改投玄冥问道观：秘法完整保留，修炼速度提升
  const idleBefore = engine.getIdleRate();
  assert.equal(engine.joinSect('xuanming').ok, true);
  assert.equal(s.sect.id, 'xuanming');
  assert.equal(s.sect.skills.sword_art, 1, '改投他宗应保留已参悟的镇宗秘法');
  assert.ok(engine.getIdleRate() >= idleBefore);
});

test('每日日课：打坐/历练/镇塔/开炉自动计数、领奖、全勤礼匣与 08:00 跨天防回拨', () => {
  const { GameEngine } = loadTsModule('core/GameEngine.ts');
  const { createInitialState } = loadTsModule('core/GameState.ts');
  const { DailySystem } = loadTsModule('core/DailySystem.ts');
  let nowMs = Date.UTC(2026, 10, 29, 12);
  const engine = new GameEngine(createInitialState(), { random: () => 0, now: () => nowMs });

  for (let i = 0; i < 10; i++) engine.sitAndMeditate();
  let ov = engine.getDailyView();
  assert.equal(ov.tasks.find(t => t.id === 'sit').prog, 10);
  assert.equal(ov.tasks.find(t => t.id === 'sit').done, true);

  const stoneBefore = engine.state.stone;
  assert.equal(engine.claimDailyTask('sit').ok, true);
  assert.ok(engine.state.stone > stoneBefore);
  assert.equal(engine.claimDailyTask('sit').ok, false, '不可重复领取');

  DailySystem.bump(engine.state, 'train', 3, nowMs);
  DailySystem.bump(engine.state, 'tower', 1, nowMs);
  DailySystem.bump(engine.state, 'craft', 2, nowMs);
  ov = engine.getDailyView();
  assert.equal(ov.allDone, true);
  assert.equal(engine.claimDailyAllBonus().ok, true);
  assert.equal(engine.claimDailyAllBonus().ok, false, '全勤礼匣不可重复开启');

  // 时间回拨不重置
  nowMs = Date.UTC(2026, 10, 28, 12);
  assert.equal(engine.getDailyView().allDone, true);

  // 次日 08:00 后自动重置
  nowMs = Date.UTC(2026, 10, 30, 12);
  const nextOv = engine.getDailyView();
  assert.equal(nextOv.completedCount, 0);
  assert.equal(nextOv.bonusClaimed, false);
});
