import { _decorator, Color, Component, Button, Graphics, Label, Node, UITransform } from 'cc';
import { GameEngine } from '../core/GameEngine';
import { ART_MANIFEST, THEME_COLORS } from '../data/ThemeTokens';
import { GameApp } from './GameApp';
import { GuqinAudio } from './GuqinAudio';
import { applyTownBuildingStyle } from './InkButtonSkin';
import { InkMotion } from './InkMotion';
import { PaperModalLayer } from './PaperModalLayer';

const { ccclass, property } = _decorator;

/**
 * 清虚观仙镇视图：镇妖塔、藏经阁、坊市、宗门、除妖悬赏、松风茶肆与底部实时播报条。
 */
@ccclass('TownView')
export class TownView extends Component {
  @property(Label) towerFloorLabel: Label | null = null;
  @property(Label) gongLevelLabel: Label | null = null;
  @property(Label) tickerLabel: Label | null = null;
  @property(Button) bountyButton: Button | null = null;
  @property(Label) bountyLabel: Label | null = null;
  @property(Button) marketButton: Button | null = null;
  @property(Button) sectButton: Button | null = null;
  @property(Button) steleButton: Button | null = null;

  private unsub: (() => void) | null = null;
  private boundHandlers: Array<{ node: Node; handler: () => void }> = [];
  private pressUnbinds: Array<() => void> = [];
  private styled = false;

  onEnable(): void {
    this.unbindEvents();
    this.applyTownSkins();
    this.scheduleOnce?.(() => {
      this.styled = false;
      this.applyTownSkins();
    }, 0);
    const bind = (node: Node | null | undefined, handler: () => void): void => {
      if (!node) return;
      node.on(Button.EventType.CLICK, handler, this);
      this.boundHandlers.push({ node, handler });
      this.pressUnbinds.push(InkMotion.bindPressScale(node));
    };
    bind(this.node.getChildByName('BtnTower'), () => this.onClickTowerSkill());
    bind(this.node.getChildByName('BtnGong'), () => this.onClickUpgradeGong());
    bind(this.node.getChildByName('BtnTea'), () => this.onClickDrinkTea());
    bind(this.bountyButton?.node ?? this.node.getChildByName('BtnBounty'), () => this.onClickBounty());
    bind(this.marketButton?.node ?? this.node.getChildByName('BtnMarket'), () => this.onClickMarket());
    bind(this.sectButton?.node ?? this.node.getChildByName('BtnSect'), () => this.onClickSect());
    bind(this.steleButton?.node ?? this.node.getChildByName('BtnStele'), () => this.onClickStele());
    const engine = GameApp.instance?.engine;
    if (!engine) return;
    this.unsub = engine.bus.on('state:changed', () => this.refresh());
    this.refresh();
  }

  /**
   * 借鉴《一念逍遥》全景仙镇地图：
   * 彻底告别 2×3 表格排布与大文字块，按“主次大/小建筑 + 错落山水动线”散布 7 座水墨地标。
   */
  private applyTownSkins(): void {
    if (this.styled || typeof UITransform !== 'function') return;
    this.styled = true;
    const layout: Array<{ node: Node | null | undefined; x: number; y: number; art: string; accent: string; size: number }> = [
      // 上层两大主建筑：镇妖塔（高耸左峰）、藏经阁（云岭右阁）
      { node: this.node.getChildByName('BtnTower'), x: -195, y: 240, art: ART_MANIFEST.ui.bldPagoda, accent: '#A62D26', size: 126 },
      { node: this.node.getChildByName('BtnGong'), x: 192, y: 205, art: ART_MANIFEST.ui.bldXiu, accent: '#287577', size: 118 },
      // 中层错落：清虚宗门（中轴大殿）、坊市（左街牌楼）、松风茶肆（右崖茶亭）
      { node: this.sectButton?.node ?? this.node.getChildByName('BtnSect'), x: 18, y: 60, art: ART_MANIFEST.ui.bldZong, accent: '#3B6F9C', size: 116 },
      { node: this.marketButton?.node ?? this.node.getChildByName('BtnMarket'), x: -215, y: -32, art: ART_MANIFEST.ui.bldMarket, accent: '#C68B3A', size: 104 },
      { node: this.node.getChildByName('BtnTea'), x: 222, y: -88, art: ART_MANIFEST.ui.bldVault, accent: '#4F6B4F', size: 96 },
      // 下层石阶：除妖悬赏（左下演武台）、问道碑（中下古碑）
      { node: this.bountyButton?.node ?? this.node.getChildByName('BtnBounty'), x: -158, y: -215, art: ART_MANIFEST.ui.bldArena, accent: '#9A6E28', size: 96 },
      { node: this.steleButton?.node ?? this.node.getChildByName('BtnStele'), x: 62, y: -228, art: ART_MANIFEST.ui.bldRank, accent: '#7A5B32', size: 94 },
    ];
    for (const item of layout) {
      if (!item.node) continue;
      item.node.setPosition(item.x, item.y, 0);
      applyTownBuildingStyle(item.node, item.art, {
        width: item.size + 84,
        height: item.size + 34,
        iconSize: item.size,
        accentHex: item.accent,
      });
    }
    if (this.bountyLabel?.node) {
      this.bountyLabel.node.setPosition(-158, -305, 0);
      this.bountyLabel.fontSize = 18;
    }
    // 城镇人物立绘置于右下角竹影处，与问道碑错开
    for (const child of this.node.children) {
      if (child.name.startsWith('Npc') || child.name.includes('Cuijiu') || child.name.includes('Shenbei')) {
        child.setPosition(235, -245, 0);
      }
    }
    // 顶部仅留两枚轻巧胶囊（镇妖层数 + 功法重数），彻底释放山门天空；底部保留单行传音条
    if (typeof Graphics === 'function') {
      let frame = this.node.getChildByName('TownScrollFrames');
      if (!frame) {
        frame = new Node('TownScrollFrames');
        frame.layer = this.node.layer;
        frame.addComponent(UITransform).setContentSize(750, 1000);
        this.node.addChild(frame);
        const bgIdx = this.node.children.findIndex(c => c.name === 'BG' || c.name === 'TownBg');
        (frame as unknown as { setSiblingIndex?: (i: number) => void }).setSiblingIndex?.(bgIdx >= 0 ? bgIdx + 1 : 1);
      }
      const g = frame.getComponent(Graphics) ?? frame.addComponent(Graphics);
      g.clear();
      // 左上镇妖轻胶囊
      g.fillColor = new Color(252, 248, 238, 224);
      g.roundRect(-340, 368, 326, 38, 19);
      g.fill();
      g.strokeColor = new Color(166, 45, 38, 170);
      g.lineWidth = 1.6;
      g.roundRect(-339, 369, 324, 36, 18);
      g.stroke();
      // 右上功法轻胶囊
      g.fillColor = new Color(252, 248, 238, 224);
      g.roundRect(14, 368, 326, 38, 19);
      g.fill();
      g.strokeColor = new Color(40, 117, 119, 175);
      g.lineWidth = 1.6;
      g.roundRect(15, 369, 324, 36, 18);
      g.stroke();
      // 底部单行传音卷轴
      g.fillColor = new Color(252, 248, 238, 232);
      g.roundRect(-332, -414, 664, 48, 14);
      g.fill();
      g.strokeColor = new Color(198, 164, 104, 195);
      g.lineWidth = 1.8;
      g.roundRect(-331, -413, 662, 46, 13);
      g.stroke();
    }
    if (this.towerFloorLabel?.node) {
      this.towerFloorLabel.node.setPosition(-177, 387, 0);
      this.towerFloorLabel.fontSize = 18;
    }
    if (this.gongLevelLabel?.node) {
      this.gongLevelLabel.node.setPosition(177, 387, 0);
      this.gongLevelLabel.fontSize = 18;
    }
    if (this.tickerLabel?.node) {
      this.tickerLabel.node.setPosition(0, -390, 0);
      this.tickerLabel.fontSize = 18;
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

  onClickTowerSkill(): void {
    const res = GameApp.instance?.engine.attackTowerFoe(true);
    if (res && this.tickerLabel) this.tickerLabel.string = `[镇妖] ${res.message}`;
  }

  onClickUpgradeGong(): void {
    GuqinAudio.playScroll();
    PaperModalLayer.showMenu(notice => {
      const engine = GameApp.instance?.engine;
      if (!engine) return { title: '藏经悟道阁', body: '', actions: [] };
      const s = engine.state;
      return {
        title: '藏经悟道阁',
        body: engine.getScriptureHallSummary(notice),
        actions: [
          { label: `引气诀 Lv.${s.gong1 + 1}`, enabled: s.gong1 < 10, run: () => engine.upgradeGongById('gong1').message },
          { label: `凝神诀 Lv.${s.gong2 + 1}`, enabled: s.rank >= 9 && s.gong2 < 10, run: () => engine.upgradeGongById('gong2').message },
          { label: `金丹道 Lv.${s.gong3 + 1}`, enabled: s.rank >= 12 && s.gong3 < 10, run: () => engine.upgradeGongById('gong3').message },
          { label: `悟道·锋芒(${s.wu.sword}/5)`, enabled: s.wu.sword < 5, run: () => engine.upgradeWuTree('sword').message },
          { label: `悟道·归一(${s.wu.dan}/5)`, enabled: s.wu.dan < 5, run: () => engine.upgradeWuTree('dan').message },
          { label: `悟道·地脉(${s.wu.array}/5)`, enabled: s.wu.array < 5, run: () => engine.upgradeWuTree('array').message },
        ],
      };
    });
  }

  onClickDrinkTea(): void {
    const res = GameApp.instance?.engine.drinkTea();
    if (res && this.tickerLabel) this.tickerLabel.string = `[茶肆] ${res.message}`;
  }

  onClickBounty(): void {
    const engine = GameApp.instance?.engine;
    const idx = engine?.state.townBountyDone.findIndex(x => !x) ?? -1;
    if (!engine || idx < 0) return;
    const res = engine.claimBounty(idx);
    if (this.tickerLabel) this.tickerLabel.string = `[悬赏] ${res.message}`;
  }

  onClickMarket(): void {
    GuqinAudio.playScroll();
    PaperModalLayer.showMarket();
  }

  onClickSect(): void {
    GuqinAudio.playScroll();
    PaperModalLayer.showMenu(notice => {
      const engine = GameApp.instance?.engine;
      if (!engine) return { title: '清虚宗门', body: '', actions: [] };
      const s = engine.state;
      return {
        title: '清虚宗门 · 天机演武殿',
        body: engine.getSectHallSummary(notice),
        actions: [
          { label: `演武论剑(${s.acts.train || 0}/5)`, enabled: (s.acts.train || 0) < 5, run: () => engine.sparSectArena().message },
          { label: '镇妖塔扫荡', enabled: s.towerMax > 0 && s.day.sweepExp <= 0, run: () => engine.sweepTowerDaily().message },
          { label: `请·护心镜(有${s.guardMirror})`, enabled: true, run: () => engine.buyBreakGuard('heart_mirror').message },
          { label: `请·护道阵(有${s.guardArray})`, enabled: true, run: () => engine.buyBreakGuard('guard_array').message },
          { label: `请·天机令(有${s.tianji})`, enabled: true, run: () => engine.buyBreakGuard('tianji').message },
          { label: s.townTeaDrank ? '今日已品茗' : '松风品茗', enabled: !s.townTeaDrank, run: () => engine.drinkTea().message },
        ],
      };
    });
  }

  onClickStele(): void {
    GameApp.instance?.engine.switchTab('role');
    GameApp.instance?.engine.talkToNpc('stele');
  }

  protected refresh(): void {
    const engine = GameApp.instance?.engine;
    if (!engine) return;
    if (this.towerFloorLabel) {
      const nextFloor = engine.state.towerMax + 1;
      const needPow = engine.towerPower(nextFloor);
      const myPow = engine.getTotalPower();
      const canBeat = myPow >= needPow;
      this.towerFloorLabel.string = `已通 ${engine.state.towerMax} 层 · 下层需 ${GameEngine.formatNumber(needPow)}`;
      this.towerFloorLabel.color = new Color().fromHEX(canBeat ? THEME_COLORS.JADE : THEME_COLORS.INK_MUTE);
    }
    if (this.gongLevelLabel) {
      const s = engine.state;
      const wuTotal = s.wu.sword + s.wu.dan + s.wu.array;
      this.gongLevelLabel.string = `功法 ${s.gong1}/${s.gong2}/${s.gong3} · 悟道 ${wuTotal}重`;
    }
    const pending = engine.state.townBountyDone.filter(x => !x).length;
    if (this.bountyButton) this.bountyButton.interactable = pending > 0 && !engine.state.zuo;
    if (this.bountyLabel) this.bountyLabel.string = pending > 0 ? `待办悬赏 ${pending} 件` : '今日悬赏已毕';
  }
}
