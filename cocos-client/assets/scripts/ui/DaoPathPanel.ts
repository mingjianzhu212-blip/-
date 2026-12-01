import { _decorator, Component, Button, Graphics, Label, Node, ProgressBar, Sprite, UITransform, Color } from 'cc';
import { THEME_COLORS } from '../data/ThemeTokens';
import { GameApp } from './GameApp';
import { StoryView } from './StoryView';
import { PaperModalLayer } from './PaperModalLayer';

const { ccclass, property } = _decorator;

/** 仙途页：对标成熟修仙手游“境界寿元双玉简 + 断天门主线卷轴 + 轮回留痕碑刻”。 */
@ccclass('DaoPathPanel')
export class DaoPathPanel extends StoryView {
  @property(Label) rankLabel: Label | null = null;
  @property(ProgressBar) rankProgress: ProgressBar | null = null;
  @property(Label) historyLabel: Label | null = null;
  @property(Label) relicLabel: Label | null = null;
  @property(Button) backToCreationButton: Button | null = null;

  private backClickHandler: (() => void) | null = null;
  private sanctumBtnNode: Node | null = null;
  private sanctumClickHandler: (() => void) | null = null;
  private styled = false;

  override onEnable(): void {
    super.onEnable();
    if (this.backToCreationButton?.node) {
      this.backClickHandler = () => this.onClickBackToCreation();
      this.backToCreationButton.node.on(Button.EventType.CLICK, this.backClickHandler, this);
    }
    this.ensureSanctumButton();
    this.applyDaoPathSkins();
    this.scheduleOnce?.(() => {
      this.styled = false;
      this.applyDaoPathSkins();
    }, 0);
  }

  override onDisable(): void {
    if (this.backToCreationButton?.node?.isValid && this.backClickHandler) {
      this.backToCreationButton.node.off(Button.EventType.CLICK, this.backClickHandler, this);
    }
    if (this.sanctumBtnNode?.isValid && this.sanctumClickHandler) {
      this.sanctumBtnNode.off(Button.EventType.CLICK, this.sanctumClickHandler, this);
    }
    this.backClickHandler = null;
    this.sanctumClickHandler = null;
    super.onDisable();
  }

  private ensureSanctumButton(): void {
    if (typeof UITransform !== 'function') return;
    let node = this.node.getChildByName?.('BtnDaoSanctum') ?? null;
    if (!node && typeof this.node.addChild === 'function') {
      node = new Node('BtnDaoSanctum');
      node.layer = this.node.layer;
      node.addComponent(UITransform).setContentSize(168, 46);
      node.setPosition(225, 368, 0);
      node.addComponent(Button);
      const lblNode = new Node('BtnDaoSanctumText');
      lblNode.layer = this.node.layer;
      lblNode.addComponent(UITransform).setContentSize(168, 46);
      const lbl = lblNode.addComponent(Label);
      lbl.string = '问心洞天';
      lbl.fontSize = 20;
      lbl.color = new Color().fromHEX('#FAF6EC');
      node.addChild(lblNode);
      this.node.addChild(node);
    }
    if (node) {
      this.sanctumBtnNode = node;
      this.sanctumClickHandler = () => this.onClickDaoSanctum();
      node.on(Button.EventType.CLICK, this.sanctumClickHandler, this);
    }
  }

  /** 不引入额外模块，直接用 Graphics + 宣纸色板精雕仙途三段卷轴卡与鎏金印章按钮。 */
  private applyDaoPathSkins(): void {
    if (this.styled || typeof UITransform !== 'function' || typeof Graphics !== 'function') return;
    this.styled = true;

    // 1. 隐藏场景旧版零散 StoryCard，改为完整三段宣纸鎏金卷轴架构
    const oldCard = this.node.getChildByName?.('StoryCard');
    if (oldCard) {
      const oldSp = oldCard.getComponent(Sprite);
      if (oldSp) {
        oldSp.color = new Color(255, 255, 255, 255);
        oldSp.spriteFrame = null;
        oldSp.enabled = false;
      }
    }

    let bgLayer = this.node.getChildByName?.('DaoPathScrollCards') ?? null;
    if (!bgLayer && typeof this.node.addChild === 'function') {
      bgLayer = new Node('DaoPathScrollCards');
      bgLayer.layer = this.node.layer;
      bgLayer.addComponent(UITransform).setContentSize(750, 1000);
      this.node.addChild(bgLayer);
      const bgIdx = this.node.children.findIndex(c => c.name === 'BG');
      (bgLayer as unknown as { setSiblingIndex?: (i: number) => void }).setSiblingIndex?.(bgIdx >= 0 ? bgIdx + 1 : 1);
    }
    if (bgLayer) {
      const g = bgLayer.getComponent(Graphics) ?? bgLayer.addComponent(Graphics);
      g.clear();
      const drawScrollCard = (cx: number, cy: number, w: number, h: number, borderHex: string): void => {
        g.fillColor = new Color(46, 38, 28, 36);
        g.roundRect(cx - w / 2 + 2, cy - h / 2 - 3, w, h, 16);
        g.fill();
        g.fillColor = new Color(252, 248, 238, 234);
        g.roundRect(cx - w / 2, cy - h / 2, w, h, 16);
        g.fill();
        g.strokeColor = new Color().fromHEX(borderHex);
        g.lineWidth = 2.2;
        g.roundRect(cx - w / 2 + 1, cy - h / 2 + 1, w - 2, h - 2, 15);
        g.stroke();
        const c = new Color().fromHEX(borderHex);
        g.strokeColor = new Color(c.r, c.g, c.b, 85);
        g.lineWidth = 1;
        g.roundRect(cx - w / 2 + 6, cy - h / 2 + 6, w - 12, h - 12, 11);
        g.stroke();
      };

      // 上卡：世数道韵 + 境界 + 寿元玉简
      drawScrollCard(0, 314, 676, 174, '#287577');
      // 中卡：《断天门·五卷轮回录》主线剧情大卷轴
      drawScrollCard(0, 62, 676, 294, '#C6A468');
      // 卷轴左右古木画轴装饰条
      g.fillColor = new Color(168, 134, 80, 170);
      g.roundRect(-344, -84, 12, 292, 6);
      g.fill();
      g.roundRect(332, -84, 12, 292, 6);
      g.fill();
      // 下卡：前世留痕 & 本命遗物
      drawScrollCard(0, -250, 676, 286, '#9A6E28');
      // 本命遗物内嵌金槽
      g.fillColor = new Color(245, 236, 214, 210);
      g.roundRect(-314, -172, 628, 48, 10);
      g.fill();
      g.strokeColor = new Color(198, 164, 104, 150);
      g.lineWidth = 1.2;
      g.roundRect(-314, -172, 628, 48, 10);
      g.stroke();
    }

    // 2. 精排三段文字与进度条坐标，零重叠
    if (this.generationLabel?.node) {
      this.generationLabel.node.setPosition(-120, 368, 0);
      this.generationLabel.fontSize = 24;
      this.generationLabel.color = new Color().fromHEX(THEME_COLORS.GOLD);
    }
    if (this.rankLabel?.node) {
      this.rankLabel.node.setPosition(-115, 322, 0);
      this.rankLabel.fontSize = 20;
      this.rankLabel.color = new Color().fromHEX(THEME_COLORS.INK_PRIMARY);
    }
    if (this.rankProgress?.node) {
      this.rankProgress.node.setPosition(-115, 294, 0);
      this.rankProgress.node.getComponent(UITransform)?.setContentSize(370, 14);
    }
    if (this.lifeLabel?.node) {
      this.lifeLabel.node.setPosition(-115, 264, 0);
      this.lifeLabel.fontSize = 19;
    }
    if (this.lifeProgress?.node) {
      this.lifeProgress.node.setPosition(-115, 240, 0);
      this.lifeProgress.node.getComponent(UITransform)?.setContentSize(370, 14);
    }

    if (this.storyLabel?.node) {
      this.storyLabel.node.setPosition(0, 104, 0);
      this.storyLabel.node.getComponent(UITransform)?.setContentSize(610, 186);
      this.storyLabel.fontSize = 21;
      this.storyLabel.color = new Color().fromHEX(THEME_COLORS.INK_PRIMARY);
    }

    if (this.relicLabel?.node) {
      this.relicLabel.node.setPosition(0, -148, 0);
      this.relicLabel.node.getComponent(UITransform)?.setContentSize(604, 42);
      this.relicLabel.fontSize = 20;
    }
    if (this.historyLabel?.node) {
      this.historyLabel.node.setPosition(0, -280, 0);
      this.historyLabel.node.getComponent(UITransform)?.setContentSize(616, 198);
      this.historyLabel.fontSize = 19;
      this.historyLabel.color = new Color().fromHEX(THEME_COLORS.INK_SECONDARY);
    }

    // 3. 按钮全部升级为鎏金双线印牌（去除平庸长方形）
    const stylePill = (btnNode: Node | null | undefined, x: number, y: number, w: number, h: number, fillHex: string, borderHex: string, textHex: string): void => {
      if (!btnNode) return;
      btnNode.setPosition(x, y, 0);
      btnNode.getComponent(UITransform)?.setContentSize(w, h);
      const sp = btnNode.getComponent(Sprite);
      if (sp) {
        sp.color = new Color(255, 255, 255, 255);
        sp.spriteFrame = null;
        sp.enabled = false;
      }
      let bg = btnNode.getChildByName('DaoPillBg');
      if (!bg) {
        bg = new Node('DaoPillBg');
        bg.layer = btnNode.layer;
        bg.addComponent(UITransform).setContentSize(w, h);
        btnNode.addChild(bg);
        (bg as unknown as { setSiblingIndex?: (i: number) => void }).setSiblingIndex?.(0);
      }
      const g = bg.getComponent(Graphics) ?? bg.addComponent(Graphics);
      g.clear();
      const r = Math.round(h * 0.44);
      g.fillColor = new Color().fromHEX(fillHex);
      g.roundRect(-w / 2, -h / 2, w, h, r);
      g.fill();
      g.strokeColor = new Color().fromHEX(borderHex);
      g.lineWidth = 2;
      g.roundRect(-w / 2 + 1, -h / 2 + 1, w - 2, h - 2, Math.max(4, r - 1));
      g.stroke();

      const lbl = btnNode.getChildByName(`${btnNode.name}Text`)?.getComponent(Label)
        ?? btnNode.children.find(c => c.getComponent(Label))?.getComponent(Label)
        ?? btnNode.getComponent(Label);
      if (lbl) {
        lbl.color = new Color().fromHEX(textHex);
        lbl.fontSize = 20;
        if (lbl.node !== btnNode) {
          lbl.node.setPosition(0, 0, 0);
          lbl.node.getComponent(UITransform)?.setContentSize(w - 12, h - 4);
          (lbl.node as unknown as { setSiblingIndex?: (i: number) => void }).setSiblingIndex?.(btnNode.children.length - 1);
        }
      }
    };

    stylePill(this.sanctumBtnNode, 224, 344, 174, 48, '#246668', '#D4A84E', '#FAF6EC');
    stylePill(this.backToCreationButton?.node, 224, 276, 174, 44, '#FCF7EA', '#A62D26', '#A62D26');
    stylePill(this.claimButton?.node, -206, -42, 198, 52, '#246668', '#D4A84E', '#FAF6EC');
    stylePill(this.sitOutButton?.node, 0, -42, 186, 52, '#FCF7EA', '#C6A468', '#22201D');
    stylePill(this.reincarnateButton?.node, 206, -42, 198, 52, '#A62D26', '#E0B866', '#FAF6EC');
  }

  onClickDaoSanctum(): void {
    PaperModalLayer.showMenu(notice => {
      const engine = GameApp.instance?.engine;
      if (!engine) return { title: '问心洞天谱', body: '', actions: [] };
      const s = engine.state;
      return {
        title: '照胆问心 · 五大洞天谱',
        body: engine.getDaoSanctumSummary(notice),
        actions: [
          { label: '照胆斩心魔', enabled: s.legacy.gens > 0 && !s.mirror.done, run: () => engine.challengeInnerDemon().message },
          { label: `青华洞天(${s.dt.qing}/3)`, enabled: true, run: () => engine.upgradeDongtian('qing').message },
          { label: `朱明洞天(${s.dt.zhu}/3)`, enabled: true, run: () => engine.upgradeDongtian('zhu').message },
          { label: `素灵洞天(${s.dt.su}/3)`, enabled: true, run: () => engine.upgradeDongtian('su').message },
          { label: `玄冥洞天(${s.dt.xuan}/3)`, enabled: true, run: () => engine.upgradeDongtian('xuan').message },
          { label: `黄庭洞天(${s.dt.huang}/3)`, enabled: true, run: () => engine.upgradeDongtian('huang').message },
        ],
      };
    });
  }

  onClickBackToCreation(): void {
    PaperModalLayer.showConfirm('重开仙途将清空当前存档，是否确认？', () => {
      GameApp.instance?.returnToCreation();
    });
  }

  protected override refresh(): void {
    super.refresh();
    const engine = GameApp.instance?.engine;
    if (!engine) return;
    const view = engine.getStoryView();
    if (this.rankLabel) this.rankLabel.string = view.rankText;
    if (this.rankProgress) this.rankProgress.progress = view.rankProgress;
    if (this.historyLabel) this.historyLabel.string = `前世留痕\n${view.historyText}`;
    if (this.relicLabel) {
      this.relicLabel.string = view.relicText;
      this.relicLabel.color = new Color().fromHEX(engine.state.legacy.relic ? THEME_COLORS.GOLD : THEME_COLORS.INK_MUTE);
    }
    if (this.backToCreationButton) this.backToCreationButton.interactable = true;
  }
}
