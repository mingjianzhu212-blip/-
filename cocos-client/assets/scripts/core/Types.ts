/**
 * 《九霄问道》核心数据模型（纯 TypeScript，零 cc 引擎依赖，支持 node --test 直接单测）
 */
export type Gender = 'male' | 'female';
export type CultivationPath = 'sword' | 'body' | 'dan' | 'array';
export type MainTab = 'cave' | 'town' | 'explore' | 'story' | 'role';

export interface InnateFate {
  id: string;
  name: string;
  tier: 'common' | 'rare' | 'epic' | 'mythic';
  desc: string;
  bonus: Partial<Aptitudes>;
}

export interface Aptitudes {
  root: number;     // 灵根
  comprehension: number; // 悟性
  fortune: number;  // 气运
  mind: number;     // 道心
}

export interface PlayerState {
  name: string;
  gender: Gender;
  path: CultivationPath;
  fates: [InnateFate, InnateFate, InnateFate];
  lockedSlots: [boolean, boolean, boolean];
  aptitudes: Aptitudes;
  realmIndex: number;
  qi: number;
  qiMax: number;
  failBonus: number; // 炼气垫刀机制：每次突破失败累积成功率加成
  age: number;
  lifespan: number;
  reincarnationCount: number;
  spiritStones: number;
  pills: number;
  herbs: number;
  ftueStep: number; // 0 = 创角中，1..8 = 太虚真人八步新手引导，9 = 自由修仙
  activeTab: MainTab;
}
