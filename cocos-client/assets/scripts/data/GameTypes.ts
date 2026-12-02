export type Gender = 'm' | 'f';
export type PathId = 'sword' | 'body' | 'dan' | 'array';
export type TabId = 'cave' | 'town' | 'explore' | 'story' | 'role';
export type FateQuality = 'q-red' | 'q-gold' | 'q-purple' | 'q-blue';
export type WuBranch = 'sword' | 'dan' | 'array';

export interface PathConfig {
  id: PathId;
  mark: string;
  name: string;
  colorHex: string;
  motto: string;
  brief: string;
  skill: string;
  skillDesc: string;
  apt: [number, number, number]; // [悟性, 福缘, 根骨]
}

export interface FateConfig {
  id: string;
  name: string;
  desc: string;
  quality: FateQuality;
  bonus: [number, number, number];
}

export interface RootConfig {
  name: string;
  mult: number;
  weight: number;
  breakBonus: number;
  quality: string;
}

export interface BreakTierConfig {
  base: number;
  lose: number;
  pillName: string;
  pillBonus: number;
}

export interface GongConfig {
  idx: number;
  name: string;
  unlockRank: number;
  rate: number;
  baseCost: number;
  stepCost: number;
}

export interface GuideStepConfig {
  stepNo: string;
  tab: TabId;
  who: string;
  text: string;
  cta: string;
  clickBar: boolean;
  targetNode: string | null;
  tabTargetNode?: string;
}

export interface StoryReward {
  kind: 'wis' | 'stone' | 'rep' | 'dao' | 'item';
  amount: number;
  itemKey?: 'mirror' | 'tianji' | 'arrayItem';
  itemLabel?: string;
}

export interface StoryNodeConfig {
  id: string;
  chapter: number;
  name: string;
  need: number;
  hint: string;
  text: string;
  rewards: StoryReward[];
}

export interface NpcProfileConfig {
  id: 'taixu' | 'shenbei' | 'cuijiu';
  name: string;
  title: string;
  portraitKey: string;
  quote: string;
  bio: string;
}

export interface PlayerState {
  created: boolean;
  sex: Gender;
  name: string;
  path: PathId;
  curTab: TabId;
  rootIdx: number;
  fateIds: [string, string, string];
  rank: number;
  exp: number;
  need: number;
  stone: number;
  wisdom: number;
  firstSitDone: boolean;
  herb: number;
  dan: number;
  mirror: number;
  arrayItem: number;
  tianji: number;
  egg: number;
  petOut: boolean;
  weaponLv: number;
  gongLvs: [number, number, number];
  wu: Record<WuBranch, number>;
  plots: [number, number, number]; // 0=空地, 1=生长中, 2=成熟
  alchemyN: number;
  farmN: number;
  towerMax: number;
  secLayers: number;
  arenaWins: number;
  steleMet: boolean;
  failBonus: number;
  lifeLeft: number;
  lifeMax: number;
  gen: number;
  dao: number;
  rep: number;
  storyClaimed: Record<string, boolean>;
  guideStep: number;
  guideDone: boolean;
  gourdQi: number;
  gourdMax: number;
  checkinDone: boolean;
}
