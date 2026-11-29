import { ITEMS, SELL_K } from '../data/ItemData';
import { needOf } from '../data/ProgressionData';
import type { GameStateData } from './GameState';
import { InventorySystem } from './InventorySystem';

export interface MarketOffer {
  id: string;
  name: string;
  kind: 'resource' | 'item';
  resource?: 'herb' | 'ore';
  item?: string;
  amount: number;
  buyK: number;
  sellK: number;
  minRank: number;
}

export interface MarketRow {
  id: string;
  name: string;
  amount: number;
  buyPrice: number;
  sellPrice: number;
  unlocked: boolean;
  owned: number;
}

export interface MarketResult {
  ok: boolean;
  message: string;
}

/**
 * 清虚坊市固定货架：沿用旧 Web 的价格系数与境界锚点。
 * 旧 Cocos 存档没有 market 随机行情字段，因此这里使用固定 1.0 行情，不扩展存档结构。
 */
export const MARKET_OFFERS: readonly MarketOffer[] = [
  { id: 'herb', name: '青灵草种', kind: 'resource', resource: 'herb', amount: 20, buyK: 0.25, sellK: 0.25, minRank: 0 },
  { id: 'ore', name: '玄铁矿石', kind: 'resource', resource: 'ore', amount: 20, buyK: 0.30, sellK: 0.30, minRank: 0 },
  { id: 'dan1', name: '下品破境丹', kind: 'item', item: 'dan1', amount: 1, buyK: 0.40, sellK: SELL_K.dan1, minRank: 0 },
  { id: 'dan2', name: '中品破境丹', kind: 'item', item: 'dan2', amount: 1, buyK: 1.00, sellK: SELL_K.dan2, minRank: 6 },
  { id: 'dan3', name: '上品破境丹', kind: 'item', item: 'dan3', amount: 1, buyK: 3.00, sellK: SELL_K.dan3, minRank: 12 },
  { id: 'fc3', name: '催生丹', kind: 'item', item: 'fc3', amount: 1, buyK: 1.60, sellK: SELL_K.fc3 ?? 1.60, minRank: 9 },
  { id: 'jl3', name: '灵犀丹', kind: 'item', item: 'jl3', amount: 1, buyK: 1.80, sellK: SELL_K.jl3 ?? 1.80, minRank: 12 },
  { id: 'ct4', name: '龙筋丹', kind: 'item', item: 'ct4', amount: 1, buyK: 2.40, sellK: SELL_K.ct4 ?? 2.40, minRank: 15 },
  { id: 'mat_core', name: '妖丹', kind: 'item', item: 'mat_core', amount: 1, buyK: 0.60, sellK: SELL_K.mat_core, minRank: 3 },
  { id: 'mat_bone', name: '兽骨', kind: 'item', item: 'mat_bone', amount: 1, buyK: 1.20, sellK: SELL_K.mat_bone, minRank: 9 },
  { id: 'mat_feather', name: '仙羽', kind: 'item', item: 'mat_feather', amount: 1, buyK: 3.00, sellK: SELL_K.mat_feather, minRank: 12 },
  { id: 'mat_eye', name: '魔晶', kind: 'item', item: 'mat_eye', amount: 1, buyK: 6.00, sellK: SELL_K.mat_eye, minRank: 15 },
];

const offerById = (id: string): MarketOffer | undefined => MARKET_OFFERS.find(offer => offer.id === id);
const buyPrice = (state: GameStateData, offer: MarketOffer): number => Math.max(1, Math.floor(needOf(state.rank) * offer.buyK));
const sellPrice = (state: GameStateData, offer: MarketOffer): number => Math.max(1, Math.floor(needOf(state.rank) * offer.sellK));
const owned = (state: GameStateData, offer: MarketOffer): number => offer.kind === 'resource'
  ? state[offer.resource!]
  : InventorySystem.count(state, offer.item!);

export class MarketSystem {
  static view(state: GameStateData): MarketRow[] {
    return MARKET_OFFERS.map(offer => ({
      id: offer.id,
      name: offer.name,
      amount: offer.amount,
      buyPrice: buyPrice(state, offer),
      sellPrice: sellPrice(state, offer),
      unlocked: state.rank >= offer.minRank,
      owned: owned(state, offer),
    }));
  }

  static buy(state: GameStateData, id: string): MarketResult {
    const offer = offerById(id);
    if (!offer) return { ok: false, message: '坊市没有此物。' };
    if (state.zuo) return { ok: false, message: '此身已坐化，当入轮回。' };
    if (state.rank < offer.minRank) return { ok: false, message: `境界不足，需 ${offer.minRank + 1} 重境后方可购买。` };
    const price = buyPrice(state, offer);
    if (state.stone < price) return { ok: false, message: `灵石不足，购买【${offer.name}】需 ${price}。` };
    if (offer.kind === 'item' && !InventorySystem.canAccept(state, offer.item!)) {
      return { ok: false, message: '储物袋已满，先腾出位置。' };
    }
    state.stone -= price;
    if (offer.kind === 'resource') state[offer.resource!] += offer.amount;
    else InventorySystem.add(state, offer.item!, ITEMS[offer.item!]?.n || offer.name, offer.amount);
    return { ok: true, message: `购入【${offer.name}】×${offer.amount}，灵石 -${price}。` };
  }

  static sell(state: GameStateData, id: string): MarketResult {
    const offer = offerById(id);
    if (!offer) return { ok: false, message: '坊市不收此物。' };
    if (state.zuo) return { ok: false, message: '此身已坐化，当入轮回。' };
    if (owned(state, offer) < offer.amount) return { ok: false, message: `【${offer.name}】不足 ${offer.amount} 份。` };
    if (offer.kind === 'resource') state[offer.resource!] -= offer.amount;
    else InventorySystem.remove(state, offer.item!, offer.amount);
    const price = sellPrice(state, offer);
    state.stone += price;
    return { ok: true, message: `售出【${offer.name}】×${offer.amount}，灵石 +${price}。` };
  }
}
