import { _decorator, Color, Component, Button, Label, Node } from 'cc';
import { GameEngine } from '../core/GameEngine';
import { THEME_COLORS } from '../data/ThemeTokens';
import { GameApp } from './GameApp';
import { GuqinAudio } from './GuqinAudio';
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

  onEnable(): void {
    this.unbindEvents();
    const bind = (node: Node | null | undefined, handler: () => void): void => {
      if (!node) return;
      node.on(Button.EventType.CLICK, handler, this);
      this.boundHandlers.push({ node, handler });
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
