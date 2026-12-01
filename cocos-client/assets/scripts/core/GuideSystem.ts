import { GUIDE_STEPS, GuideStepConfig, TabId } from '../data/GameConfigs';
import { GameStateData, recomputeDerived } from './GameState';
import { bagCapacity } from './ProgressionMath';

export const DAN_CLAIM = 'cocos_client_intro_dan_v1';
export const FINISH_MSG = '（太虚真人）去吧。后山那位，记得替我问好。';

export interface GuideViewState {
  visible: boolean;
  pillText: string;
  step: GuideStepConfig | null;
  highlightNode: string | null;
  afterText: string | null;
  canSkip: boolean;
  completed: boolean;
}

function sync(state: GameStateData): void {
  state.guideStep = state.guide.step;
  state.guideDone = state.guide.done;
  state.guideCompleted = state.guide.done;
  recomputeDerived(state);
}

function finish(state: GameStateData): void {
  state.guide.done = true;
  state.guide.skipped = false;
  state.guide.step = GUIDE_STEPS.length;
  sync(state);
}

function grantDan(state: GameStateData): boolean {
  if (state.guide.rewardClaims[DAN_CLAIM]) return false;
  if (state.bag.length >= bagCapacity(state)) return false;
  const old = state.bag.find(x => x.t === 'dan1');
  if (old) old.q = (old.q ?? 1) + 1;
  else state.bag.push({ t: 'dan1', n: '下品破境丹', q: 1 });
  state.guide.rewardClaims[DAN_CLAIM] = true;
  return true;
}

function advance(state: GameStateData): boolean {
  if (state.guide.done || state.guide.skipped) return false;
  const previous = state.guide.step;
  state.guide.step = Math.min(GUIDE_STEPS.length, previous + 1);
  const g = GUIDE_STEPS[state.guide.step - 1];
  if (g?.tab === 'town') state.curTab = 'town';
  if (g?.tab === 'role') state.curTab = 'role';
  if (previous >= GUIDE_STEPS.length) finish(state);
  else if (g?.id === 'bag') grantDan(state);
  sync(state);
  return true;
}

export class GuideSystem {
  static getViewState(state: GameStateData): GuideViewState {
    if (state.guide.done || state.guide.skipped || state.guide.step > GUIDE_STEPS.length) {
      return { visible: false, pillText: '自由修行', step: null, highlightNode: null, afterText: null, canSkip: false, completed: true };
    }
    const g = GUIDE_STEPS[state.guide.step - 1];
    if (!g) return { visible: false, pillText: '自由修行', step: null, highlightNode: null, afterText: null, canSkip: false, completed: true };
    const wrongTab = state.curTab !== g.tab;
    return {
      visible: true,
      pillText: `引路 ${g.stepNo}`,
      step: g,
      highlightNode: wrongTab && g.tabTargetNode ? g.tabTargetNode : g.targetNode,
      afterText: null,
      canSkip: false,
      completed: false,
    };
  }

  static advanceClick(state: GameStateData): boolean {
    const view = GuideSystem.getViewState(state);
    if (!view.visible || !view.step?.clickBar) return false;
    return advance(state);
  }

  static complete(state: GameStateData, stepId: string): boolean {
    const g = GUIDE_STEPS[state.guide.step - 1];
    if (!g || g.id !== stepId || state.guide.done || state.guide.skipped) return false;
    const key = `c_${stepId}`;
    if (state.guide.flags[key]) return false;
    state.guide.flags[key] = true;
    if (stepId === 'field') grantDan(state);
    advance(state);
    sync(state);
    return true;
  }

  static pollComplete(state: GameStateData): boolean {
    const g = GUIDE_STEPS[state.guide.step - 1];
    if (!g || state.guide.done || state.guide.skipped) return false;
    if (g.id === 'sit' && (state.stats.sit | 0) >= 2 && state.exp >= state.need) return GuideSystem.complete(state, 'sit');
    if (g.id === 'brk' && state.rank >= 1) return GuideSystem.complete(state, 'brk');
    if (g.id === 'field' && (state.stats.farmN | 0) >= 1) return GuideSystem.complete(state, 'field');
    if (g.id === 'bag' && !state.bag.some(x => x.t === 'dan1')) return GuideSystem.complete(state, 'bag');
    if (g.id === 'tower' && state.towerMax >= 1) return GuideSystem.complete(state, 'tower');
    if (g.id === 'stele' && state.npcs.stele.met === 1) return GuideSystem.complete(state, 'stele');
    return false;
  }

  static tick(state: GameStateData): boolean { return GuideSystem.pollComplete(state); }

  static claimReward(state: GameStateData): boolean {
    const g = GUIDE_STEPS[state.guide.step - 1];
    return g?.id === 'bag' ? grantDan(state) : false;
  }

  static completeCreation(state: GameStateData): void {
    state.guide.step = 2;
    state.guide.done = false;
    state.guide.skipped = false;
    state.guide.started = true;
    state.curTab = 'cave';
    sync(state);
  }

  static skip(state: GameStateData): void {
    if (state.guide.done) return;
    finish(state);
  }

  static tellSystem(_state: GameStateData, _name: string): string | null { return null; }

  static reset(state: GameStateData): void {
    state.guide = { step: 2, done: false, skipped: false, started: true, flags: {}, rewardClaims: {}, toldSystems: {} };
    state.curTab = 'cave';
    sync(state);
  }

  static requiredTab(state: GameStateData): TabId | null {
    return GuideSystem.getViewState(state).step?.tab ?? null;
  }

  static scanResidue(): { hits: number; lines: string[] } {
    const patterns = [/\bTODO\b/i, /\bFIXME\b/i, /console\./, /debugger/, /点击这里/, /调用.*函数/, /触发.*事件/, /测试一下/, /开发者提示/, /占位/, /临时/];
    const lines: string[] = [];
    GUIDE_STEPS.forEach(g => {
      if (patterns.some(p => p.test(g.text) || (g.after ? p.test(g.after) : false))) lines.push(g.id);
    });
    return { hits: lines.length, lines };
  }
}
