import { _decorator, Button, Color, Component, Graphics, Label, Node, UITransform } from 'cc';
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
import { ART_MANIFEST, THEME_COLORS } from '../data/ThemeTokens';
import { InventorySystem } from '../core/InventorySystem';
import { GameApp } from './GameApp';
import { GuqinAudio } from './GuqinAudio';
import { InkMotion } from './InkMotion';
import {
  ITEM_ART,
  buildSubPageShell,
  clearChildren,
  createLabelNode,
  createPillButton,
  drawCardBox,
  getTierColors,
  resolveItemSpritePath,
  setCustomSprite,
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
 * 丹房独立可视化子页面：
 * - 上半区：可视化炼丹炉鼎舞台（丹炉图标 + 动态丹火光环 + 选中丹药成品预览 + 丹方/材料图形化槽位 + 开炉炼丹/服食）
 * - 下半区：四族九阶（一阶～九阶）与异兽秘丹分类图鉴卡片（带品阶、图标、锁定/解锁状态），支持点击切换丹方与升级丹房。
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

  // 控火炼丹小游戏实时状态
  private miniActive = false;
  private miniTimer = 0;
  private miniHeat = 0.5;      // 0..1 炉温
  private miniVel = 0;
  private miniGoodTime = 0;    // 处于黄金丹纹区(0.40..0.72)的累计时长
  private miniBarGfx: Graphics | null = null;
  private miniStatusLabel: Label | null = null;

  private titleLabel: Label | null = null;
  private subLabel: Label | null = null;
  private noticeLabel: Label | null = null;
  private bodyRoot: Node | null = null;
  private furnaceFxGfx: Graphics | null = null;
  private furnaceNode: Node | null = null;

  public static open(parentNode: Node): void {
    if (typeof UITransform !== 'function' || typeof Graphics !== 'function') return;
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
    const shell = buildSubPageShell(this.node, '清虚丹房 · 炼丹炉', '', () => this.close());
    this.titleLabel = shell.titleLabel;
    this.subLabel = shell.subLabel;
    this.noticeLabel = shell.noticeLabel;
    this.bodyRoot = shell.bodyRoot;
  }

  update(dt: number): void {
    if (!this.node.active || !this.furnaceFxGfx?.isValid) return;
    this.fireTime += dt;
    if (this.pulseTimer > 0) this.pulseTimer = Math.max(0, this.pulseTimer - dt);
    const boost = this.pulseTimer > 0 ? 1 + this.pulseTimer * 1.4 : 1;
    const g = this.furnaceFxGfx;
    g.clear();
    // 深墨八卦丹台底盘，衬托手绘水墨白玉丹鼎与丹药发光对比
    g.fillColor = new Color(36, 31, 27, 232);
    g.circle(0, -6, 74);
    g.fill();
    g.strokeColor = new Color(208, 174, 108, 225);
    g.lineWidth = 2.0;
    g.circle(0, -6, 74);
    g.stroke();
    const r1 = (56 + Math.sin(this.fireTime * 3.2) * 4) * boost;
    const r2 = (34 + Math.cos(this.fireTime * 4.5) * 3) * boost;
    // 丹火青金外晕
    g.fillColor = this.pulseTimer > 0 ? new Color(238, 162, 54, 92) : new Color(56, 168, 156, 56);
    g.circle(0, -6, r1);
    g.fill();
    g.strokeColor = this.pulseTimer > 0 ? new Color(246, 192, 86, 235) : new Color(198, 164, 104, 165);
    g.lineWidth = this.pulseTimer > 0 ? 2.4 : 1.4;
    g.circle(0, -6, r1);
    g.stroke();
    // 内圈三昧丹火
    g.fillColor = new Color(234, 122, 48, this.pulseTimer > 0 ? 145 : 78);
    g.circle(0, -24, r2 * 0.72);
    g.fill();
    if (this.furnaceNode?.isValid) {
      const shake = this.pulseTimer > 0 ? Math.sin(this.fireTime * 42) * 3.5 * this.pulseTimer : 0;
      this.furnaceNode.setPosition(-212 + shake, 260 + Math.sin(this.fireTime * 2.2) * 2.5, 0);
    }

    // 控火炼丹小游戏 60fps 物理循环
    if (this.miniActive) {
      const step = Math.min(dt, 0.05);
      this.miniTimer += step;
      // 炉温自然下降 + 药性微幅扰动
      this.miniVel -= 0.72 * step;
      this.miniHeat = Math.max(0.02, Math.min(0.98, this.miniHeat + this.miniVel * step + Math.sin(this.fireTime * 5.2) * 0.04 * step));
      if (this.miniHeat <= 0.02 || this.miniHeat >= 0.98) this.miniVel *= -0.25;
      const inSweet = this.miniHeat >= 0.38 && this.miniHeat <= 0.72;
      if (inSweet) this.miniGoodTime += step;
      this.drawMiniHeatBar(inSweet);
      if (this.miniTimer >= 3.8) {
        this.finishFireMiniGame();
      }
    }
  }

  private drawMiniHeatBar(inSweet: boolean): void {
    const g = this.miniBarGfx;
    if (!g?.isValid) return;
    const w = 390;
    const h = 24;
    g.clear();
    // 底槽
    g.fillColor = new Color(56, 46, 38, 230);
    g.roundRect(-w / 2, -h / 2, w, h, 12);
    g.fill();
    // 黄金丹纹区 (0.38..0.72)
    const sx = -w / 2 + w * 0.38;
    const sw = w * (0.72 - 0.38);
    g.fillColor = inSweet ? new Color(235, 186, 72, 235) : new Color(196, 152, 68, 175);
    g.roundRect(sx, -h / 2 + 2, sw, h - 4, 8);
    g.fill();
    // 当前炉温游标
    const px = -w / 2 + w * this.miniHeat;
    g.fillColor = inSweet ? new Color(255, 250, 230, 255) : new Color(224, 72, 58, 255);
    g.roundRect(px - 6, -h / 2 - 4, 12, h + 8, 5);
    g.fill();
    if (this.miniStatusLabel?.isValid) {
      const pct = Math.min(100, Math.round((this.miniGoodTime / 3.8) * 100));
      const left = Math.max(0, 3.8 - this.miniTimer).toFixed(1);
      this.miniStatusLabel.string = `控火中 ${left}s · 丹纹凝成 ${pct}%（≥65% 必出极品双丹！）`;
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
      // 手操控火大成：额外赠送 1 枚极品同款丹药！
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
    this.furnaceFxGfx = null;
    this.furnaceNode = null;

    // 1. 顶部 5 大丹药分类标签（破境 / 聚灵 / 淬体 / 丰产 / 异兽秘丹）
    ALCHEMY_CATS.forEach((c, idx) => {
      const tx = -264 + idx * 132;
      const active = c.id === this.cat;
      createPillButton(this.bodyRoot!, `Cat_${c.id}`, c.label, {
        x: tx,
        y: 406,
        w: 122,
        h: 40,
        fontSize: 17,
        fillHex: active ? '#2B6E6E' : '#F6F0E2',
        borderHex: active ? '#D6B06C' : '#D0BEA0',
        textHex: active ? '#FAF6EC' : THEME_COLORS.INK_PRIMARY,
        onClick: () => {
          GuqinAudio.playGuqin(idx);
          this.cat = c.id;
          this.page = 0;
          const nextList = this.recipesForCat(c.id);
          if (nextList[0]) this.selectedRecipeId = nextList[0].recipeId;
          this.render();
        },
      });
    });

    // 2. 上半区：可视化炼丹炉舞台（左：八卦丹炉+动态丹火；右：丹方信息、成功率、材料槽位、炼丹/服食/升房按钮）
    const stage = new Node('AlchemyFurnaceStage');
    stage.layer = this.bodyRoot.layer;
    stage.addComponent(UITransform).setContentSize(674, 304);
    stage.setPosition(0, 224, 0);
    drawCardBox(stage.addComponent(Graphics), 674, 304, {
      radius: 16,
      fillHex: '#F9F3E4',
      fillAlpha: 245,
      borderHex: '#C6A468',
      borderAlpha: 215,
      lineWidth: 1.8,
    });
    this.bodyRoot.addChild(stage);

    // 丹炉动态光环
    const fxNode = new Node('FurnaceFx');
    fxNode.layer = stage.layer;
    fxNode.addComponent(UITransform).setContentSize(150, 150);
    fxNode.setPosition(-212, 48, 0);
    this.furnaceFxGfx = fxNode.addComponent(Graphics);
    stage.addChild(fxNode);

    // 丹炉本体使用真正的手绘水墨三足青铜丹鼎（danlu.png），炉口上方悬浮当前选中丹药的真实水墨丹丸！
    this.furnaceNode = new Node('FurnaceSprite');
    this.furnaceNode.layer = this.bodyRoot.layer;
    this.furnaceNode.setPosition(-212, 260, 0);
    setCustomSprite(this.furnaceNode, ITEM_ART.danlu, 126, 126);
    this.bodyRoot.addChild(this.furnaceNode);

    if (sel) {
      const pillPreview = new Node('SelectedPillPreview');
      pillPreview.layer = this.bodyRoot.layer;
      pillPreview.setPosition(-212, 336, 0);
      setCustomSprite(pillPreview, resolveItemSpritePath(sel.out), 58, 58);
      this.bodyRoot.addChild(pillPreview);
    }

    const ownedPill = sel ? InventorySystem.count(s, sel.out) : 0;
    const segIdx = Math.max(0, Math.min(8, (sel?.seg ?? 1) - 1));
    const tierTag = `${TIER_CN[segIdx]} · ${DAN_SEG_NAME[segIdx] ?? '炼气'}`;
    createLabelNode(stage, 'FurnaceTag', `丹房 Lv.${s.dan}`, {
      x: -212,
      y: -36,
      w: 150,
      h: 26,
      fontSize: 16,
      colorHex: THEME_COLORS.GOLD,
    });
    createPillButton(stage, 'BtnUpgradeDan', ws.upgradeText, {
      x: -212,
      y: -86,
      w: 184,
      h: 40,
      fontSize: 15,
      fillHex: '#8C5E1F',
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

      createLabelNode(stage, 'SelTitle', `${sel.name}  [${tierTag}]`, {
        x: 108,
        y: 118,
        w: 410,
        h: 32,
        fontSize: 22,
        colorHex: THEME_COLORS.INK_PRIMARY,
      });
      createLabelNode(stage, 'SelMeta', `丹方：${unlocked ? '已通晓' : `需丹房Lv.${sel.reqLv}/丹道${sel.reqM || 1}阶`}  ·  成丹率 ${ratePct}%  ·  袋存 ${ownedPill}`, {
        x: 108,
        y: 86,
        w: 416,
        h: 24,
        fontSize: 15,
        colorHex: unlocked ? THEME_COLORS.JADE : THEME_COLORS.CINNABAR,
      });
      const shortFx = effectDesc.length > 26 ? `${effectDesc.slice(0, 26)}…` : effectDesc;
      createLabelNode(stage, 'SelEffect', shortFx, {
        x: 108,
        y: 58,
        w: 400,
        h: 24,
        fontSize: 14,
        colorHex: THEME_COLORS.INK_SECONDARY,
      });

      // 控火炼丹小游戏态 vs 常规选方态
      this.miniBarGfx = null;
      this.miniStatusLabel = null;
      if (this.miniActive) {
        this.miniStatusLabel = createLabelNode(stage, 'MiniFireStatus', '连续点击「鼓风催火」把游标稳在黄金丹纹区！', {
          x: 108,
          y: 8,
          w: 410,
          h: 26,
          fontSize: 15,
          colorHex: THEME_COLORS.CINNABAR,
        });
        const barNode = new Node('MiniHeatBar');
        barNode.layer = stage.layer;
        barNode.addComponent(UITransform).setContentSize(390, 28);
        barNode.setPosition(108, -28, 0);
        this.miniBarGfx = barNode.addComponent(Graphics);
        stage.addChild(barNode);
        this.drawMiniHeatBar(true);

        createPillButton(stage, 'BtnFanFire', '鼓风催火（连点稳温！）', {
          x: 108,
          y: -96,
          w: 320,
          h: 52,
          fontSize: 20,
          fillHex: '#C43B2E',
          borderHex: '#F2C872',
          onClick: () => {
            this.miniVel = Math.min(0.62, this.miniVel + 0.42);
            this.pulseTimer = 0.25;
          },
        });
      } else {
        // 图形化材料槽位（每个材料一块独立小卡片：图标 + 名称 + 拥有/需求）
        const shownMats = sel.mats.slice(0, 4);
        const slotW = 96;
        const slotGap = 8;
        const startX = 108 - ((shownMats.length - 1) * (slotW + slotGap)) / 2;
        shownMats.forEach((m, idx) => {
          const sx = startX + idx * (slotW + slotGap);
          const have = this.matCount(m.t);
          const enough = have >= m.n;
          const slot = new Node(`MatSlot_${idx}`);
          slot.layer = stage.layer;
          slot.addComponent(UITransform).setContentSize(slotW, 92);
          slot.setPosition(sx, -8, 0);
          drawCardBox(slot.addComponent(Graphics), slotW, 92, {
            radius: 10,
            fillHex: enough ? '#FFFDF7' : '#FDF3EF',
            borderHex: enough ? '#B9D0C8' : '#D99E96',
          });
          stage.addChild(slot);

          const icon = new Node('MatIcon');
          icon.layer = slot.layer;
          icon.setPosition(0, 18, 0);
          setCustomSprite(icon, resolveItemSpritePath(m.t), 40, 40);
          slot.addChild(icon);

          createLabelNode(slot, 'MatName', this.matName(m.t).slice(0, 5), {
            y: -14,
            w: slotW - 6,
            h: 20,
            fontSize: 13,
            colorHex: THEME_COLORS.INK_PRIMARY,
          });
          createLabelNode(slot, 'MatNum', `${have}/${m.n}`, {
            y: -33,
            w: slotW - 6,
            h: 20,
            fontSize: 13,
            colorHex: enough ? THEME_COLORS.JADE : THEME_COLORS.CINNABAR,
          });
        });

        // 手操控火炼丹（可出双丹）+ 服食灵丹 双主按钮
        createPillButton(stage, 'BtnCraftDan', unlocked ? '控火炼丹(双倍)' : `需丹房Lv.${sel.reqLv}`, {
          x: 34,
          y: -96,
          w: 202,
          h: 48,
          fontSize: 18,
          fillHex: '#A62D26',
          borderHex: '#DFB66E',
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
          x: 224,
          y: -96,
          w: 148,
          h: 48,
          fontSize: 18,
          fillHex: '#2B6E6E',
          borderHex: '#C6A468',
          enabled: !s.zuo && ownedPill > 0,
          onClick: () => {
            const r = engine.eatDan(sel.out);
            this.notice = r.message;
            this.render();
          },
        });
      }
    }

    // 3. 下半区：一阶～九阶丹方图鉴网格（3×3 共 9 格，支持翻页浏览异兽秘丹）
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
      fontSize: 18,
      colorHex: THEME_COLORS.INK_PRIMARY,
    });
    if (totalPages > 1) {
      createPillButton(this.bodyRoot, 'BtnPrevPage', '上页', {
        x: 198,
        y: 44,
        w: 76,
        h: 32,
        fontSize: 15,
        fillHex: '#F3EBD8',
        borderHex: '#C6A468',
        textHex: THEME_COLORS.INK_PRIMARY,
        enabled: this.page > 0,
        onClick: () => { this.page--; this.render(); },
      });
      createPillButton(this.bodyRoot, 'BtnNextPage', '下页', {
        x: 286,
        y: 44,
        w: 76,
        h: 32,
        fontSize: 15,
        fillHex: '#F3EBD8',
        borderHex: '#C6A468',
        textHex: THEME_COLORS.INK_PRIMARY,
        enabled: this.page < totalPages - 1,
        onClick: () => { this.page++; this.render(); },
      });
    }

    const colW = 214;
    const rowH = 128;
    const gapX = 14;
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

      const tc = getTierColors(seg + 1);
      const card = new Node(`DanCard_${rec.recipeId}`);
      card.layer = this.bodyRoot!.layer;
      card.addComponent(UITransform).setContentSize(colW, rowH);
      card.setPosition(cx, cy, 0);
      drawCardBox(card.addComponent(Graphics), colW, rowH, {
        radius: 13,
        fillHex: isSelected ? '#FBF0D9' : (unlocked ? tc.tint : '#F1EDE4'),
        borderHex: isSelected ? '#A62D26' : (unlocked ? tc.border : '#CFC3AE'),
        lineWidth: isSelected ? 2.4 : 1.4,
      });
      card.addComponent(Button);
      card.on(Button.EventType.CLICK, () => {
        GuqinAudio.playWoodblock();
        this.selectedRecipeId = rec.recipeId;
        this.render();
      });
      InkMotion.bindPressScale(card);
      this.bodyRoot!.addChild(card);

      // 水墨丹药圆形玉座 + 真实手绘水墨丹药图
      const ped = new Node('PillPedestal');
      ped.layer = card.layer;
      ped.addComponent(UITransform).setContentSize(64, 64);
      ped.setPosition(-64, 14, 0);
      const pg = ped.addComponent(Graphics);
      pg.fillColor = new Color(255, 252, 245, 240);
      pg.circle(0, 0, 30);
      pg.fill();
      pg.strokeColor = new Color().fromHEX(tc.border);
      pg.lineWidth = 1.4;
      pg.circle(0, 0, 30);
      pg.stroke();
      card.addChild(ped);

      const iconNode = new Node('Icon');
      iconNode.layer = card.layer;
      iconNode.setPosition(-64, 14, 0);
      setCustomSprite(iconNode, resolveItemSpritePath(rec.out), 52, 52);
      card.addChild(iconNode);

      createLabelNode(card, 'Tier', TIER_CN[seg], {
        x: 34,
        y: 38,
        w: 112,
        h: 22,
        fontSize: 13,
        colorHex: tc.badge,
      });
      createLabelNode(card, 'Name', rec.name, {
        x: 34,
        y: 12,
        w: 124,
        h: 26,
        fontSize: 16,
        colorHex: THEME_COLORS.INK_PRIMARY,
      });
      const statusText = !unlocked
        ? `丹房Lv.${rec.reqLv}解锁`
        : matsOk
          ? '材料齐备 · 可炼'
          : '材料尚缺';
      createLabelNode(card, 'Status', statusText, {
        x: 0,
        y: -40,
        w: colW - 14,
        h: 24,
        fontSize: 13,
        colorHex: !unlocked ? THEME_COLORS.INK_MUTE : (matsOk ? THEME_COLORS.JADE : THEME_COLORS.CINNABAR),
      });
    });
  }
}
