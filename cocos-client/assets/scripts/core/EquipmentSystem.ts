import type { GameStateData } from './GameState';
import { ITEMS, type ItemDefinition } from '../data/ItemData';
import {
  ART_FX, EQUIP_SLOTS, RV4_SOUL_ROWS, SLOT_NAME, type EquipSlot,
} from '../data/EquipmentData';
import { BAL, POW_K } from '../data/ProgressionData';
import { InventorySystem, type BagAddResult } from './InventorySystem';
import { PetSystem } from './PetSystem';
import {
  affixPowMult, danPowPct, dtPowPct, enhancePowMult, gongMult, wuPowMult,
} from './ProgressionMath';

export interface EquipCandidate {
  id: string;
  n: string;
  img: string;
  power: number;
  cls: string;
}
export interface EquipCandidates {
  n: number;
  top: EquipCandidate | null;
}
export interface EquipFailure {
  ok: false;
  reason: 'not-equip' | 'not-in-bag' | 'stash-fail' | 'bad-slot' | 'empty' | 'bag-full' | 'empty-slot';
}
export interface EquipSuccess {
  ok: true;
  slot: EquipSlot;
  item: string;
  replaced?: string | null;
  before: number;
  after: number;
  delta: number;
}

function oldArtSeg(state: GameStateData, fam: 'lq' | 'bg' | 'brk' | 'cai'): number {
  return fam === 'lq' ? state.weapon : ((state.art && state.art[fam]) || 0);
}

function rv4SoulMax(state: GameStateData, fam: 'lq' | 'bg' | 'brk' | 'cai'): number {
  return RV4_SOUL_ROWS.reduce((max, soul) =>
    soul.fam === fam && Number(state.rv4Souls?.[soul.id]) > 0 ? Math.max(max, soul.seg) : max, 0);
}

function artSeg(state: GameStateData, fam: 'lq' | 'bg' | 'brk' | 'cai'): number {
  return Math.max(oldArtSeg(state, fam), rv4SoulMax(state, fam));
}

function weaponMult(state: GameStateData): number {
  return BAL.weaponMult[artSeg(state, 'lq')] || 1;
}

function artPowPct(state: GameStateData): number {
  const seg = artSeg(state, 'bg');
  const shareLv = Math.max(0, Math.min(BAL.enhanceMax, state.weaponLv | 0));
  return (ART_FX.bg[seg] || 0) + (seg ? 0.015 * shareLv : 0);
}

/** 装备三槽穿戴、卸下与旧版加法战力。 */
export class EquipmentSystem {
  static powerOf(itemId: string | null | undefined): number {
    return (itemId && ITEMS[itemId] && ITEMS[itemId].power) || 0;
  }

  static powerSum(state: GameStateData): number {
    let sum = 0;
    EQUIP_SLOTS.forEach(slot => { sum += this.powerOf(state.equipment && state.equipment[slot]); });
    return sum;
  }

  /** 旧版总战力：基础乘区先 floor，随后再加灵兽与三件装备。 */
  static totalPower(state: GameStateData, now = Date.now()): number {
    const base = Math.floor(10 * POW_K * Math.pow(1.5, state.rank) * gongMult(state) * weaponMult(state) *
      enhancePowMult(state) * affixPowMult(state) * wuPowMult(state) * (1 + danPowPct(state, now)) *
      (1 + artPowPct(state)) * (1 + dtPowPct(state) / 100));
    return base + PetSystem.totalPower(state) + this.powerSum(state);
  }

  static equippedId(state: GameStateData, slot: EquipSlot): string | null {
    return (state.equipment && state.equipment[slot]) || null;
  }

  static equippedMeta(state: GameStateData, slot: EquipSlot): ItemDefinition | null {
    const id = this.equippedId(state, slot);
    return id ? (ITEMS[id] || null) : null;
  }

  static candidates(state: GameStateData, slot: EquipSlot): EquipCandidates {
    let n = 0;
    let top: EquipCandidate | null = null;
    for (const item of state.bag) {
      const id = item && item.t;
      const meta = ITEMS[id];
      if (meta && meta.slot === slot) {
        n++;
        if (!top || (meta.power || 0) > top.power) {
          top = { id, n: meta.n, img: meta.img, power: meta.power || 0, cls: meta.cls };
        }
      }
    }
    return { n, top };
  }

  static equip(state: GameStateData, itemId: string): EquipSuccess | EquipFailure {
    const meta = ITEMS[itemId];
    if (!meta || !meta.slot || EQUIP_SLOTS.indexOf(meta.slot) < 0) return { ok: false, reason: 'not-equip' };
    const index = state.bag.findIndex(item => item && item.t === itemId);
    if (index < 0) return { ok: false, reason: 'not-in-bag' };

    const slot = meta.slot;
    const before = this.totalPower(state);
    const oldId = state.equipment[slot];
    InventorySystem.consumeIndex(state, index, 1);
    state.equipment[slot] = itemId;
    let returned: BagAddResult = { ok: true, mail: false };
    if (oldId) returned = InventorySystem.add(state, oldId, ITEMS[oldId]?.n || oldId, 1);
    if (!returned.ok && !returned.mail) {
      state.equipment[slot] = oldId || null;
      state.bag.unshift({ t: itemId, n: meta.n, q: 1 });
      return { ok: false, reason: 'stash-fail' };
    }
    const after = this.totalPower(state);
    return { ok: true, slot, item: itemId, replaced: oldId || null, before, after, delta: after - before };
  }

  static unequip(state: GameStateData, slot: EquipSlot): EquipSuccess | EquipFailure {
    if (EQUIP_SLOTS.indexOf(slot) < 0) return { ok: false, reason: 'bad-slot' };
    const id = state.equipment[slot];
    if (!id) return { ok: false, reason: 'empty' };
    const meta = ITEMS[id];
    const before = this.totalPower(state);
    const put = InventorySystem.add(state, id, meta?.n || id, 1);
    if (!put.ok && !put.mail) return { ok: false, reason: 'bag-full' };
    state.equipment[slot] = null;
    const after = this.totalPower(state);
    return { ok: true, slot, item: id, before, after, delta: after - before };
  }

  /** 已穿戴则卸下；空槽则穿戴该槽背包中战力最高的一件。 */
  static slotTap(state: GameStateData, slot: EquipSlot): EquipSuccess | EquipFailure {
    if (EQUIP_SLOTS.indexOf(slot) < 0) return { ok: false, reason: 'bad-slot' };
    if (this.equippedId(state, slot)) return this.unequip(state, slot);
    const candidates = this.candidates(state, slot);
    if (!candidates.top) return { ok: false, reason: 'empty-slot' };
    return this.equip(state, candidates.top.id);
  }

  /** 只补空槽，不替换已穿戴装备。 */
  static autoEquip(state: GameStateData): { ok: boolean; n: number; slots: string[] } {
    let n = 0;
    const slots: string[] = [];
    EQUIP_SLOTS.forEach(slot => {
      if (this.equippedId(state, slot)) return;
      const candidates = this.candidates(state, slot);
      if (!candidates.top) return;
      const result = this.equip(state, candidates.top.id);
      if (result.ok) {
        n++;
        slots.push(SLOT_NAME[slot]);
      }
    });
    return { ok: n > 0, n, slots };
  }

  /** 信匣待领部分因 GameStateData 无 letters 字段，暂只覆盖身上与背包。 */
  static ownsEquip(state: GameStateData, itemId: string): boolean {
    const equipment = state.equipment || {};
    if (equipment.weapon === itemId || equipment.armor === itemId || equipment.accessory === itemId) return true;
    return state.bag.some(item => item && item.t === itemId);
  }
}
