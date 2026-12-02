import { _decorator, Button, Component, Label, Node, UITransform } from 'cc';
import {
  ART_FAM,
  ART_IDS,
  ArtFamily,
  FORGE_RECIPES,
  RV4_EQUIP_ROWS,
  RV4_SOUL_ROWS,
  RecipeDefinition,
  artEffectText,
} from '../data/EquipmentData';
import { ITEMS, MAT_COUNTERS } from '../data/ItemData';
import { InventorySystem } from '../core/InventorySystem';
import { artSeg } from '../core/ProgressionMath';
import { ART_132 } from './ArtRegistry';
import { GameApp } from './GameApp';
import { GuqinAudio } from './GuqinAudio';
import { InkMotion } from './InkMotion';
import {
  PACK_COLORS,
  buildSubPageShell,
  clearChildren,
  createLabelNode,
  createPillButton,
  getTierBadgeColor,
  getTierFrameSprite,
  resolveItemSpritePath,
  setCustomSprite,
  setSlicedSprite,
  setSubOverlayOpen,
} from './SubViewKit';

const { ccclass } = _decorator;

type ForgeCat = ArtFamily | 'equip' | 'soul';

const FORGE_CATS: ReadonlyArray<{ id: ForgeCat; label: string }> = [
  { id: 'lq', label: '灵器' },
  { id: 'bg', label: '战器' },
  { id: 'brk', label: '破器' },
  { id: 'cai', label: '财器' },
  { id: 'equip', label: '神兵' },
  { id: 'soul', label: '兽魂' },
];

const TIER_CN = ['一阶', '二阶', '三阶', '四阶', '五阶', '六阶', '七阶', '八阶', '九阶'];

/**
 * 器室独立可视化子页面（全部采用新版 132 资产九宫格边框与飞剑法宝贴图，严禁 Graphics 画框）。
 */
@ccclass('ForgeSubView')
export class ForgeSubView extends Component {
  private static active: ForgeSubView | null = null;

  private cat: ForgeCat = 'lq';
  private selectedRecipeId = 'wp1';
  private page = 0;
  private notice = '';
  private built = false;
  private flameTime = 0;
  private strikeTimer = 0;

  private hammerActive = false;
  private hammerCursor = 0.1;
  private hammerDir = 1;
  private hammerCount = 0;
  private hammerPerfect = 0;
  private hammerCursorNode: Node | null = null;
  private hammerStatusLabel: Label | null = null;

  private titleLabel: Label | null = null;
  private subLabel: Label | null = null;
  private noticeLabel: Label | null = null;
  private bodyRoot: Node | null = null;
  private anvilNode: Node | null = null;

  public static open(parentNode: Node): void {
    if (typeof UITransform !== 'function') return;
    if (!this.active || !this.active.isValid) {
      const host = new Node('ForgeSubViewHost');
      host.layer = parentNode.layer;
      parentNode.addChild(host);
      this.active = host.addComponent(ForgeSubView);
    }
    const inst = this.active;
    inst.node.active = true;
    setSubOverlayOpen('forge', true);
    (inst.node as unknown as { setSiblingIndex?: (i: number) => void }).setSiblingIndex?.(
      Math.max(0, (inst.node.parent?.children.length ?? 1) - 1),
    );
    inst.notice = '';
    inst.buildOnce();
    inst.render();
    InkMotion.fadeIn(inst.node, 0.18);
  }

  public close(): void {
    setSubOverlayOpen('forge', false);
    this.node.active = false;
  }

  private buildOnce(): void {
    if (this.built) return;
    this.built = true;
    const shell = buildSubPageShell(this.node, '百炼器室 · 铸剑炉', '', () => this.close(), ART_132.scenes.qishi);
    this.titleLabel = shell.titleLabel;
    this.subLabel = shell.subLabel;
    this.noticeLabel = shell.noticeLabel;
    this.bodyRoot = shell.bodyRoot;
  }

  update(dt: number): void {
    if (!this.node.active) return;
    this.flameTime += dt;
    if (this.strikeTimer > 0) this.strikeTimer = Math.max(0, this.strikeTimer - dt);
    if (this.anvilNode?.isValid) {
      const shake = this.strikeTimer > 0 ? Math.sin(this.flameTime * 48) * 4 * this.strikeTimer : 0;
      this.anvilNode.setPosition(-196 + shake, 260 + Math.sin(this.flameTime * 2.1) * 2, 0);
    }

    if (this.hammerActive) {
      const step = Math.min(dt, 0.05);
      this.hammerCursor += this.hammerDir * 1.45 * step;
      if (this.hammerCursor >= 0.96) { this.hammerCursor = 0.96; this.hammerDir = -1; }
      if (this.hammerCursor <= 0.04) { this.hammerCursor = 0.04; this.hammerDir = 1; }
      this.updateHammerCursor();
    }
  }

  private updateHammerCursor(): void {
    if (this.hammerCursorNode?.isValid) {
      const x = 104 - 180 + 360 * this.hammerCursor;
      this.hammerCursorNode.setPosition(x, -26, 0);
    }
    if (this.hammerStatusLabel?.isValid) {
      this.hammerStatusLabel.string = `第 ${this.hammerCount + 1}/3 锤 · 精准落锤 ${this.hammerPerfect} 次（≥2次返30%矿石！）`;
    }
  }

  private onStrikeHammer(): void {
    const engine = GameApp.instance?.engine;
    if (!engine || !this.hammerActive) return;
    this.strikeTimer = 0.55;
    const hit = this.hammerCursor >= 0.36 && this.hammerCursor <= 0.64;
    if (hit) {
      this.hammerPerfect++;
      GuqinAudio.playBell(false);
    } else {
      GuqinAudio.playWoodblock();
    }
    this.hammerCount++;
    if (this.hammerCount >= 3) {
      this.hammerActive = false;
      const r = engine.craftItem('forge', this.selectedRecipeId);
      const rec = FORGE_RECIPES[this.selectedRecipeId];
      if (r.ok && this.hammerPerfect >= 2 && rec) {
        const oreReq = rec.mats.find(m => m.t === 'ore')?.n ?? 0;
        const refund = Math.max(3, Math.floor(oreReq * 0.3));
        engine.state.ore += refund;
        engine.bus.emit('state:changed', engine.state);
        GuqinAudio.playBell(true);
        this.notice = `【神兵天成！】3 锤精准命中 ${this.hammerPerfect} 次，返还玄铁矿 +${refund}！${r.message}`;
      } else {
        this.notice = `打铁收锤（精准 ${this.hammerPerfect}/3）· ${r.message}`;
      }
      this.render();
    } else {
      this.updateHammerCursor();
    }
  }

  private recipesForCat(cat: ForgeCat): RecipeDefinition[] {
    if (cat === 'equip') {
      return RV4_EQUIP_ROWS
        .map(e => FORGE_RECIPES[e.recipeId])
        .filter((r): r is RecipeDefinition => !!r);
    }
    if (cat === 'soul') {
      return RV4_SOUL_ROWS
        .map(s => FORGE_RECIPES[s.recipeId])
        .filter((r): r is RecipeDefinition => !!r);
    }
    const ids = ART_IDS[cat] || [];
    return ids
      .map(id => FORGE_RECIPES[id])
      .filter((r): r is RecipeDefinition => !!r);
  }

  private matCount(id: string): number {
    const engine = GameApp.instance?.engine;
    if (!engine) return 0;
    const s = engine.state;
    if (id === 'stone') return Math.floor(s.stone);
    const key = MAT_COUNTERS[id as keyof typeof MAT_COUNTERS];
    return key ? Math.floor(Math.max(0, s[key])) : InventorySystem.count(s, id);
  }

  private matName(id: string): string {
    if (id === 'stone') return '灵石';
    if (id === 'herb') return '青灵草';
    if (id === 'ore') return '玄铁矿';
    return ITEMS[id]?.n || id;
  }

  private isOwned(rec: RecipeDefinition): boolean {
    const engine = GameApp.instance?.engine;
    if (!engine) return false;
    const s = engine.state;
    if (rec.soul) return Number(s.rv4Souls[rec.out]) > 0;
    if (rec.rv4Equip) {
      return InventorySystem.count(s, rec.out) > 0
        || Object.values(s.equipment).includes(rec.out);
    }
    if (rec.outLv && !rec.rv4) {
      return artSeg(s, (rec.fam || 'lq') as ArtFamily) >= rec.outLv;
    }
    return false;
  }

  private render(): void {
    const engine = GameApp.instance?.engine;
    if (!engine || !this.bodyRoot) return;
    const s = engine.state;
    const ws = engine.getWorkshopView('forge');
    const list = this.recipesForCat(this.cat);
    if (!list.some(r => r.recipeId === this.selectedRecipeId) && list.length > 0) {
      this.selectedRecipeId = list[0].recipeId;
    }
    const sel = list.find(r => r.recipeId === this.selectedRecipeId) ?? list[0];

    if (this.titleLabel) this.titleLabel.string = `百炼器室 Lv.${s.forge} · 器道 ${s.mastery.forgeLv} 阶`;
    if (this.subLabel) {
      this.subLabel.string = `灵石 ${Math.floor(s.stone)}  ·  玄铁矿 ${Math.floor(s.ore)}  ·  本命法宝 +${s.weaponLv}`;
    }
    if (this.noticeLabel) {
      this.noticeLabel.string = this.notice || (sel ? `【${sel.name}】${sel.note || ''}` : '择一图纸备齐矿材，引火铸器');
    }

    clearChildren(this.bodyRoot);
    this.anvilNode = null;
    this.hammerCursorNode = null;
    this.hammerStatusLabel = null;

    FORGE_CATS.forEach((c, idx) => {
      const tx = -265 + idx * 106;
      const active = c.id === this.cat;
      createPillButton(this.bodyRoot!, `ForgeCat_${c.id}`, c.label, {
        x: tx,
        y: 406,
        w: 100,
        h: 42,
        fontSize: 16,
        variant: active ? 'celadon' : 'banner',
        onClick: () => {
          this.cat = c.id;
          this.page = 0;
          const nextList = this.recipesForCat(c.id);
          if (nextList[0]) this.selectedRecipeId = nextList[0].recipeId;
          this.render();
        },
      });
    });

    const stage = new Node('ForgeAnvilStage');
    stage.layer = this.bodyRoot.layer;
    stage.setPosition(0, 224, 0);
    setSlicedSprite(stage, ART_132.ui.cardPaper, 646, 300);
    this.bodyRoot.addChild(stage);

    const forgeBg = new Node('ForgeSceneBg');
    forgeBg.layer = stage.layer;
    forgeBg.setPosition(-196, 34, 0);
    setCustomSprite(forgeBg, ART_132.scenes.qishi, 196, 178, '#FFFFFF', 220);
    stage.addChild(forgeBg);

    const forgeFrame = new Node('ForgeStageRing');
    forgeFrame.layer = stage.layer;
    forgeFrame.setPosition(-196, 34, 0);
    setCustomSprite(forgeFrame, ART_132.ui.furnaceForgeBig, 152, 152);
    const fireNode = new Node('ForgeFireVfx');
    fireNode.layer = forgeFrame.layer;
    fireNode.setPosition(0, -46, 0);
    setCustomSprite(fireNode, ART_132.vfx.furnaceFire, 96, 96, '#FFFFFF', 220);
    forgeFrame.addChild(fireNode);
    stage.addChild(forgeFrame);

    const selArtPath = sel
      ? resolveItemSpritePath(sel.out === 'weapon' || sel.out === 'art' ? sel.recipeId : sel.out)
      : ART_132.weaponsGear.wpnQingfeng;
    this.anvilNode = new Node('AnvilSprite');
    this.anvilNode.layer = this.bodyRoot.layer;
    this.anvilNode.setPosition(-196, 260, 0);
    setCustomSprite(this.anvilNode, selArtPath, 118, 118);
    this.bodyRoot.addChild(this.anvilNode);

    createLabelNode(stage, 'ForgeLvTag', `本命法宝 +${s.weaponLv}`, {
      x: -196,
      y: -58,
      w: 164,
      h: 24,
      fontSize: 15,
      colorHex: PACK_COLORS.GOLD,
    });
    createPillButton(stage, 'BtnUpgradeForge', ws.upgradeText, {
      x: -196,
      y: -102,
      w: 184,
      h: 40,
      fontSize: 14,
      variant: 'celadon',
      enabled: ws.canUpgrade,
      onClick: () => {
        this.notice = engine.upgradeBuilding('forge').message;
        this.render();
      },
    });

    if (sel) {
      const unlocked = s.forge >= sel.reqLv && s.mastery.forgeLv >= (sel.reqM || 1);
      const owned = this.isOwned(sel);
      const matsOk = sel.mats.every(m => this.matCount(m.t) >= m.n);
      const ratePct = Math.round(Math.min(0.95, sel.rate + s.forge * 0.02 + (s.mastery.forgeLv - 1) * 0.01) * 100);
      const segIdx = Math.max(0, Math.min(8, (sel.seg ?? sel.outLv ?? sel.tier ?? 1) - 1));
      const effectText = sel.rv4Equip
        ? `神兵战力 +${ITEMS[sel.out]?.power ?? 0}（入储物袋穿戴）`
        : artEffectText((sel.fam || 'lq') as ArtFamily, sel.outLv || sel.seg || 1);

      createLabelNode(stage, 'SelTitle', `${sel.name}  [${TIER_CN[segIdx]}]`, {
        x: 104,
        y: 114,
        w: 396,
        h: 32,
        fontSize: 21,
        colorHex: PACK_COLORS.INK,
      });
      createLabelNode(stage, 'SelMeta', `图纸：${unlocked ? '已解锁' : `需器室Lv.${sel.reqLv}/器道${sel.reqM || 1}阶`} · 成器 ${ratePct}%${owned ? ' · 已持有' : ''}`, {
        x: 104,
        y: 84,
        w: 404,
        h: 24,
        fontSize: 14,
        colorHex: unlocked ? PACK_COLORS.CELADON : PACK_COLORS.CINNABAR,
      });
      createLabelNode(stage, 'SelEffect', effectText, {
        x: 104,
        y: 56,
        w: 396,
        h: 24,
        fontSize: 14,
        colorHex: PACK_COLORS.INK_SUB,
      });

      if (this.hammerActive) {
        this.hammerStatusLabel = createLabelNode(stage, 'HammerStatus', '第 1/3 锤 · 游标落入青玉区时落锤！', {
          x: 104,
          y: 10,
          w: 396,
          h: 26,
          fontSize: 15,
          colorHex: PACK_COLORS.CINNABAR,
        });
        const barFrame = new Node('HammerBarFrame');
        barFrame.layer = stage.layer;
        barFrame.setPosition(104, -26, 0);
        setSlicedSprite(barFrame, ART_132.ui.barFrame, 376, 36);
        stage.addChild(barFrame);

        const sweetZone = new Node('HammerSweetZone');
        sweetZone.layer = stage.layer;
        sweetZone.setPosition(104, -26, 0);
        setSlicedSprite(sweetZone, ART_132.ui.barFillGold, 102, 22);
        stage.addChild(sweetZone);

        this.hammerCursorNode = new Node('HammerCursor');
        this.hammerCursorNode.layer = stage.layer;
        this.hammerCursorNode.setPosition(104, -26, 0);
        setCustomSprite(this.hammerCursorNode, ART_132.weaponsGear.wpnZhongjian, 36, 36);
        stage.addChild(this.hammerCursorNode);
        this.updateHammerCursor();

        createPillButton(stage, 'BtnStrikeHammer', '落锤锻打！', {
          x: 104,
          y: -96,
          w: 280,
          h: 52,
          fontSize: 19,
          variant: 'cinnabar',
          onClick: () => this.onStrikeHammer(),
        });
      } else {
        const shownMats = sel.mats.slice(0, 4);
        const slotW = 92;
        const slotGap = 8;
        const startX = 104 - ((shownMats.length - 1) * (slotW + slotGap)) / 2;
        shownMats.forEach((m, idx) => {
          const sx = startX + idx * (slotW + slotGap);
          const have = this.matCount(m.t);
          const enough = have >= m.n;
          const slot = new Node(`ForgeMat_${idx}`);
          slot.layer = stage.layer;
          slot.setPosition(sx, -8, 0);
          setSlicedSprite(slot, enough ? ART_132.ui.frameBlue : ART_132.ui.frameGreen, slotW, 92);
          stage.addChild(slot);

          const icon = new Node('Icon');
          icon.layer = slot.layer;
          icon.setPosition(0, 18, 0);
          setCustomSprite(icon, resolveItemSpritePath(m.t), 40, 40);
          slot.addChild(icon);

          createLabelNode(slot, 'Name', this.matName(m.t).slice(0, 5), {
            y: -14,
            w: slotW - 8,
            h: 20,
            fontSize: 12,
            colorHex: PACK_COLORS.INK,
          });
          createLabelNode(slot, 'Num', `${have}/${m.n}`, {
            y: -32,
            w: slotW - 8,
            h: 20,
            fontSize: 12,
            colorHex: enough ? PACK_COLORS.CELADON : PACK_COLORS.CINNABAR,
          });
        });

        const canForge = !s.zuo && unlocked && matsOk && !(owned && !sel.rv4Equip);
        createPillButton(stage, 'BtnCraftForge', owned && !sel.rv4Equip ? '已持有此器' : (unlocked ? '打铁锻造(省矿)' : `需器室Lv.${sel.reqLv}`), {
          x: 28,
          y: -96,
          w: 198,
          h: 48,
          fontSize: 17,
          variant: 'cinnabar',
          enabled: canForge,
          onClick: () => {
            this.hammerActive = true;
            this.hammerCount = 0;
            this.hammerPerfect = 0;
            this.hammerCursor = 0.1;
            this.hammerDir = 1;
            this.render();
          },
        });
        createPillButton(stage, 'BtnEnhance', ws.canEnhance ? `淬炼 +${s.weaponLv + 1}` : '本命淬炼', {
          x: 218,
          y: -96,
          w: 152,
          h: 48,
          fontSize: 16,
          variant: 'celadon',
          enabled: ws.canEnhance,
          onClick: () => {
            this.strikeTimer = 0.65;
            this.notice = engine.forgeWeapon().message;
            this.render();
          },
        });
      }
    }

    const perPage = 9;
    const totalPages = Math.max(1, Math.ceil(list.length / perPage));
    this.page = Math.max(0, Math.min(totalPages - 1, this.page));
    const slice = list.slice(this.page * perPage, this.page * perPage + perPage);

    const catTitle = this.cat === 'equip'
      ? '专属神兵图纸（武器 · 防具 · 饰品）'
      : this.cat === 'soul'
        ? '十方兽魂器谱（猎妖珍材入器）'
        : `${ART_FAM[this.cat].name}图谱 · 一阶至九阶（${ART_FAM[this.cat].lead}）`;
    createLabelNode(this.bodyRoot, 'ForgeGridTitle', catTitle, {
      x: -90,
      y: 44,
      w: 480,
      h: 28,
      fontSize: 17,
      colorHex: PACK_COLORS.INK,
    });
    if (totalPages > 1) {
      createPillButton(this.bodyRoot, 'BtnForgePrev', '上页', {
        x: 190,
        y: 44,
        w: 76,
        h: 34,
        fontSize: 14,
        variant: 'banner',
        enabled: this.page > 0,
        onClick: () => { this.page--; this.render(); },
      });
      createPillButton(this.bodyRoot, 'BtnForgeNext', '下页', {
        x: 274,
        y: 44,
        w: 76,
        h: 34,
        fontSize: 14,
        variant: 'banner',
        enabled: this.page < totalPages - 1,
        onClick: () => { this.page++; this.render(); },
      });
    }

    const colW = 206;
    const rowH = 124;
    const gapX = 12;
    const gapY = 12;
    slice.forEach((rec, idx) => {
      const col = idx % 3;
      const row = Math.floor(idx / 3);
      const cx = (col - 1) * (colW + gapX);
      const cy = -44 - row * (rowH + gapY);
      const isSelected = rec.recipeId === this.selectedRecipeId;
      const unlocked = s.forge >= rec.reqLv && s.mastery.forgeLv >= (rec.reqM || 1);
      const owned = this.isOwned(rec);
      const matsOk = rec.mats.every(m => this.matCount(m.t) >= m.n);
      const seg = Math.max(0, Math.min(8, (rec.seg ?? rec.outLv ?? rec.tier ?? 1) - 1));

      const card = new Node(`ForgeCard_${rec.recipeId}`);
      card.layer = this.bodyRoot!.layer;
      card.setPosition(cx, cy, 0);
      const framePath = isSelected ? ART_132.ui.frameGold : getTierFrameSprite(seg + 1);
      setSlicedSprite(card, framePath, colW, rowH, unlocked ? '#FFFFFF' : '#DCD5C8', unlocked ? 255 : 220);
      card.addComponent(Button);
      card.on(Button.EventType.CLICK, () => {
        GuqinAudio.playWoodblock();
        this.selectedRecipeId = rec.recipeId;
        this.render();
      });
      InkMotion.bindPressScale(card);
      this.bodyRoot!.addChild(card);

      const iconNode = new Node('Icon');
      iconNode.layer = card.layer;
      iconNode.setPosition(-60, 12, 0);
      setCustomSprite(iconNode, resolveItemSpritePath(rec.out === 'weapon' || rec.out === 'art' ? rec.recipeId : rec.out), 54, 54);
      card.addChild(iconNode);

      createLabelNode(card, 'Tier', TIER_CN[seg], {
        x: 34,
        y: 36,
        w: 110,
        h: 22,
        fontSize: 13,
        colorHex: getTierBadgeColor(seg + 1),
      });
      createLabelNode(card, 'Name', rec.name, {
        x: 34,
        y: 10,
        w: 118,
        h: 26,
        fontSize: 15,
        colorHex: PACK_COLORS.INK,
      });
      const statusText = owned
        ? '已铸成'
        : !unlocked
          ? `器室Lv.${rec.reqLv}解锁`
          : matsOk
            ? '材料齐备 · 可铸'
            : '矿材尚缺';
      createLabelNode(card, 'Status', statusText, {
        x: 0,
        y: -38,
        w: colW - 18,
        h: 24,
        fontSize: 12,
        colorHex: owned ? PACK_COLORS.CELADON : (!unlocked ? PACK_COLORS.INK_SUB : (matsOk ? PACK_COLORS.CELADON : PACK_COLORS.CINNABAR)),
      });
    });
  }
}
