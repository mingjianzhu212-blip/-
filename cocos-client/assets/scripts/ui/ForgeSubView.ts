import { _decorator, Button, Color, Component, Graphics, Label, Node, UITransform } from 'cc';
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
import { ART_MANIFEST, THEME_COLORS } from '../data/ThemeTokens';
import { InventorySystem } from '../core/InventorySystem';
import { artSeg } from '../core/ProgressionMath';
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
 * 器室独立可视化子页面：
 * - 6 大法宝分类（灵器/战器/破器/财器一至九阶 + 专属神兵装备 + 妖兽兽魂）
 * - 上半区可视化锻造鼎炉（烈焰锻打光效 + 选中器谱图纸 + 材料图标槽位 + 开炉锻造 / 本命淬炼 / 升器坊）
 * - 下半区 3×3 器谱图纸图鉴网格。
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

  // 打铁淬火 3 锤节奏小游戏
  private hammerActive = false;
  private hammerCursor = 0.1;
  private hammerDir = 1;
  private hammerCount = 0;
  private hammerPerfect = 0;
  private hammerBarGfx: Graphics | null = null;
  private hammerStatusLabel: Label | null = null;

  private titleLabel: Label | null = null;
  private subLabel: Label | null = null;
  private noticeLabel: Label | null = null;
  private bodyRoot: Node | null = null;
  private anvilFxGfx: Graphics | null = null;
  private anvilNode: Node | null = null;

  public static open(parentNode: Node): void {
    if (typeof UITransform !== 'function' || typeof Graphics !== 'function') return;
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
    const shell = buildSubPageShell(this.node, '百炼器室 · 铸剑炉', '', () => this.close());
    this.titleLabel = shell.titleLabel;
    this.subLabel = shell.subLabel;
    this.noticeLabel = shell.noticeLabel;
    this.bodyRoot = shell.bodyRoot;
  }

  update(dt: number): void {
    if (!this.node.active || !this.anvilFxGfx?.isValid) return;
    this.flameTime += dt;
    if (this.strikeTimer > 0) this.strikeTimer = Math.max(0, this.strikeTimer - dt);
    const boost = this.strikeTimer > 0 ? 1 + this.strikeTimer * 1.4 : 1;
    const g = this.anvilFxGfx;
    g.clear();
    // 深墨铸剑台底盘，衬托手绘水墨飞剑锋芒与炽金锻火
    g.fillColor = new Color(36, 31, 27, 232);
    g.circle(0, -4, 74);
    g.fill();
    g.strokeColor = new Color(212, 176, 108, 225);
    g.lineWidth = 2.0;
    g.circle(0, -4, 74);
    g.stroke();
    const r = (54 + Math.sin(this.flameTime * 3.6) * 4) * boost;
    g.fillColor = this.strikeTimer > 0 ? new Color(234, 112, 48, 105) : new Color(204, 142, 58, 58);
    g.circle(0, -4, r);
    g.fill();
    g.strokeColor = this.strikeTimer > 0 ? new Color(252, 204, 92, 240) : new Color(198, 164, 104, 175);
    g.lineWidth = this.strikeTimer > 0 ? 2.6 : 1.5;
    g.circle(0, -4, r);
    g.stroke();
    if (this.anvilNode?.isValid) {
      const shake = this.strikeTimer > 0 ? Math.sin(this.flameTime * 48) * 4 * this.strikeTimer : 0;
      this.anvilNode.setPosition(-212 + shake, 276 + Math.sin(this.flameTime * 2.1) * 2, 0);
    }

    if (this.hammerActive) {
      const step = Math.min(dt, 0.05);
      this.hammerCursor += this.hammerDir * 1.45 * step;
      if (this.hammerCursor >= 0.96) { this.hammerCursor = 0.96; this.hammerDir = -1; }
      if (this.hammerCursor <= 0.04) { this.hammerCursor = 0.04; this.hammerDir = 1; }
      this.drawHammerBar();
    }
  }

  private drawHammerBar(): void {
    const g = this.hammerBarGfx;
    if (!g?.isValid) return;
    const w = 390;
    const h = 24;
    g.clear();
    g.fillColor = new Color(56, 46, 38, 230);
    g.roundRect(-w / 2, -h / 2, w, h, 12);
    g.fill();
    // 炽金铁砧精准区 (0.36..0.64)
    const inZone = this.hammerCursor >= 0.36 && this.hammerCursor <= 0.64;
    g.fillColor = inZone ? new Color(242, 188, 72, 240) : new Color(196, 146, 62, 180);
    g.roundRect(-w / 2 + w * 0.36, -h / 2 + 2, w * 0.28, h - 4, 8);
    g.fill();
    const px = -w / 2 + w * this.hammerCursor;
    g.fillColor = inZone ? new Color(255, 250, 232, 255) : new Color(224, 72, 58, 255);
    g.roundRect(px - 6, -h / 2 - 4, 12, h + 8, 5);
    g.fill();
    if (this.hammerStatusLabel?.isValid) {
      this.hammerStatusLabel.string = `第 ${this.hammerCount + 1}/3 锤 · 精准落锤 ${this.hammerPerfect} 次（≥2次返还30%矿石！）`;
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
      this.drawHammerBar();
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
    this.anvilFxGfx = null;
    this.anvilNode = null;

    // 1. 顶部 6 大器室分类标签
    FORGE_CATS.forEach((c, idx) => {
      const tx = -280 + idx * 112;
      const active = c.id === this.cat;
      createPillButton(this.bodyRoot!, `ForgeCat_${c.id}`, c.label, {
        x: tx,
        y: 406,
        w: 104,
        h: 40,
        fontSize: 17,
        fillHex: active ? '#2B6E6E' : '#F6F0E2',
        borderHex: active ? '#D6B06C' : '#D0BEA0',
        textHex: active ? '#FAF6EC' : THEME_COLORS.INK_PRIMARY,
        onClick: () => {
          GuqinAudio.playGuqin(idx % 5);
          this.cat = c.id;
          this.page = 0;
          const nextList = this.recipesForCat(c.id);
          if (nextList[0]) this.selectedRecipeId = nextList[0].recipeId;
          this.render();
        },
      });
    });

    // 2. 上半区：可视化锻造炉舞台
    const stage = new Node('ForgeAnvilStage');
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

    const fxNode = new Node('AnvilFx');
    fxNode.layer = stage.layer;
    fxNode.addComponent(UITransform).setContentSize(150, 150);
    fxNode.setPosition(-212, 48, 0);
    this.anvilFxGfx = fxNode.addComponent(Graphics);
    stage.addChild(fxNode);

    // 顶部左侧铸剑台展示当前选中法宝/神兵的真实手绘水墨飞剑/宝器，绝不显示炼器坊建筑图标！
    const selArtPath = sel
      ? resolveItemSpritePath(sel.out === 'weapon' || sel.out === 'art' ? sel.recipeId : sel.out)
      : ITEM_ART.weapon1;
    this.anvilNode = new Node('AnvilSprite');
    this.anvilNode.layer = this.bodyRoot.layer;
    this.anvilNode.setPosition(-212, 276, 0);
    setCustomSprite(this.anvilNode, selArtPath, 134, 134);
    this.bodyRoot.addChild(this.anvilNode);

    createLabelNode(stage, 'ForgeLvTag', `本命法宝 +${s.weaponLv}`, {
      x: -212,
      y: -36,
      w: 168,
      h: 26,
      fontSize: 16,
      colorHex: THEME_COLORS.GOLD,
    });
    createPillButton(stage, 'BtnUpgradeForge', ws.upgradeText, {
      x: -212,
      y: -86,
      w: 184,
      h: 40,
      fontSize: 15,
      fillHex: '#8C5E1F',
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
        ? `神兵战力 +${ITEMS[sel.out]?.power ?? 0}（铸成入储物袋，可在人物页穿戴）`
        : artEffectText((sel.fam || 'lq') as ArtFamily, sel.outLv || sel.seg || 1);

      createLabelNode(stage, 'SelTitle', `${sel.name}  [${TIER_CN[segIdx]}]`, {
        x: 108,
        y: 118,
        w: 410,
        h: 32,
        fontSize: 22,
        colorHex: THEME_COLORS.INK_PRIMARY,
      });
      createLabelNode(stage, 'SelMeta', `图纸：${unlocked ? '已解锁' : `需器室Lv.${sel.reqLv}/器道${sel.reqM || 1}阶`}  ·  成器率 ${ratePct}%${owned ? ' · 已持有' : ''}`, {
        x: 108,
        y: 86,
        w: 416,
        h: 24,
        fontSize: 15,
        colorHex: unlocked ? THEME_COLORS.JADE : THEME_COLORS.CINNABAR,
      });
      createLabelNode(stage, 'SelEffect', effectText, {
        x: 108,
        y: 58,
        w: 416,
        h: 24,
        fontSize: 14,
        colorHex: THEME_COLORS.INK_SECONDARY,
      });

      this.hammerBarGfx = null;
      this.hammerStatusLabel = null;
      if (this.hammerActive) {
        this.hammerStatusLabel = createLabelNode(stage, 'HammerStatus', '第 1/3 锤 · 游标落入炽金区时点击「落锤锻打」！', {
          x: 108,
          y: 8,
          w: 410,
          h: 26,
          fontSize: 15,
          colorHex: THEME_COLORS.CINNABAR,
        });
        const barNode = new Node('HammerBar');
        barNode.layer = stage.layer;
        barNode.addComponent(UITransform).setContentSize(390, 28);
        barNode.setPosition(108, -28, 0);
        this.hammerBarGfx = barNode.addComponent(Graphics);
        stage.addChild(barNode);
        this.drawHammerBar();

        createPillButton(stage, 'BtnStrikeHammer', '落锤锻打！', {
          x: 108,
          y: -96,
          w: 280,
          h: 52,
          fontSize: 20,
          fillHex: '#C43B2E',
          borderHex: '#F2C872',
          onClick: () => this.onStrikeHammer(),
        });
      } else {
        // 材料图形化槽位
        const shownMats = sel.mats.slice(0, 4);
        const slotW = 96;
        const slotGap = 8;
        const startX = 108 - ((shownMats.length - 1) * (slotW + slotGap)) / 2;
        shownMats.forEach((m, idx) => {
          const sx = startX + idx * (slotW + slotGap);
          const have = this.matCount(m.t);
          const enough = have >= m.n;
          const slot = new Node(`ForgeMat_${idx}`);
          slot.layer = stage.layer;
          slot.addComponent(UITransform).setContentSize(slotW, 92);
          slot.setPosition(sx, -8, 0);
          drawCardBox(slot.addComponent(Graphics), slotW, 92, {
            radius: 10,
            fillHex: enough ? '#FFFDF7' : '#FDF3EF',
            borderHex: enough ? '#B9D0C8' : '#D99E96',
          });
          stage.addChild(slot);

          const icon = new Node('Icon');
          icon.layer = slot.layer;
          icon.setPosition(0, 18, 0);
          setCustomSprite(icon, resolveItemSpritePath(m.t), 40, 40);
          slot.addChild(icon);

          createLabelNode(slot, 'Name', this.matName(m.t).slice(0, 5), {
            y: -14,
            w: slotW - 6,
            h: 20,
            fontSize: 13,
            colorHex: THEME_COLORS.INK_PRIMARY,
          });
          createLabelNode(slot, 'Num', `${have}/${m.n}`, {
            y: -33,
            w: slotW - 6,
            h: 20,
            fontSize: 13,
            colorHex: enough ? THEME_COLORS.JADE : THEME_COLORS.CINNABAR,
          });
        });

        // 手操打铁锻造 + 淬炼强化 双主按钮
        const canForge = !s.zuo && unlocked && matsOk && !(owned && !sel.rv4Equip);
        createPillButton(stage, 'BtnCraftForge', owned && !sel.rv4Equip ? '已持有此器' : (unlocked ? '打铁锻造(省矿)' : `需器室Lv.${sel.reqLv}`), {
          x: 34,
          y: -96,
          w: 202,
          h: 48,
          fontSize: 18,
          fillHex: '#A62D26',
          borderHex: '#DFB66E',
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
          x: 224,
          y: -96,
          w: 148,
          h: 48,
          fontSize: 17,
          fillHex: '#2B6E6E',
          borderHex: '#C6A468',
          enabled: ws.canEnhance,
          onClick: () => {
            this.strikeTimer = 0.65;
            this.notice = engine.forgeWeapon().message;
            this.render();
          },
        });
      }
    }

    // 3. 下半区：3×3 器谱图纸图鉴网格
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
      colorHex: THEME_COLORS.INK_PRIMARY,
    });
    if (totalPages > 1) {
      createPillButton(this.bodyRoot, 'BtnForgePrev', '上页', {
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
      createPillButton(this.bodyRoot, 'BtnForgeNext', '下页', {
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
      const unlocked = s.forge >= rec.reqLv && s.mastery.forgeLv >= (rec.reqM || 1);
      const owned = this.isOwned(rec);
      const matsOk = rec.mats.every(m => this.matCount(m.t) >= m.n);
      const seg = Math.max(0, Math.min(8, (rec.seg ?? rec.outLv ?? rec.tier ?? 1) - 1));

      const tc = getTierColors(seg + 1);
      const card = new Node(`ForgeCard_${rec.recipeId}`);
      card.layer = this.bodyRoot!.layer;
      card.addComponent(UITransform).setContentSize(colW, rowH);
      card.setPosition(cx, cy, 0);
      drawCardBox(card.addComponent(Graphics), colW, rowH, {
        radius: 13,
        fillHex: isSelected ? '#FBF0D9' : (owned ? '#EFF7F4' : (unlocked ? tc.tint : '#F1EDE4')),
        borderHex: isSelected ? '#A62D26' : (owned ? '#2B6E6E' : (unlocked ? tc.border : '#CFC3AE')),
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

      const ped = new Node('WeaponPedestal');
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
      setCustomSprite(iconNode, resolveItemSpritePath(rec.out === 'weapon' || rec.out === 'art' ? rec.recipeId : rec.out), 54, 54);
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
      const statusText = owned
        ? '已铸成'
        : !unlocked
          ? `器室Lv.${rec.reqLv}解锁`
          : matsOk
            ? '材料齐备 · 可铸'
            : '矿材尚缺';
      createLabelNode(card, 'Status', statusText, {
        x: 0,
        y: -40,
        w: colW - 14,
        h: 24,
        fontSize: 13,
        colorHex: owned ? THEME_COLORS.JADE : (!unlocked ? THEME_COLORS.INK_MUTE : (matsOk ? THEME_COLORS.JADE : THEME_COLORS.CINNABAR)),
      });
    });
  }
}
