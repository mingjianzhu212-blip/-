import { _decorator, Button, Color, Component, Label, Node, UITransform } from 'cc';
import {
  DAN_BY_ID,
  DAN_FAM,
  DAN_FAMS,
  DAN_IDS,
  DAN_SEG_NAME,
  DanFamily,
  ITEMS,
  MAT_COUNTERS,
  RECIPES,
  RV4_DAN_LIST,
  danEffectText,
} from '../data/ItemData';
import type { RecipeDefinition } from '../data/EquipmentData';
import { InventorySystem } from '../core/InventorySystem';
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

type AlchemyCat = DanFamily | 'rv4';

const ALCHEMY_CATS: ReadonlyArray<{ id: AlchemyCat; label: string }> = [
  { id: 'po', label: '破境丹' },
  { id: 'jl', label: '聚灵丹' },
  { id: 'ct', label: '淬体丹' },
  { id: 'fc', label: '丰产丹' },
  { id: 'rv4', label: '异兽秘丹' },
];

const TIER_CN = ['一阶', '二阶', '三阶', '四阶', '五阶', '六阶', '七阶', '八阶', '九阶'];

/**
 * 丹房独立可视化子页面（全部采用新版 132 资产九宫格底框与水墨丹药/丹炉贴图，严禁 Graphics 画框）。
 */
@ccclass('AlchemySubView')
export class AlchemySubView extends Component {
  private static active: AlchemySubView | null = null;

  private cat: AlchemyCat = 'po';
  private selectedRecipeId = 'dan1';
  private page = 0;
  private notice = '';
  private built = false;
  private fireTime = 0;
  private pulseTimer = 0;

  private miniActive = false;
  private miniTimer = 0;
  private miniHeat = 0.5;
  private miniVel = 0;
  private miniGoodTime = 0;
  private miniCursorNode: Node | null = null;
  private miniStatusLabel: Label | null = null;

  private titleLabel: Label | null = null;
  private subLabel: Label | null = null;
  private noticeLabel: Label | null = null;
  private bodyRoot: Node | null = null;
  private furnaceNode: Node | null = null;

  public static open(parentNode: Node): void {
    if (typeof UITransform !== 'function') return;
    if (!this.active || !this.active.isValid) {
      const host = new Node('AlchemySubViewHost');
      host.layer = parentNode.layer;
      parentNode.addChild(host);
      this.active = host.addComponent(AlchemySubView);
    }
    const inst = this.active;
    inst.node.active = true;
    setSubOverlayOpen('alchemy', true);
    (inst.node as unknown as { setSiblingIndex?: (i: number) => void }).setSiblingIndex?.(
      Math.max(0, (inst.node.parent?.children.length ?? 1) - 1),
    );
    inst.notice = '';
    inst.buildOnce();
    inst.render();
    InkMotion.fadeIn(inst.node, 0.18);
  }

  public close(): void {
    setSubOverlayOpen('alchemy', false);
    this.node.active = false;
  }

  private buildOnce(): void {
    if (this.built) return;
    this.built = true;
    const shell = buildSubPageShell(this.node, '清虚丹房 · 炼丹炉', '', () => this.close(), ART_132.scenes.danfang);
    this.titleLabel = shell.titleLabel;
    this.subLabel = shell.subLabel;
    this.noticeLabel = shell.noticeLabel;
    this.bodyRoot = shell.bodyRoot;
  }

  update(dt: number): void {
    if (!this.node.active) return;
    this.fireTime += dt;
    if (this.pulseTimer > 0) this.pulseTimer = Math.max(0, this.pulseTimer - dt);
    if (this.furnaceNode?.isValid) {
      const shake = this.pulseTimer > 0 ? Math.sin(this.fireTime * 42) * 3.5 * this.pulseTimer : 0;
      this.furnaceNode.setPosition(-196 + shake, 260 + Math.sin(this.fireTime * 2.2) * 2.5, 0);
    }

    if (this.miniActive) {
      const step = Math.min(dt, 0.05);
      this.miniTimer += step;
      this.miniVel -= 0.72 * step;
      this.miniHeat = Math.max(0.02, Math.min(0.98, this.miniHeat + this.miniVel * step + Math.sin(this.fireTime * 5.2) * 0.04 * step));
      if (this.miniHeat <= 0.02 || this.miniHeat >= 0.98) this.miniVel *= -0.25;
      const inSweet = this.miniHeat >= 0.38 && this.miniHeat <= 0.72;
      if (inSweet) this.miniGoodTime += step;
      this.updateMiniCursor();
      if (this.miniTimer >= 3.8) {
        this.finishFireMiniGame();
      }
    }
  }

  private updateMiniCursor(): void {
    if (this.miniCursorNode?.isValid) {
      const x = 104 - 180 + 360 * this.miniHeat;
      this.miniCursorNode.setPosition(x, -26, 0);
    }
    if (this.miniStatusLabel?.isValid) {
      const pct = Math.min(100, Math.round((this.miniGoodTime / 3.8) * 100));
      const left = Math.max(0, 3.8 - this.miniTimer).toFixed(1);
      this.miniStatusLabel.string = `控火中 ${left}s · 丹纹凝成 ${pct}%（≥65% 出双丹！）`;
    }
  }

  private finishFireMiniGame(): void {
    this.miniActive = false;
    const engine = GameApp.instance?.engine;
    if (!engine) return;
    const score = this.miniGoodTime / 3.8;
    this.pulseTimer = 0.9;
    const r = engine.craftItem('alchemy', this.selectedRecipeId);
    if (r.ok && score >= 0.65) {
      const rec = RECIPES[this.selectedRecipeId];
      if (rec) {
        InventorySystem.add(engine.state, rec.out, ITEMS[rec.out]?.n || rec.name, 1);
        engine.bus.emit('state:changed', engine.state);
      }
      GuqinAudio.playBell(true);
      this.notice = `【极品控火 · 双丹出炉！】丹纹凝成 ${Math.round(score * 100)}%，额外多成 1 枚【${ITEMS[RECIPES[this.selectedRecipeId]?.out]?.n ?? '灵丹'}】！`;
    } else {
      if (r.gold) GuqinAudio.playBell(false);
      this.notice = `控火完成（丹纹 ${Math.round(score * 100)}%）· ${r.message}`;
    }
    this.render();
  }

  private recipesForCat(cat: AlchemyCat): RecipeDefinition[] {
    if (cat === 'rv4') {
      return RV4_DAN_LIST
        .map(d => RECIPES[d.id])
        .filter((r): r is RecipeDefinition => !!r);
    }
    const ids = DAN_IDS[cat] || [];
    return ids
      .map(id => RECIPES[id])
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

  private render(): void {
    const engine = GameApp.instance?.engine;
    if (!engine || !this.bodyRoot) return;
    const s = engine.state;
    const ws = engine.getWorkshopView('alchemy');
    const list = this.recipesForCat(this.cat);
    if (!list.some(r => r.recipeId === this.selectedRecipeId) && list.length > 0) {
      this.selectedRecipeId = list[0].recipeId;
    }
    const sel = list.find(r => r.recipeId === this.selectedRecipeId) ?? list[0];

    if (this.titleLabel) this.titleLabel.string = `清虚丹房 Lv.${s.dan} · 丹道 ${s.mastery.alchemyLv} 阶`;
    if (this.subLabel) {
      this.subLabel.string = `灵石 ${Math.floor(s.stone)}  ·  青灵草 ${Math.floor(s.herb)}  ·  百年灵草 ${Math.floor(s.herb100)}  ·  万年灵草 ${Math.floor(s.herb10000)}`;
    }
    if (this.noticeLabel) {
      this.noticeLabel.string = this.notice || (sel ? `【${sel.name}】${sel.note || ''}` : '择一丹方投入药材，引火开炉');
    }

    clearChildren(this.bodyRoot);
    this.furnaceNode = null;
    this.miniCursorNode = null;
    this.miniStatusLabel = null;

    // 1. 顶部 5 大丹药分类标签（ui_btn_celadon / ui_banner_scroll）
    ALCHEMY_CATS.forEach((c, idx) => {
      const tx = -256 + idx * 128;
      const active = c.id === this.cat;
      createPillButton(this.bodyRoot!, `Cat_${c.id}`, c.label, {
        x: tx,
        y: 406,
        w: 120,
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

    // 2. 上半区：丹房实景舞台（铺设 bg_07_danfang 丹房实景 + 青铜丹鼎 + 丹方/材料槽）
    const stage = new Node('AlchemyFurnaceStage');
    stage.layer = this.bodyRoot.layer;
    stage.setPosition(0, 224, 0);
    setSlicedSprite(stage, ART_132.ui.cardPaper, 646, 300);
    this.bodyRoot.addChild(stage);

    const danBg = new Node('DanStageSceneBg');
    danBg.layer = stage.layer;
    danBg.setPosition(-196, 34, 0);
    setCustomSprite(danBg, ART_132.scenes.danfang, 196, 178, '#FFFFFF', 220);
    stage.addChild(danBg);

    const danFrame = new Node('DanStageRing');
    danFrame.layer = stage.layer;
    danFrame.setPosition(-196, 34, 0);
    setSlicedSprite(danFrame, ART_132.ui.frameGold, 166, 166);
    stage.addChild(danFrame);

    this.furnaceNode = new Node('FurnaceSprite');
    this.furnaceNode.layer = this.bodyRoot.layer;
    this.furnaceNode.setPosition(-196, 260, 0);
    setCustomSprite(this.furnaceNode, ART_132.ui.furnaceAlchemyBig, 152, 152);
    const fireNode = new Node('FurnaceFireVfx');
    fireNode.layer = this.furnaceNode.layer;
    fireNode.setPosition(0, -46, 0);
    setCustomSprite(fireNode, ART_132.vfx.furnaceFire, 96, 96, '#FFFFFF', 220);
    this.furnaceNode.addChild(fireNode);
    this.bodyRoot.addChild(this.furnaceNode);

    if (sel) {
      const pillPreview = new Node('SelectedPillPreview');
      pillPreview.layer = this.bodyRoot.layer;
      pillPreview.setPosition(-196, 336, 0);
      setCustomSprite(pillPreview, resolveItemSpritePath(sel.out), 54, 54);
      this.bodyRoot.addChild(pillPreview);
    }

    const ownedPill = sel ? InventorySystem.count(s, sel.out) : 0;
    const segIdx = Math.max(0, Math.min(8, (sel?.seg ?? 1) - 1));
    const tierTag = `${TIER_CN[segIdx]} · ${DAN_SEG_NAME[segIdx] ?? '炼气'}`;
    createLabelNode(stage, 'FurnaceTag', `丹房 Lv.${s.dan}`, {
      x: -196,
      y: -58,
      w: 150,
      h: 24,
      fontSize: 15,
      colorHex: PACK_COLORS.GOLD,
    });
    createPillButton(stage, 'BtnUpgradeDan', ws.upgradeText, {
      x: -196,
      y: -102,
      w: 184,
      h: 40,
      fontSize: 14,
      variant: 'celadon',
      enabled: ws.canUpgrade,
      onClick: () => {
        this.notice = engine.upgradeBuilding('dan').message;
        this.render();
      },
    });

    if (sel) {
      const unlocked = s.dan >= sel.reqLv && s.mastery.alchemyLv >= (sel.reqM || 1);
      const matsOk = sel.mats.every(m => this.matCount(m.t) >= m.n);
      const ratePct = Math.round(Math.min(0.95, sel.rate + s.dan * 0.02 + (s.mastery.alchemyLv - 1) * 0.01) * 100);
      const danDef = DAN_BY_ID[sel.out];
      const effectDesc = danDef ? danEffectText(danDef) : (sel.note || '');
      const shortFx = effectDesc.length > 26 ? `${effectDesc.slice(0, 26)}…` : effectDesc;

      createLabelNode(stage, 'SelTitle', `${sel.name}  [${tierTag}]`, {
        x: 104,
        y: 114,
        w: 396,
        h: 32,
        fontSize: 21,
        colorHex: PACK_COLORS.INK,
      });
      createLabelNode(stage, 'SelMeta', `丹方：${unlocked ? '已通晓' : `需丹房Lv.${sel.reqLv}/丹道${sel.reqM || 1}阶`} · 成丹 ${ratePct}% · 存 ${ownedPill}`, {
        x: 104,
        y: 84,
        w: 404,
        h: 24,
        fontSize: 14,
        colorHex: unlocked ? PACK_COLORS.CELADON : PACK_COLORS.CINNABAR,
      });
      createLabelNode(stage, 'SelEffect', shortFx, {
        x: 104,
        y: 56,
        w: 396,
        h: 24,
        fontSize: 14,
        colorHex: PACK_COLORS.INK_SUB,
      });

      if (this.miniActive) {
        this.miniStatusLabel = createLabelNode(stage, 'MiniFireStatus', '连续点击「鼓风催火」把游标稳在丹火区！', {
          x: 104,
          y: 10,
          w: 396,
          h: 26,
          fontSize: 15,
          colorHex: PACK_COLORS.CINNABAR,
        });
        const barFrame = new Node('MiniHeatBarFrame');
        barFrame.layer = stage.layer;
        barFrame.setPosition(104, -26, 0);
        setSlicedSprite(barFrame, ART_132.ui.barFrame, 376, 36);
        stage.addChild(barFrame);

        const sweetZone = new Node('SweetZoneMarker');
        sweetZone.layer = stage.layer;
        sweetZone.setPosition(104 + 360 * 0.05, -26, 0);
        setSlicedSprite(sweetZone, ART_132.ui.barFillCeladon, 122, 22);
        stage.addChild(sweetZone);

        this.miniCursorNode = new Node('MiniFireCursor');
        this.miniCursorNode.layer = stage.layer;
        this.miniCursorNode.setPosition(104, -26, 0);
        setCustomSprite(this.miniCursorNode, ART_132.vfx.furnaceFire, 42, 42);
        stage.addChild(this.miniCursorNode);
        this.updateMiniCursor();

        createPillButton(stage, 'BtnFanFire', '鼓风催火（连点稳温！）', {
          x: 104,
          y: -96,
          w: 310,
          h: 52,
          fontSize: 19,
          variant: 'cinnabar',
          onClick: () => {
            this.miniVel = Math.min(0.62, this.miniVel + 0.42);
            this.pulseTimer = 0.25;
          },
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
          const slot = new Node(`MatSlot_${idx}`);
          slot.layer = stage.layer;
          slot.setPosition(sx, -8, 0);
          setSlicedSprite(slot, enough ? ART_132.ui.frameBlue : ART_132.ui.frameGreen, slotW, 92);
          stage.addChild(slot);

          const icon = new Node('MatIcon');
          icon.layer = slot.layer;
          icon.setPosition(0, 18, 0);
          setCustomSprite(icon, resolveItemSpritePath(m.t), 40, 40);
          slot.addChild(icon);

          createLabelNode(slot, 'MatName', this.matName(m.t).slice(0, 5), {
            y: -14,
            w: slotW - 8,
            h: 20,
            fontSize: 12,
            colorHex: PACK_COLORS.INK,
          });
          createLabelNode(slot, 'MatNum', `${have}/${m.n}`, {
            y: -32,
            w: slotW - 8,
            h: 20,
            fontSize: 12,
            colorHex: enough ? PACK_COLORS.CELADON : PACK_COLORS.CINNABAR,
          });
        });

        createPillButton(stage, 'BtnCraftDan', unlocked ? '控火炼丹(双倍)' : `需丹房Lv.${sel.reqLv}`, {
          x: 28,
          y: -96,
          w: 198,
          h: 48,
          fontSize: 17,
          variant: 'cinnabar',
          enabled: !s.zuo && unlocked && matsOk,
          onClick: () => {
            this.miniActive = true;
            this.miniTimer = 0;
            this.miniHeat = 0.54;
            this.miniVel = 0.1;
            this.miniGoodTime = 0;
            this.render();
          },
        });
        createPillButton(stage, 'BtnEatDan', ownedPill > 0 ? `服食 (${ownedPill})` : '暂无成品', {
          x: 218,
          y: -96,
          w: 152,
          h: 48,
          fontSize: 17,
          variant: 'celadon',
          enabled: !s.zuo && ownedPill > 0,
          onClick: () => {
            const r = engine.eatDan(sel.out);
            this.notice = r.message;
            this.render();
          },
        });
      }
    }

    // 3. 下半区：一阶～九阶丹方图鉴网格（ui_frame_* 九宫格边框 + 真实水墨丹药）
    const perPage = 9;
    const totalPages = Math.max(1, Math.ceil(list.length / perPage));
    this.page = Math.max(0, Math.min(totalPages - 1, this.page));
    const slice = list.slice(this.page * perPage, this.page * perPage + perPage);

    const catTitle = this.cat === 'rv4' ? '异兽秘丹谱（需对应妖兽专属炼材）' : `${DAN_FAM[this.cat].name}族丹方谱 · 一阶至九阶`;
    createLabelNode(this.bodyRoot, 'GridTitle', catTitle, {
      x: -110,
      y: 44,
      w: 440,
      h: 28,
      fontSize: 17,
      colorHex: PACK_COLORS.INK,
    });
    if (totalPages > 1) {
      createPillButton(this.bodyRoot, 'BtnPrevPage', '上页', {
        x: 190,
        y: 44,
        w: 76,
        h: 34,
        fontSize: 14,
        variant: 'banner',
        enabled: this.page > 0,
        onClick: () => { this.page--; this.render(); },
      });
      createPillButton(this.bodyRoot, 'BtnNextPage', '下页', {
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
      const unlocked = s.dan >= rec.reqLv && s.mastery.alchemyLv >= (rec.reqM || 1);
      const matsOk = rec.mats.every(m => this.matCount(m.t) >= m.n);
      const seg = Math.max(0, Math.min(8, (rec.seg ?? 1) - 1));

      const card = new Node(`DanCard_${rec.recipeId}`);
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
      setCustomSprite(iconNode, resolveItemSpritePath(rec.out), 54, 54);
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
      const statusText = !unlocked
        ? `丹房Lv.${rec.reqLv}解锁`
        : matsOk
          ? '材料齐备 · 可炼'
          : '材料尚缺';
      createLabelNode(card, 'Status', statusText, {
        x: 0,
        y: -38,
        w: colW - 18,
        h: 24,
        fontSize: 12,
        colorHex: !unlocked ? PACK_COLORS.INK_SUB : (matsOk ? PACK_COLORS.CELADON : PACK_COLORS.CINNABAR),
      });
    });
  }
}
