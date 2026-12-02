import { TAIXU_GUIDE_STEPS } from '../data/GuideConfig';
import { GuideStepConfig, PlayerState } from '../data/GameTypes';

export function getCurrentGuideStep(state: PlayerState): GuideStepConfig | null {
  if (state.guideDone || state.guideStep >= TAIXU_GUIDE_STEPS.length) return null;
  return TAIXU_GUIDE_STEPS[state.guideStep];
}

export function advanceGuide(state: PlayerState, trigger: string): boolean {
  const step = getCurrentGuideStep(state);
  if (!step) return false;

  const shouldAdvance =
    (state.guideStep === 0 && trigger === 'bar_click') ||
    (state.guideStep === 1 && trigger === 'sit' && state.exp >= state.need) ||
    (state.guideStep === 2 && trigger === 'break' && state.rank >= 1) ||
    (state.guideStep === 3 && trigger === 'harvest' && state.farmN >= 1) ||
    (state.guideStep === 4 && trigger === 'eat_pill') ||
    (state.guideStep === 5 && trigger === 'tower_win' && state.towerMax >= 1) ||
    (state.guideStep === 6 && trigger === 'stele_sign' && state.steleMet);

  if (!shouldAdvance) return false;

  // 第 4 步收获灵草后，太虚真人赠予 1 颗下品破境丹供第 5 步服食
  if (state.guideStep === 3) {
    state.dan += 1;
  }

  state.guideStep += 1;
  if (state.guideStep >= TAIXU_GUIDE_STEPS.length) {
    state.guideDone = true;
  }
  return true;
}
