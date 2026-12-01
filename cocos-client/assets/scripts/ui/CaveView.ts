import { _decorator, Component, Button, Graphics, Label, Node, Sprite, UITransform, Color } from 'cc';
import { ART_SCENES } from '../core/ArtRegistry';
import { ART_MANIFEST, THEME_COLORS } from '../data/ThemeTokens';
import { GUIDE_STEPS } from '../data/GameConfigs';
import { ART_PATHS } from '../data/AssetPaths';
import { applySprite } from './AssetLoader';
import { CaveAuraVFX } from './CaveAuraVFX';
import { GameApp } from './GameApp';
import { GuqinAudio } from './GuqinAudio';
import { applyAiryInkIconStyle, applyIconPillStyle, attachAliveFloat } from './InkButtonSkin';
import { PaperModalLayer } from './PaperModalLayer';
import { CocosArtLoader } from './CocosArtLoader';
import { InkMotion } from './InkMotion';

const { ccclass, property } = _decorator;

/**
 * 洞府修炼室视图：丹田太极灵环（Filled Sprite）、吐纳打坐、朱砂破境大印。
 */
@ccclass('CaveView')
export class CaveView extends Component {
  @property(Sprite) dantianRingFill: Sprite | null = null;
  @property(Sprite) heroPortrait: Sprite | null = null;
  @property(Label) dantianStatusLabel: Label | null = null;
  @property(Button) breakButton: Button | null = null;
  @property(Label) failBonusBadge: Label | null = null;
  @property(Label) fieldLabel: Label | null = null;
  @property(Label) workshopLabel: Label | null = null;
  @property(Label) feedbackLabel: Label | null = null;
  @property(Label) bagLabel: Label | null = null;
  @property(Button) bagButton: Button | null = null;
  @property(Button) fieldButton: Button | null = null;
  @property(Button) refineButton: Button | null = null;
  @property(Button) upgradeDanButton: Button | null = null;
  @property(Button) forgeButton: Button | null = null;
  @property(Button) hatchButton: Button | null = null;

  private unsub: (() => void) | null = null;
  private portraitSex = '';
  private boundHandlers: Array<{ node: Node; handler: () => void }> = [];
  private pressUnbinds: Array<() => void> = [];
  private auraVfx: CaveAuraVFX | null = null;
  private styled = false;

  onEnable(): void {
    this.unbindEvents();
    this.ensureAuraVfx();
    this.applyXianxiaSkins();
    this.scheduleOnce?.(() => {
      this.styled = false;
      this.applyXianxiaSkins();
    }, 0);
    const bind = (node: Node | null | undefined, handler: () => void): void => {
      if (!node) return;
      node.on(Button.EventType.CLICK, handler, this);
      this.boundHandlers.push({ node, handler });
      this.pressUnbinds.push(InkMotion.bindPressScale(node));
    };
    bind(this.node.getChildByName('BtnSit'), () => this.onClickSit());
    bind(this.breakButton?.node ?? this.node.getChildByName('BtnBreak'), () => this.onClickBreakthrough());
    bind(this.fieldButton?.node ?? this.node.getChildByName('BtnField'), () => this.onClickField());
    bind(this.refineButton?.node ?? this.node.getChildByName('BtnRefine'), () => this.onClickRefine());
    bind(this.upgradeDanButton?.node ?? this.node.getChildByName('BtnUpgradeDan'), () => this.onClickUpgradeDan());
    bind(this.forgeButton?.node ?? this.node.getChildByName('BtnForge'), () => this.onClickForge());
    bind(this.hatchButton?.node ?? this.node.getChildByName('BtnHatch'), () => this.onClickHatch());
    bind(this.bagButton?.node ?? this.node.getChildByName('BtnBag'), () => this.onClickBag());
    const engine = GameApp.instance?.engine;
    if (!engine) return;
    this.unsub = engine.bus.on('state:changed', () => this.refresh());
    this.refresh();
  }

  /**
   * 借鉴《一念逍遥》空间洞府布局：
   * 去除顶部大文字墙，主角剑修居中悬浮于天地八卦大阵内，六枚青玉法印分列左右两翼，破境大印与吐纳打坐居底中黄金单手区。
   */
  private applyXianxiaSkins(): void {
    if (this.styled || typeof UITransform !== 'function') return;
    this.styled = true;

    const sizeModeEnum = (Sprite as unknown as { SizeMode?: { CUSTOM?: number } }).SizeMode;

    // 1. 隐藏顶部厚重纯文字信息大卡片（遍历顶部 y>300 的旧静态底框节点），彻底释放洞府全景山水留白
    for (const child of this.node.children) {
      if (child.name === 'BG' || child.name === 'CaveBg' || child.name === 'CaveAuraVfxLayer' || child.name === 'CaveTopMiniChips') continue;
      const pos = child.getPosition();
      const sp = child.getComponent(Sprite);
      if (sp && pos.y > 280 && !child.getComponent(Button)) {
        sp.color = new Color(255, 255, 255, 255);
        sp.spriteFrame = null;
        sp.enabled = false;
      }
    }
    // 顶部极简留白：彻底去掉 3 个厚重胶囊框，只留极淡无框图标数字让洞府天光大面积呼吸
    const oldChips = this.node.getChildByName('CaveTopMiniChips');
    if (oldChips) oldChips.active = false;
    if (this.fieldLabel?.node) {
      this.fieldLabel.node.setPosition(-235, 396, 0);
      this.fieldLabel.fontSize = 18;
      this.fieldLabel.color = new Color().fromHEX(THEME_COLORS.INK_SECONDARY);
    }
    if (this.bagLabel?.node) {
      this.bagLabel.node.setPosition(0, 396, 0);
      this.bagLabel.fontSize = 18;
      this.bagLabel.color = new Color().fromHEX(THEME_COLORS.INK_SECONDARY);
    }
    if (this.workshopLabel?.node) {
      this.workshopLabel.node.setPosition(225, 396, 0);
      this.workshopLabel.fontSize = 18;
      this.workshopLabel.color = new Color().fromHEX(THEME_COLORS.GOLD);
    }

    // 2. 主角剑修居中 C 位，放大呈现于八卦聚灵大阵正中，四周留足呼吸空隙
    if (this.heroPortrait?.node) {
      this.heroPortrait.node.setPosition(0, 128, 0);
      this.heroPortrait.node.getComponent(UITransform)?.setContentSize(256, 340);
      attachAliveFloat(this.heroPortrait.node, { baseY: 128, ampY: 5, ampScale: 0.014, speed: 1.9, phase: 0 });
    }
    this.auraVfx?.configure(0, 128, this.heroPortrait?.node ?? null);

    // 3. 左右两翼无框浮空水墨图标（彻底去除 6 个重复重金属铜环，极简清雅仙风）
    const wings: Array<{ node: Node | null | undefined; x: number; y: number; art: string; label?: string }> = [
      { node: this.refineButton?.node ?? this.node.getChildByName('BtnRefine'), x: -258, y: 215, art: ART_MANIFEST.ui.danfang, label: '丹房' },
      { node: this.forgeButton?.node ?? this.node.getChildByName('BtnForge'), x: 258, y: 215, art: ART_MANIFEST.ui.qishi, label: '器室' },
      { node: this.fieldButton?.node ?? this.node.getChildByName('BtnField'), x: -258, y: 26, art: ART_MANIFEST.ui.lingtian, label: '灵田' },
      { node: this.hatchButton?.node ?? this.node.getChildByName('BtnHatch'), x: 258, y: 26, art: ART_MANIFEST.ui.lingshou },
      { node: this.upgradeDanButton?.node ?? this.node.getChildByName('BtnUpgradeDan'), x: -258, y: -162, art: ART_MANIFEST.ui.tabDongfu, label: '营造' },
      { node: this.bagButton?.node ?? this.node.getChildByName('BtnBag'), x: 258, y: -162, art: ART_MANIFEST.ui.bag, label: '储物' },
    ];
    for (const w of wings) {
      if (!w.node) continue;
      w.node.setPosition(w.x, w.y, 0);
      applyAiryInkIconStyle(w.node, w.art, { iconSize: 66, labelText: w.label });
    }

    // 4. 底部中央单手操作核心：全屏仅保留唯一一枚莲花圆印「破境」+ 清雅玉青「吐纳打坐」
    if (this.dantianStatusLabel?.node) {
      this.dantianStatusLabel.node.setPosition(0, -96, 0);
      this.dantianStatusLabel.fontSize = 18;
    }
    const breakNode = this.breakButton?.node ?? this.node.getChildByName('BtnBreak');
    if (breakNode) {
      breakNode.setPosition(0, -196, 0);
      const sp = breakNode.getComponent(Sprite);
      if (sp) {
        sp.type = Sprite.Type.SIMPLE;
        if (sizeModeEnum?.CUSTOM !== undefined) (sp as unknown as { sizeMode?: number }).sizeMode = sizeModeEnum.CUSTOM;
        void applySprite(sp, ART_MANIFEST.ui.jadeMedallion);
      }
      breakNode.getComponent(UITransform)?.setContentSize(136, 136);
      attachAliveFloat(breakNode, { baseY: -196, ampY: 0, ampScale: 0.028, speed: 2.1, phase: 0 });
      const btn = breakNode.getComponent(Button);
      const transEnum = (Button as unknown as { Transition?: { SCALE?: number } }).Transition;
      if (btn && transEnum?.SCALE !== undefined) {
        const btnAny = btn as unknown as { transition?: number; zoomScale?: number };
        btnAny.transition = transEnum.SCALE;
        btnAny.zoomScale = 0.95;
      }
    }
    const sitNode = this.node.getChildByName('BtnSit');
    if (sitNode) {
      sitNode.setPosition(0, -326, 0);
      applyIconPillStyle(sitNode, ART_MANIFEST.ui.sit, {
        fillHex: '#2B6E6E',
        borderHex: '#C6A86C',
        textHex: '#FAF6EC',
        width: 236,
        height: 58,
        iconSize: 38,
      });
    }
    if (this.feedbackLabel?.node) {
      this.feedbackLabel.node.setPosition(0, -390, 0);
      this.feedbackLabel.fontSize = 17;
    }
  }

  onDisable(): void {
    this.unbindEvents();
    this.unsub?.();
    this.unsub = null;
  }

  private unbindEvents(): void {
    for (const { node, handler } of this.boundHandlers) {
      if (node?.isValid) node.off(Button.EventType.CLICK, handler, this);
    }
    this.boundHandlers = [];
    this.pressUnbinds.forEach(fn => fn());
    this.pressUnbinds = [];
  }

  private ensureAuraVfx(): void {
    if (this.auraVfx?.isValid) return;
    let vfxNode = this.node.getChildByName('CaveAuraVfxLayer');
    if (!vfxNode) {
      vfxNode = new Node('CaveAuraVfxLayer');
      vfxNode.layer = this.node.layer;
      this.node.addChild(vfxNode);
      // 置于背景之上、按钮之下（紧跟 BG 之后）
      const bgIdx = this.node.children.findIndex(c => c.name === 'CaveBg' || c.name === 'BG');
      const targetIdx = bgIdx >= 0 ? bgIdx + 1 : 1;
      const nodeAny = vfxNode as unknown as { setSiblingIndex?: (idx: number) => void };
      nodeAny.setSiblingIndex?.(Math.min(targetIdx, this.node.children.length - 1));
    }
    this.auraVfx = vfxNode.getComponent(CaveAuraVFX) ?? vfxNode.addComponent(CaveAuraVFX);
    const bp = this.breakButton?.node?.getPosition();
    this.auraVfx.configure(bp?.x ?? 95, bp?.y ?? 105, this.heroPortrait?.node ?? null);
  }

  onClickSit(): void {
    GuqinAudio.playWoodblock();
    this.auraVfx?.pulseSitRipple();
    const res = GameApp.instance?.engine.sitAndMeditate();
    if (res && this.feedbackLabel) this.feedbackLabel.string = res.message;
  }

  onClickBreakthrough(): void {
    const engine = GameApp.instance?.engine;
    if (!engine) return;
    const isFree = engine.state.guide.done || engine.state.guide.skipped;
    const s = engine.state;
    const chance = engine.getBreakthroughChance();
    const major = engine.isNextMajorTribulation();
    const res = engine.breakthrough({
      useArray: s.guardArray > 0 && chance < 0.95,
      useTianji: s.tianji > 0 && (major || chance < 0.65),
    });
    if (this.feedbackLabel) this.feedbackLabel.string = res.message;
    if (res.ok) {
      GuqinAudio.playBell(!!res.majorTribulation);
      if (res.majorTribulation) this.auraVfx?.pulseTribulationLightning();
      else if (res.gold) this.auraVfx?.pulseBreakthroughLotus();
      else this.auraVfx?.pulseSitRipple();
    }
    if (res.majorTribulation) {
      this.playTribulationSkyEffect();
    }
    if ((isFree || res.majorTribulation) && res.modal) {
      PaperModalLayer.show(
        `${res.modal.stamp} · ${res.modal.title}`,
        `${res.modal.delta}\n\n${res.modal.body}`,
      );
    }
  }

  /** 大境界渡劫天象：短暂将洞府水墨天幕切换为九霄劫云，3.6 秒后云散复原。 */
  private playTribulationSkyEffect(): void {
    const bgNode = this.node.getChildByName('CaveBg') ?? this.node.children.find(c => c.getComponent(Sprite));
    const bgSprite = bgNode?.getComponent(Sprite) ?? null;
    if (!bgSprite) return;
    void applySprite(bgSprite, ART_MANIFEST.bg.tribulation);
    InkMotion.fadeIn(bgSprite.node, 0.3);
    this.scheduleOnce?.(() => {
      if (!bgSprite.isValid) return;
      void CocosArtLoader.shared.apply(bgSprite, ART_SCENES.caveCultivation);
      InkMotion.fadeIn(bgSprite.node, 0.35);
    }, 3.6);
  }

  private action(method: 'interactPlot' | 'refinePill' | 'upgradeBuilding' | 'forgeWeapon' | 'hatchOrTogglePet'): void {
    const engine = GameApp.instance?.engine;
    if (!engine) return;
    const result = method === 'interactPlot'
      ? engine.interactPlot(GUIDE_STEPS[engine.state.guide.step - 1]?.id === 'field'
        ? 0
        : (engine.state.plots.findIndex(x => x === 0) >= 0 ? engine.state.plots.findIndex(x => x === 0) : 0))
      : method === 'upgradeBuilding' ? engine.upgradeBuilding('dan') : engine[method]();
    if (this.feedbackLabel) this.feedbackLabel.string = result.message;
  }

  onClickField(): void { this.action('interactPlot'); }
  onClickRefine(): void {
    GuqinAudio.playScroll();
    PaperModalLayer.showWorkshop('alchemy');
  }
  onClickUpgradeDan(): void {
    GuqinAudio.playScroll();
    PaperModalLayer.showMenu(notice => {
      const engine = GameApp.instance?.engine;
      if (!engine) return { title: '洞府营造谱', body: '', actions: [] };
      const s = engine.state;
      return {
        title: '洞府灵脉营造谱',
        body: engine.getCaveBuildSummary(notice),
        actions: [
          { label: `升聚灵洞府 Lv.${s.cave + 1}`, enabled: s.cave < 20, run: () => engine.upgradeBuilding('cave').message },
          { label: `升百草灵园 Lv.${s.field + 1}`, enabled: s.field < 30, run: () => engine.upgradeBuilding('field').message },
          { label: `辟玄铁矿脉 Lv.${s.mine + 1}`, enabled: s.mine < 30, run: () => engine.upgradeBuilding('mine').message },
          { label: `升炼丹房 Lv.${s.dan + 1}`, enabled: s.dan < 10, run: () => engine.upgradeBuilding('dan').message },
          { label: `升炼器坊 Lv.${s.forge + 1}`, enabled: s.forge < 10, run: () => engine.upgradeBuilding('forge').message },
          { label: '淬灵洗练词条', enabled: s.weapon > 0, run: () => engine.reforgeWeaponAffix().message },
        ],
      };
    });
  }
  onClickForge(): void {
    GuqinAudio.playScroll();
    PaperModalLayer.showWorkshop('forge');
  }
  onClickHatch(): void {
    const engine = GameApp.instance?.engine;
    if (!engine) return;
    const res = engine.state.pets.length > 0 ? engine.feedPet(0) : engine.hatchOrTogglePet();
    if (this.feedbackLabel) this.feedbackLabel.string = res.message;
  }
  onClickBag(): void {
    GuqinAudio.playScroll();
    PaperModalLayer.showBag();
  }

  protected refresh(): void {
    const engine = GameApp.instance?.engine;
    if (!engine) return;
    const s = engine.state;
    if (this.heroPortrait && this.portraitSex !== s.sex) {
      this.portraitSex = s.sex;
      const key = s.sex === 'f' ? ART_PATHS.ROLE_FEMALE : ART_PATHS.ROLE_MALE;
      void CocosArtLoader.shared.apply(this.heroPortrait, key);
    }
    const ratio = Math.min(1, s.exp / s.need);
    const full = s.exp >= s.need;

    if (this.dantianRingFill) {
      // 保留数据同步兼容单测，同时隐藏旧版裁边粗环贴图，由 CaveAuraVFX 精致矢量圆弧呈现
      this.dantianRingFill.type = Sprite.Type.FILLED;
      this.dantianRingFill.fillType = Sprite.FillType.RADIAL;
      this.dantianRingFill.fillRange = ratio;
      this.dantianRingFill.color = new Color(255, 255, 255, 0);
      const ringBg = this.node.getChildByName('DantianRingBg')?.getComponent(Sprite);
      if (ringBg) ringBg.color = new Color(255, 255, 255, 0);
    }
    if (this.dantianStatusLabel) {
      const pct = Math.floor(ratio * 100);
      const idleRate = engine.getIdleRate();
      const rateSuffix = idleRate > 0 ? ` · 周天 +${idleRate}/秒` : '';
      const secludeLeftMs = Math.max(0, (s.secludeUntil || 0) - Date.now());
      if (full && secludeLeftMs > 0) {
        const hrs = Math.max(1, Math.ceil(secludeLeftMs / 3600000));
        this.dantianStatusLabel.string = `新境初成 · 气机稳固中（约 ${hrs} 时后可再破）`;
      } else {
        this.dantianStatusLabel.string = full
          ? `灵气已满溢（${pct}%）· 速点破境`
          : `丹田灵气 ${Math.floor(s.exp)} / ${s.need}（${pct}%）${rateSuffix}`;
      }
    }
    if (this.breakButton) {
      const canBrk = engine.canBreakthrough();
      const major = engine.isNextMajorTribulation();
      this.breakButton.interactable = canBrk;
      // 保留青玉鎏金莲花圆印本色，可破境时泛暖金朱霞微光，不压暗变灰
      const sp = this.breakButton.node.getComponent(Sprite);
      if (sp) {
        sp.color = canBrk ? new Color(255, 228, 206, 255) : new Color(255, 255, 255, 235);
      }
      const btnLbl = this.breakButton.node.getComponent(Label)
        ?? this.breakButton.node.getChildByName(`${this.breakButton.node.name}Text`)?.getComponent(Label);
      if (btnLbl) {
        btnLbl.string = canBrk && major ? '渡劫' : '破境';
        btnLbl.fontSize = 34;
        btnLbl.color = new Color().fromHEX(canBrk ? THEME_COLORS.CINNABAR : THEME_COLORS.INK_PRIMARY);
      }
      this.auraVfx?.setAuraState(ratio, canBrk, major);
    }
    if (this.failBonusBadge) {
      this.failBonusBadge.node.active = s.failBonus > 0;
      this.failBonusBadge.string = `+${Math.round(s.failBonus * 100)}%`;
    }
    if (this.fieldLabel) {
      const ready = s.plots.filter(x => x === 2).length;
      this.fieldLabel.string = ready > 0 ? `灵草 ${s.herb} · 可收${ready}` : `灵草 ${s.herb}`;
    }
    if (this.workshopLabel) {
      this.workshopLabel.string = `洞府 ${s.cave} · 法宝 +${s.weaponLv}`;
    }
    if (this.bagLabel) this.bagLabel.string = `矿石 ${Math.floor(s.ore)}`;
    const alive = !s.zuo;
    if (this.fieldButton) this.fieldButton.interactable = alive;
    if (this.refineButton) this.refineButton.interactable = alive;
    if (this.upgradeDanButton) {
      this.upgradeDanButton.interactable = alive;
      const upLbl = this.upgradeDanButton.node.getComponent(Label)
        ?? this.upgradeDanButton.node.getChildByName(`${this.upgradeDanButton.node.name}Text`)?.getComponent(Label);
      if (upLbl) upLbl.string = '营造';
    }
    if (this.forgeButton) this.forgeButton.interactable = alive;
    if (this.hatchButton) {
      this.hatchButton.interactable = alive && (s.pets.length > 0 || s.eggs.length > 0);
      const lbl = this.hatchButton.node.getComponent(Label)
        ?? this.hatchButton.node.getChildByName(`${this.hatchButton.node.name}Text`)?.getComponent(Label);
      if (lbl) lbl.string = s.pets.length > 0 ? '灵兽' : '孵兽';
    }
    if (this.bagButton) this.bagButton.interactable = alive;
  }
}
