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

  /**
   * 仙途页彻底告别纯文字墙：
   * 1. 隐藏「回到创角」避免误触与视觉干扰；
   * 2. 上半屏绘制可视化【九霄境界天梯图】（炼气→筑基→金丹→元婴→化神→合体→飞升 发光节点与云路）；
   * 3. 下半屏精简呈现当章核心进度与「问心洞天 / 记下章回 / 轮回转世」印牌。
   */
  private applyDaoPathSkins(): void {
    if (this.styled || typeof UITransform !== 'function' || typeof Graphics !== 'function') return;
    this.styled = true;

    // 隐藏「回到创角」按钮（放仙途页太违和）与冗长历史大段文字墙
    if (this.backToCreationButton?.node) this.backToCreationButton.node.active = false;
    if (this.historyLabel?.node) this.historyLabel.node.active = false;
    if (this.relicLabel?.node) this.relicLabel.node.active = false;
    if (this.lifeLabel?.node) this.lifeLabel.node.active = false;
    if (this.lifeProgress?.node) this.lifeProgress.node.active = false;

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

    // 1. 绘制可视化【九霄境界天梯图】（7 大境界石阶节点 + 灵脉连线 + 当前境界发光信标）
    const engine = GameApp.instance?.engine;
    const rank = engine?.state.rank ?? 0;
    const curStage = rank < 9 ? 0 : rank < 12 ? 1 : rank < 15 ? 2 : rank < 18 ? 3 : rank < 21 ? 4 : rank < 24 ? 5 : 6;
    const stages: Array<{ name: string; x: number; y: number }> = [
      { name: '炼气', x: -210, y: 125 },
      { name: '筑基', x: -70, y: 185 },
      { name: '金丹', x: 110, y: 145 },
      { name: '元婴', x: 215, y: 245 },
      { name: '化神', x: 55, y: 295 },
      { name: '合体', x: -135, y: 315 },
      { name: '飞升', x: 0, y: 392 },
    ];

    if (bgLayer) {
      const g = bgLayer.getComponent(Graphics) ?? bgLayer.addComponent(Graphics);
      g.clear();
      // 连线灵脉（已达玉青，未达淡墨虚感）
      for (let i = 0; i < stages.length - 1; i++) {
        const a = stages[i];
        const b = stages[i + 1];
        const reached = i < curStage;
        g.strokeColor = reached ? new Color(40, 132, 128, 220) : new Color(160, 148, 126, 135);
        g.lineWidth = reached ? 4 : 2.2;
        g.moveTo(a.x, a.y);
        g.lineTo(b.x, b.y);
        g.stroke();
      }
      // 7 枚境界云台圆点
      stages.forEach((st, idx) => {
        const isCur = idx === curStage;
        const done = idx < curStage;
        if (isCur) {
          g.fillColor = new Color(166, 45, 38, 48);
          g.circle(st.x, st.y, 44);
          g.fill();
        }
        g.fillColor = isCur
          ? new Color(166, 45, 38, 238)
          : done
            ? new Color(42, 118, 116, 230)
            : new Color(248, 244, 234, 228);
        g.circle(st.x, st.y, isCur ? 30 : 25);
        g.fill();
        g.strokeColor = isCur || done ? new Color(220, 182, 108, 235) : new Color(176, 160, 132, 185);
        g.lineWidth = isCur ? 2.6 : 1.6;
        g.circle(st.x, st.y, isCur ? 30 : 25);
        g.stroke();

        // 节点内境界名
        const tagName = `LadderNode_${idx}`;
        let lblNode = bgLayer!.getChildByName(tagName);
        if (!lblNode) {
          lblNode = new Node(tagName);
          lblNode.layer = bgLayer!.layer;
          lblNode.addComponent(UITransform).setContentSize(64, 28);
          bgLayer!.addChild(lblNode);
        }
        lblNode.setPosition(st.x, st.y, 0);
        const l = lblNode.getComponent(Label) ?? lblNode.addComponent(Label);
        l.string = st.name;
        l.fontSize = isCur ? 20 : 17;
        l.color = new Color().fromHEX(isCur || done ? '#FAF6EC' : THEME_COLORS.INK_SECONDARY);
      });

      // 底部紧凑章回宣纸卡片（只占下方 1/3，给天梯留出 2/3 呼吸空间）
      g.fillColor = new Color(252, 248, 238, 224);
      g.roundRect(-330, -340, 660, 320, 16);
      g.fill();
      g.strokeColor = new Color(198, 164, 104, 170);
      g.lineWidth = 1.6;
      g.roundRect(-329, -339, 658, 318, 15);
      g.stroke();
    }

    if (this.generationLabel?.node) {
      this.generationLabel.node.setPosition(-210, 410, 0);
      this.generationLabel.fontSize = 19;
      this.generationLabel.color = new Color().fromHEX(THEME_COLORS.GOLD);
    }
    if (this.rankLabel?.node) {
      this.rankLabel.node.setPosition(0, -54, 0);
      this.rankLabel.fontSize = 19;
      this.rankLabel.color = new Color().fromHEX(THEME_COLORS.INK_PRIMARY);
    }
    if (this.rankProgress?.node) {
      this.rankProgress.node.setPosition(0, -82, 0);
      this.rankProgress.node.getComponent(UITransform)?.setContentSize(520, 12);
    }
    if (this.storyLabel?.node) {
      this.storyLabel.node.setPosition(0, -172, 0);
      this.storyLabel.node.getComponent(UITransform)?.setContentSize(590, 168);
      this.storyLabel.fontSize = 18;
      this.storyLabel.color = new Color().fromHEX(THEME_COLORS.INK_PRIMARY);
    }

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
      g.lineWidth = 1.6;
      g.roundRect(-w / 2 + 1, -h / 2 + 1, w - 2, h - 2, Math.max(4, r - 1));
      g.stroke();

      const lbl = btnNode.getChildByName(`${btnNode.name}Text`)?.getComponent(Label)
        ?? btnNode.children.find(c => c.getComponent(Label))?.getComponent(Label)
        ?? btnNode.getComponent(Label);
      if (lbl) {
        lbl.color = new Color().fromHEX(textHex);
        lbl.fontSize = 19;
        if (lbl.node !== btnNode) {
          lbl.node.setPosition(0, 0, 0);
          lbl.node.getComponent(UITransform)?.setContentSize(w - 12, h - 4);
          (lbl.node as unknown as { setSiblingIndex?: (i: number) => void }).setSiblingIndex?.(btnNode.children.length - 1);
        }
      }
    };

    stylePill(this.sanctumBtnNode, 224, 405, 166, 44, '#2B6E6E', '#C6A86C', '#FAF6EC');
    stylePill(this.claimButton?.node, -200, -288, 186, 48, '#2B6E6E', '#C6A86C', '#FAF6EC');
    stylePill(this.sitOutButton?.node, 0, -288, 176, 48, '#FAF6EC', '#C6A468', '#22201D');
    stylePill(this.reincarnateButton?.node, 200, -288, 186, 48, '#A62D26', '#D6B06C', '#FAF6EC');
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
