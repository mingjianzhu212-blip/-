import { _decorator, Button, Color, Component, Graphics, Label, Node, UITransform } from 'cc';
import { ART_MANIFEST, THEME_COLORS } from '../data/ThemeTokens';
import { fieldPerSec, minePerSec } from '../core/ProgressionMath';
import { GameApp } from './GameApp';
import { GuqinAudio } from './GuqinAudio';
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

/**
 * 灵田独立可视化子页面：
 * - 上半区：三方青玉药圃可视化灵田（肥沃灵土、幼苗/成熟青灵草图标、点击播种与收获、一键耕收）
 * - 下半区：百草灵园与玄铁矿脉产出总览与升级营造卡片。
 */
@ccclass('SpiritFieldSubView')
export class SpiritFieldSubView extends Component {
  private static active: SpiritFieldSubView | null = null;

  private notice = '';
  private built = false;
  private titleLabel: Label | null = null;
  private subLabel: Label | null = null;
  private noticeLabel: Label | null = null;
  private bodyRoot: Node | null = null;

  public static open(parentNode: Node): void {
    if (typeof UITransform !== 'function' || typeof Graphics !== 'function') return;
    if (!this.active || !this.active.isValid) {
      const host = new Node('SpiritFieldSubViewHost');
      host.layer = parentNode.layer;
      parentNode.addChild(host);
      this.active = host.addComponent(SpiritFieldSubView);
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
    const shell = buildSubPageShell(this.node, '百草灵园 · 灵田药圃', '', () => this.close());
    this.titleLabel = shell.titleLabel;
    this.subLabel = shell.subLabel;
    this.noticeLabel = shell.noticeLabel;
    this.bodyRoot = shell.bodyRoot;
  }

  private render(): void {
    const engine = GameApp.instance?.engine;
    if (!engine || !this.bodyRoot) return;
    const s = engine.state;
    const fRate = fieldPerSec(s).toFixed(1);
    const mRate = minePerSec(s, Date.now()).toFixed(2);

    if (this.titleLabel) this.titleLabel.string = `百草灵园 Lv.${s.field} · 矿脉 Lv.${s.mine}`;
    if (this.subLabel) {
      this.subLabel.string = `青灵草 ${Math.floor(s.herb)}  ·  百年灵草 ${Math.floor(s.herb100)}  ·  玄铁矿 ${Math.floor(s.ore)}`;
    }
    if (this.noticeLabel) {
      this.noticeLabel.string = this.notice || '点击任意药圃即可播种青灵草，灵气催熟后再次点击收获入库供丹房炼丹';
    }

    clearChildren(this.bodyRoot);

    // 1. 灵田药圃总览与一键耕收
    const topBanner = new Node('FieldTopBanner');
    topBanner.layer = this.bodyRoot.layer;
    topBanner.addComponent(UITransform).setContentSize(674, 90);
    topBanner.setPosition(0, 366, 0);
    drawCardBox(topBanner.addComponent(Graphics), 674, 90, {
      radius: 14,
      fillHex: '#F9F3E4',
      borderHex: '#C6A468',
    });
    this.bodyRoot.addChild(topBanner);

    const iconTop = new Node('FieldTopIcon');
    iconTop.layer = topBanner.layer;
    iconTop.setPosition(-286, 0, 0);
    setCustomSprite(iconTop, ART_MANIFEST.ui.lingtian, 58, 58);
    topBanner.addChild(iconTop);

    createLabelNode(topBanner, 'BannerTitle', '三方聚灵药圃（青灵草瞬息催熟）', {
      x: -74,
      y: 16,
      w: 350,
      h: 28,
      fontSize: 19,
      colorHex: THEME_COLORS.INK_PRIMARY,
    });
    createLabelNode(topBanner, 'BannerSub', `灵园聚石 +${fRate}/秒  ·  玄铁矿脉 +${mRate}/秒`, {
      x: -74,
      y: -18,
      w: 350,
      h: 24,
      fontSize: 15,
      colorHex: THEME_COLORS.JADE,
    });

    createPillButton(topBanner, 'BtnOneClickFarm', '一键耕收', {
      x: 232,
      y: 0,
      w: 156,
      h: 46,
      fontSize: 18,
      fillHex: '#2B6E6E',
      borderHex: '#C6A468',
      enabled: !s.zuo,
      onClick: () => {
        let planted = 0;
        let harvested = 0;
        for (let i = 0; i < 3; i++) {
          const before = s.plots[i];
          const r = engine.interactPlot(i);
          if (r.ok) {
            if (before === 0) planted++;
            else harvested++;
          }
        }
        GuqinAudio.playBell(false);
        this.notice = harvested > 0
          ? `一键收获 ${harvested} 块灵田，青灵草 +${harvested * 2}${planted > 0 ? `，并补种 ${planted} 块` : ''}！`
          : `已在 ${planted} 块灵田播下青灵草，再点即可收获！`;
        this.render();
      },
    });

    // 2. 三块大尺寸可视化灵田药圃卡片（横向 3 列）
    const plotNames = ['东坡青玉圃', '中庭聚灵圃', '西崖百草圃'];
    for (let i = 0; i < 3; i++) {
      const stateVal = s.plots[i] ?? 0;
      const px = (i - 1) * 226;
      const card = new Node(`PlotCard_${i}`);
      card.layer = this.bodyRoot.layer;
      card.addComponent(UITransform).setContentSize(212, 316);
      card.setPosition(px, 144, 0);
      drawCardBox(card.addComponent(Graphics), 212, 316, {
        radius: 16,
        fillHex: stateVal === 1 ? '#EFF7F1' : '#FFFDF7',
        borderHex: stateVal === 1 ? '#2B6E6E' : '#C6A468',
        lineWidth: stateVal === 1 ? 2.2 : 1.5,
      });
      card.addComponent(Button);
      card.on(Button.EventType.CLICK, () => {
        GuqinAudio.playWoodblock();
        this.notice = engine.interactPlot(i).message;
        this.render();
      });
      InkMotion.bindPressScale(card);
      this.bodyRoot.addChild(card);

      createLabelNode(card, 'PlotTitle', plotNames[i], {
        y: 128,
        w: 190,
        h: 28,
        fontSize: 18,
        colorHex: THEME_COLORS.INK_PRIMARY,
      });

      // 灵土圆坛视觉
      const soil = new Node('SoilDisc');
      soil.layer = card.layer;
      soil.addComponent(UITransform).setContentSize(134, 134);
      soil.setPosition(0, 26, 0);
      const sg = soil.addComponent(Graphics);
      sg.fillColor = stateVal === 1 ? new Color(43, 128, 112, 46) : new Color(188, 166, 128, 52);
      sg.circle(0, 0, 62);
      sg.fill();
      sg.strokeColor = stateVal === 1 ? new Color(43, 118, 114, 185) : new Color(192, 168, 128, 175);
      sg.lineWidth = 1.6;
      sg.circle(0, 0, 62);
      sg.stroke();
      card.addChild(soil);

      const herbIcon = new Node('PlotSprite');
      herbIcon.layer = card.layer;
      herbIcon.setPosition(0, 26, 0);
      setCustomSprite(herbIcon, stateVal === 1 ? ART_MANIFEST.ui.icHerb : ART_MANIFEST.ui.lingtian, 82, 82);
      card.addChild(herbIcon);

      createLabelNode(card, 'PlotState', stateVal === 1 ? '青灵草已成熟（+2）' : '灵土闲置 · 可播种', {
        y: -66,
        w: 194,
        h: 26,
        fontSize: 15,
        colorHex: stateVal === 1 ? THEME_COLORS.JADE : THEME_COLORS.INK_SECONDARY,
      });

      createPillButton(card, 'BtnPlotAct', stateVal === 1 ? '采摘收获' : '播下灵种', {
        y: -118,
        w: 154,
        h: 42,
        fontSize: 17,
        fillHex: stateVal === 1 ? '#C68B3A' : '#2B6E6E',
        enabled: !s.zuo,
        onClick: () => {
          this.notice = engine.interactPlot(i).message;
          this.render();
        },
      });
    }

    // 3. 下半区：洞府灵脉设施营造卡片（聚灵洞府 / 百草灵园 / 玄铁矿脉）
    const facilities: Array<{ id: 'cave' | 'field' | 'mine'; title: string; lv: number; max: number; desc: string; icon: string }> = [
      { id: 'field', title: `百草灵园 Lv.${s.field}/30`, lv: s.field, max: 30, desc: '扩建药圃灵脉，大幅提升灵田灵石产出与采药底蕴', icon: ART_MANIFEST.ui.icHerb },
      { id: 'mine', title: `玄铁矿脉 Lv.${s.mine}/30`, lv: s.mine, max: 30, desc: '深凿洞府玄铁矿脉，源源不断产出炼器所需矿石', icon: ART_MANIFEST.ui.icOre },
      { id: 'cave', title: `聚灵洞府 Lv.${s.cave}/20`, lv: s.cave, max: 20, desc: '增厚洞府聚灵阵法，全面加快打坐与周天吐纳速率', icon: ART_MANIFEST.ui.tabDongfu },
    ];
    facilities.forEach((f, idx) => {
      const cy = -92 - idx * 116;
      const row = new Node(`FacRow_${f.id}`);
      row.layer = this.bodyRoot!.layer;
      row.addComponent(UITransform).setContentSize(674, 102);
      row.setPosition(0, cy, 0);
      drawCardBox(row.addComponent(Graphics), 674, 102, {
        radius: 14,
        fillHex: '#FFFDF7',
        borderHex: '#D5C09A',
      });
      this.bodyRoot!.addChild(row);

      const icon = new Node('Icon');
      icon.layer = row.layer;
      icon.setPosition(-286, 0, 0);
      setCustomSprite(icon, f.icon, 56, 56);
      row.addChild(icon);

      createLabelNode(row, 'Title', f.title, {
        x: -54,
        y: 20,
        w: 380,
        h: 28,
        fontSize: 19,
        colorHex: THEME_COLORS.INK_PRIMARY,
      });
      createLabelNode(row, 'Desc', f.desc, {
        x: -54,
        y: -18,
        w: 392,
        h: 26,
        fontSize: 14,
        colorHex: THEME_COLORS.INK_MUTE,
      });

      createPillButton(row, 'BtnUp', f.lv >= f.max ? '已满级' : '升级营造', {
        x: 244,
        y: 0,
        w: 144,
        h: 44,
        fontSize: 17,
        fillHex: '#8C5E1F',
        enabled: !s.zuo && f.lv < f.max,
        onClick: () => {
          this.notice = engine.upgradeBuilding(f.id).message;
          this.render();
        },
      });
    });
  }
}
