import { _decorator, Component, Label, Node, UITransform } from 'cc';
import { RANKS } from '../data/GameConfigs';
import { GONGS, WU_TREE } from '../data/ProgressionData';
import { gongCost, wuCostOf } from '../core/ProgressionMath';
import { ART_132 } from './ArtRegistry';
import { GameApp } from './GameApp';
import { InkMotion } from './InkMotion';
import {
  PACK_COLORS,
  buildSubPageShell,
  clearChildren,
  createLabelNode,
  createPillButton,
  getTierFrameSprite,
  setCustomSprite,
  setSlicedSprite,
  setSubOverlayOpen,
} from './SubViewKit';

const { ccclass } = _decorator;

/** 藏经阁独立可视化子页面（全部采用新版 132 资产九宫格与竹简神通图标，严禁 Graphics 画框）。 */
@ccclass('LibrarySubView')
export class LibrarySubView extends Component {
  private static active: LibrarySubView | null = null;

  private notice = '';
  private built = false;
  private titleLabel: Label | null = null;
  private subLabel: Label | null = null;
  private noticeLabel: Label | null = null;
  private bodyRoot: Node | null = null;

  public static open(parentNode: Node): void {
    if (typeof UITransform !== 'function') return;
    if (!this.active || !this.active.isValid) {
      const host = new Node('LibrarySubViewHost');
      host.layer = parentNode.layer;
      parentNode.addChild(host);
      this.active = host.addComponent(LibrarySubView);
    }
    const inst = this.active;
    inst.node.active = true;
    setSubOverlayOpen('library', true);
    (inst.node as unknown as { setSiblingIndex?: (i: number) => void }).setSiblingIndex?.(
      Math.max(0, (inst.node.parent?.children.length ?? 1) - 1),
    );
    inst.notice = '';
    inst.buildOnce();
    inst.render();
    InkMotion.fadeIn(inst.node, 0.18);
  }

  public close(): void {
    setSubOverlayOpen('library', false);
    this.node.active = false;
  }

  private buildOnce(): void {
    if (this.built) return;
    this.built = true;
    const shell = buildSubPageShell(this.node, '清虚藏经阁 · 功法悟道', '', () => this.close(), ART_132.scenes.cangjingge);
    this.titleLabel = shell.titleLabel;
    this.subLabel = shell.subLabel;
    this.noticeLabel = shell.noticeLabel;
    this.bodyRoot = shell.bodyRoot;
  }

  private render(): void {
    const engine = GameApp.instance?.engine;
    if (!engine || !this.bodyRoot) return;
    const s = engine.state;
    if (this.titleLabel) this.titleLabel.string = '清虚藏经阁 · 功法与悟道';
    if (this.subLabel) {
      this.subLabel.string = `灵石 ${Math.floor(s.stone)}  ·  悟道值 ${Math.floor(s.wisdom)}  ·  境界：${RANKS[s.rank] ?? '炼气'}`;
    }
    if (this.noticeLabel) {
      this.noticeLabel.string = this.notice || '修习上乘功法提升周天吐纳速率，参悟三道真意强化破境、丹道与锋芒';
    }

    clearChildren(this.bodyRoot);

    createLabelNode(this.bodyRoot, 'Sec1', '【镇派心法】消耗灵石修习，永久提升修炼速度', {
      x: -96,
      y: 398,
      w: 460,
      h: 28,
      fontSize: 17,
      colorHex: PACK_COLORS.INK,
    });

    const gongIcons = [
      ART_132.weaponsGear.itemYujian,
      ART_132.skillsArts.sklTuna,
      ART_132.skillsArts.sklYuanshen,
    ];
    GONGS.forEach((g, idx) => {
      const cy = 316 - idx * 114;
      const lv = s[g.id];
      const unlocked = s.rank >= g.unlock;
      const cost = gongCost(s, g.id);
      const canUp = !s.zuo && unlocked && lv < g.max && s.stone >= cost;

      const row = new Node(`GongCard_${g.id}`);
      row.layer = this.bodyRoot!.layer;
      row.setPosition(0, cy, 0);
      setSlicedSprite(row, ART_132.ui.cardPaper, 646, 100, unlocked ? '#FFFFFF' : '#DFD8CA');
      this.bodyRoot!.addChild(row);

      const frame = new Node('Frame');
      frame.layer = row.layer;
      frame.setPosition(-270, 0, 0);
      setSlicedSprite(frame, getTierFrameSprite((idx + 1) * 2), 68, 68);
      row.addChild(frame);

      const icon = new Node('Icon');
      icon.layer = row.layer;
      icon.setPosition(-270, 0, 0);
      setCustomSprite(icon, gongIcons[idx % gongIcons.length], 52, 52);
      row.addChild(icon);

      createLabelNode(row, 'Title', `${g.name}  Lv.${lv}/${g.max}`, {
        x: -44,
        y: 22,
        w: 360,
        h: 28,
        fontSize: 19,
        colorHex: PACK_COLORS.INK,
      });
      const subText = !unlocked
        ? `需踏入【${RANKS[g.unlock] ?? '更高境界'}】解锁参悟`
        : lv >= g.max
          ? '此卷心法已臻十重圆满！'
          : `每重加速修炼 · 下重需灵石 ${cost}`;
      createLabelNode(row, 'Sub', subText, {
        x: -44,
        y: -16,
        w: 372,
        h: 24,
        fontSize: 13,
        colorHex: unlocked ? PACK_COLORS.INK_SUB : PACK_COLORS.CINNABAR,
      });

      createPillButton(row, 'BtnUpGong', !unlocked ? '未解锁' : (lv >= g.max ? '已圆满' : '修习升级'), {
        x: 230,
        y: 0,
        w: 146,
        h: 44,
        fontSize: 16,
        variant: 'celadon',
        enabled: canUp,
        onClick: () => {
          this.notice = engine.upgradeGongById(g.id).message;
          this.render();
        },
      });
    });

    createLabelNode(this.bodyRoot, 'Sec2', '【大道悟真】消耗悟道值，参透三脉大道', {
      x: -116,
      y: -14,
      w: 420,
      h: 28,
      fontSize: 17,
      colorHex: PACK_COLORS.INK,
    });

    const wuMeta: Array<{ id: 'sword' | 'dan' | 'array'; name: string; desc: string; icon: string }> = [
      { id: 'sword', name: '悟道 · 锋芒剑意', desc: '每重永久提升全战力', icon: ART_132.skillsArts.sklJianqizhan },
      { id: 'dan', name: '悟道 · 丹道归一', desc: '每重永久提升炼丹与修炼收益', icon: ART_132.skillsArts.sklDanhuo },
      { id: 'array', name: '悟道 · 地脉阵纹', desc: '每重永久提升灵石与洞府灵脉产出', icon: ART_132.skillsArts.sklBaguazhen },
    ];
    wuMeta.forEach((w, idx) => {
      const cy = -98 - idx * 114;
      const lv = s.wu[w.id] || 0;
      const cfg = WU_TREE[w.id];
      const max = 5;
      const cost = wuCostOf(s, w.id);
      const canUp = !s.zuo && lv < max && s.wisdom >= cost;
      const stars = '★'.repeat(lv) + '☆'.repeat(Math.max(0, max - lv));

      const row = new Node(`WuCard_${w.id}`);
      row.layer = this.bodyRoot!.layer;
      row.setPosition(0, cy, 0);
      setSlicedSprite(row, ART_132.ui.cardPaper, 646, 100);
      this.bodyRoot!.addChild(row);

      const frame = new Node('Frame');
      frame.layer = row.layer;
      frame.setPosition(-270, 0, 0);
      setSlicedSprite(frame, ART_132.ui.frameGold, 68, 68);
      row.addChild(frame);

      const icon = new Node('Icon');
      icon.layer = row.layer;
      icon.setPosition(-270, 0, 0);
      setCustomSprite(icon, w.icon, 52, 52);
      row.addChild(icon);

      createLabelNode(row, 'Title', `${cfg?.name ?? w.name}  ${stars}`, {
        x: -44,
        y: 22,
        w: 360,
        h: 28,
        fontSize: 18,
        colorHex: PACK_COLORS.INK,
      });
      createLabelNode(row, 'Sub', `${w.desc}${lv < max ? ` · 参悟需 ${cost} 悟道值` : ' · 已大圆满'}`, {
        x: -44,
        y: -16,
        w: 372,
        h: 24,
        fontSize: 13,
        colorHex: PACK_COLORS.INK_SUB,
      });

      createPillButton(row, 'BtnWu', lv >= max ? '已圆满' : `参悟(${cost})`, {
        x: 230,
        y: 0,
        w: 146,
        h: 44,
        fontSize: 16,
        variant: 'cinnabar',
        enabled: canUp,
        onClick: () => {
          this.notice = engine.upgradeWuTree(w.id).message;
          this.render();
        },
      });
    });
  }
}
