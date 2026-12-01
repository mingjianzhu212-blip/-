import { _decorator, Component, Graphics, Label, Node, UITransform } from 'cc';
import { RANKS } from '../data/GameConfigs';
import { GONGS, WU_TREE } from '../data/ProgressionData';
import { ART_MANIFEST, THEME_COLORS } from '../data/ThemeTokens';
import { gongCost, wuCostOf } from '../core/ProgressionMath';
import { GameApp } from './GameApp';
import { InkMotion } from './InkMotion';
import {
  buildSubPageShell,
  clearChildren,
  createLabelNode,
  createPillButton,
  drawCardBox,
  setCustomSprite,
} from './SubViewKit';

const { ccclass } = _decorator;

/** 藏经阁独立可视化子页面（三大镇派功法 + 三大悟道真意全图标卡片）。 */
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
    if (typeof UITransform !== 'function' || typeof Graphics !== 'function') return;
    if (!this.active || !this.active.isValid) {
      const host = new Node('LibrarySubViewHost');
      host.layer = parentNode.layer;
      parentNode.addChild(host);
      this.active = host.addComponent(LibrarySubView);
    }
    const inst = this.active;
    inst.node.active = true;
    (inst.node as unknown as { setSiblingIndex?: (i: number) => void }).setSiblingIndex?.(
      Math.max(0, (inst.node.parent?.children.length ?? 1) - 1),
    );
    inst.notice = '';
    inst.buildOnce();
    inst.render();
    InkMotion.fadeIn(inst.node, 0.18);
  }

  public close(): void {
    this.node.active = false;
  }

  private buildOnce(): void {
    if (this.built) return;
    this.built = true;
    const shell = buildSubPageShell(this.node, '清虚藏经阁 · 功法悟道', '', () => this.close());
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
      fontSize: 18,
      colorHex: THEME_COLORS.INK_PRIMARY,
    });

    const gongIcons = [ART_MANIFEST.ui.bldXiu, ART_MANIFEST.ui.sit, ART_MANIFEST.ui.tabDongfu];
    GONGS.forEach((g, idx) => {
      const cy = 316 - idx * 114;
      const lv = s[g.id];
      const unlocked = s.rank >= g.unlock;
      const cost = gongCost(s, g.id);
      const canUp = !s.zuo && unlocked && lv < g.max && s.stone >= cost;

      const row = new Node(`GongCard_${g.id}`);
      row.layer = this.bodyRoot!.layer;
      row.addComponent(UITransform).setContentSize(674, 100);
      row.setPosition(0, cy, 0);
      drawCardBox(row.addComponent(Graphics), 674, 100, {
        radius: 14,
        fillHex: unlocked ? '#FFFDF7' : '#F3EFE6',
        borderHex: canUp ? '#2B6E6E' : '#D5C09A',
      });
      this.bodyRoot!.addChild(row);

      const icon = new Node('Icon');
      icon.layer = row.layer;
      icon.setPosition(-286, 0, 0);
      setCustomSprite(icon, gongIcons[idx % gongIcons.length], 58, 58);
      row.addChild(icon);

      createLabelNode(row, 'Title', `${g.name}  Lv.${lv}/${g.max}`, {
        x: -54,
        y: 22,
        w: 380,
        h: 28,
        fontSize: 20,
        colorHex: THEME_COLORS.INK_PRIMARY,
      });
      const subText = !unlocked
        ? `需踏入【${RANKS[g.unlock] ?? '更高境界'}】解锁参悟`
        : lv >= g.max
          ? '此卷心法已臻十重圆满！'
          : `每重加速修炼 · 下重需灵石 ${cost}`;
      createLabelNode(row, 'Sub', subText, {
        x: -54,
        y: -16,
        w: 390,
        h: 24,
        fontSize: 14,
        colorHex: unlocked ? THEME_COLORS.INK_SECONDARY : THEME_COLORS.CINNABAR,
      });

      createPillButton(row, 'BtnUpGong', !unlocked ? '未解锁' : (lv >= g.max ? '已圆满' : '修习升级'), {
        x: 242,
        y: 0,
        w: 146,
        h: 44,
        fontSize: 17,
        fillHex: '#2B6E6E',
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
      fontSize: 18,
      colorHex: THEME_COLORS.INK_PRIMARY,
    });

    const wuMeta: Array<{ id: 'sword' | 'dan' | 'array'; name: string; desc: string; icon: string }> = [
      { id: 'sword', name: '悟道 · 锋芒剑意', desc: '每重永久提升全战力', icon: ART_MANIFEST.ui.qishi },
      { id: 'dan', name: '悟道 · 丹道归一', desc: '每重永久提升炼丹与修炼收益', icon: ART_MANIFEST.ui.danfang },
      { id: 'array', name: '悟道 · 地脉阵纹', desc: '每重永久提升灵石与洞府灵脉产出', icon: ART_MANIFEST.ui.bldSecret },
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
      row.addComponent(UITransform).setContentSize(674, 100);
      row.setPosition(0, cy, 0);
      drawCardBox(row.addComponent(Graphics), 674, 100, {
        radius: 14,
        fillHex: '#FFFDF7',
        borderHex: canUp ? '#C68B3A' : '#D5C09A',
      });
      this.bodyRoot!.addChild(row);

      const icon = new Node('Icon');
      icon.layer = row.layer;
      icon.setPosition(-286, 0, 0);
      setCustomSprite(icon, w.icon, 56, 56);
      row.addChild(icon);

      createLabelNode(row, 'Title', `${cfg?.name ?? w.name}  ${stars}`, {
        x: -54,
        y: 22,
        w: 380,
        h: 28,
        fontSize: 19,
        colorHex: THEME_COLORS.INK_PRIMARY,
      });
      createLabelNode(row, 'Sub', `${w.desc}${lv < max ? ` · 参悟需 ${cost} 悟道值` : ' · 已大圆满'}`, {
        x: -54,
        y: -16,
        w: 390,
        h: 24,
        fontSize: 14,
        colorHex: THEME_COLORS.INK_SECONDARY,
      });

      createPillButton(row, 'BtnWu', lv >= max ? '已圆满' : `参悟(${cost})`, {
        x: 242,
        y: 0,
        w: 146,
        h: 44,
        fontSize: 17,
        fillHex: '#C68B3A',
        enabled: canUp,
        onClick: () => {
          this.notice = engine.upgradeWuTree(w.id).message;
          this.render();
        },
      });
    });
  }
}
