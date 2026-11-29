import type { BagItem, GameStateData } from './GameState';
import { ITEMS } from '../data/ItemData';
import { DONGTIAN } from '../data/ProgressionData';
import { bagCapacity } from './ProgressionMath';

export const BAG_BASE = 20;
export const BAG_CAP = 50;
export const BAG_STEP = 5;
const BAG_STACK_NO_T = /^(eq_|art_)/;

export interface BagAddResult {
  ok: boolean;
  /** 当前 GameStateData 没有信匣，因此纯核心不会产生 mail=true。 */
  mail: false;
  merged?: boolean;
}

/** 旧版背包逻辑：同 id 且除 q 外全部字段一致才并叠；容量按占用格数计算。 */
export class InventorySystem {
  static quantityOf(item: BagItem | null | undefined): number {
    const q = Number(item?.q);
    return (isFinite(q) && q > 0) ? Math.floor(q) : 1;
  }

  static stackKey(item: BagItem | null | undefined): string | null {
    if (!item || !item.t) return null;
    if (BAG_STACK_NO_T.test(String(item.t))) return null;
    const meta = ITEMS[item.t];
    if (meta && (meta.slot || meta.type === 'equip')) return null;
    const keys = Object.keys(item).filter(k => k !== 'q').sort();
    return keys.map(k => k + '=' + String(item[k])).join('\u0001');
  }

  static capacity(state: GameStateData): number {
    return bagCapacity(state);
  }

  /** 储物袋满级 + 玄冥洞天满级并按主洞 ×1.5 的旧版合法上限。 */
  static maxCapacity(): number {
    const sum = DONGTIAN.reduce((a, c) => a + ('bag' in c.eff ? c.eff.bag[3] : 0), 0);
    return BAG_CAP + Math.round(sum * 1.5);
  }

  static canAccept(state: GameStateData, itemId: string, name?: string): boolean {
    const n = name || ITEMS[itemId]?.n || itemId;
    const key = this.stackKey({ t: itemId, n });
    if (key) {
      for (const item of state.bag) {
        if (this.stackKey(item) === key) return true;
      }
    }
    return state.bag.length < this.capacity(state);
  }

  static add(state: GameStateData, itemId: string, name?: string, qty?: number): BagAddResult {
    const amount = Math.max(1, Math.floor(Number(qty) || 1));
    const n = name || ITEMS[itemId]?.n || itemId;
    const key = this.stackKey({ t: itemId, n });
    if (key) {
      for (const item of state.bag) {
        if (this.stackKey(item) === key) {
          item.q = this.quantityOf(item) + amount;
          return { ok: true, mail: false, merged: true };
        }
      }
    }
    if (state.bag.length >= this.capacity(state)) return { ok: false, mail: false, merged: false };
    state.bag.push({ t: itemId, n, q: amount });
    return { ok: true, mail: false, merged: false };
  }

  /** 从指定格扣除，返回实际扣除件数；扣空后删除该格。 */
  static consumeIndex(state: GameStateData, index: number, qty?: number): number {
    const item = state.bag[index];
    if (!item) return 0;
    const have = this.quantityOf(item);
    const take = Math.min(have, Math.max(1, Math.floor(Number(qty) || 1)));
    if (have <= take) state.bag.splice(index, 1);
    else item.q = have - take;
    return take;
  }

  static count(state: GameStateData, itemId: string): number {
    let n = 0;
    for (const item of state.bag) {
      if (item && item.t === itemId) n += this.quantityOf(item);
    }
    return n;
  }

  /** 旧版从后往前扣，返回实际扣除总件数。 */
  static remove(state: GameStateData, itemId: string, qty?: number): number {
    let left = Math.max(0, Math.floor(Number(qty) || 0));
    const requested = left;
    for (let i = state.bag.length - 1; i >= 0 && left > 0; i--) {
      const item = state.bag[i];
      if (!item || item.t !== itemId) continue;
      const q = this.quantityOf(item);
      if (q <= left) {
        left -= q;
        state.bag.splice(i, 1);
      } else {
        item.q = q - left;
        left = 0;
      }
    }
    return requested - left;
  }
}
