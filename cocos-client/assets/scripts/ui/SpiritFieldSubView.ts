import { _decorator, Button, Component, Label, Node, UITransform } from 'cc';
import { fieldPerSec, minePerSec } from '../core/ProgressionMath';
import { ART_132 } from './ArtRegistry';
import { GameApp } from './GameApp';
import { GuqinAudio } from './GuqinAudio';
import { InkMotion } from './InkMotion';
import {
  PACK_COLORS,
  buildSubPageShell,
  clearChildren,
  createLabelNode,
  createPillButton,
  setCustomSprite,
  setSlicedSprite,
  setSubOverlayOpen,
} from './SubViewKit';

const { ccclass } = _decorator;

/** 灵田独立可视化子页面（全部采用新版 132 资产九宫格与实景 bg_06_lingtian 贴图，严禁 Graphics 画框）。 */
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
    if (typeof UITransform !== 'function') return;
    if (!this.active || !this.active.isValid) {
      const host = new Node('SpiritFieldSubViewHost');
      host.layer = parentNode.layer;
      parentNode.addChild(host);
      this.active = host.addComponent(SpiritFieldSubView);
    }
    const inst = this.active;
    inst.node.active = true;
    setSubOverlayOpen('field', true);
    (inst.node as unknown as { setSiblingIndex?: (i: number) => void }).setSiblingIndex?.(
      Math.max(0, (inst.node.parent?.children.length ?? 1) - 1),
    );
    inst.notice = '';
    inst.buildOnce();
    inst.render();
    InkMotion.fadeIn(inst.node, 0.18);
  }

  public close(): void {
    setSubOverlayOpen('field', false);
    this.node.active = false;
  }

  private buildOnce(): void {
    if (this.built) return;
    this.built = true;
    const shell = buildSubPageShell(this.node, '百草灵园 · 灵田药圃', '', () => this.close(), ART_132.scenes.lingtian);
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

    const topBanner = new Node('FieldTopBanner');
    topBanner.layer = this.bodyRoot.layer;
    topBanner.setPosition(0, 366, 0);
    setSlicedSprite(topBanner, ART_132.ui.cardPaper, 646, 92);
    this.bodyRoot.addChild(topBanner);

    const iconTop = new Node('FieldTopIcon');
    iconTop.layer = topBanner.layer;
    iconTop.setPosition(-270, 0, 0);
    setCustomSprite(iconTop, ART_132.navBuildings.bldLingtian, 56, 56);
    topBanner.addChild(iconTop);

    createLabelNode(topBanner, 'BannerTitle', '三方聚灵药圃（青灵草瞬息催熟）', {
      x: -66,
      y: 16,
      w: 336,
      h: 28,
      fontSize: 18,
      colorHex: PACK_COLORS.INK,
    });
    createLabelNode(topBanner, 'BannerSub', `灵园聚石 +${fRate}/秒  ·  玄铁矿脉 +${mRate}/秒`, {
      x: -66,
      y: -18,
      w: 336,
      h: 24,
      fontSize: 14,
      colorHex: PACK_COLORS.CELADON,
    });

    createPillButton(topBanner, 'BtnOneClickFarm', '一键耕收', {
      x: 222,
      y: 0,
      w: 150,
      h: 46,
      fontSize: 18,
      variant: 'celadon',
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

    const plotNames = ['东坡青玉圃', '中庭聚灵圃', '西崖百草圃'];
    for (let i = 0; i < 3; i++) {
      const stateVal = s.plots[i] ?? 0;
      const px = (i - 1) * 216;
      const card = new Node(`PlotCard_${i}`);
      card.layer = this.bodyRoot.layer;
      card.setPosition(px, 144, 0);
      setSlicedSprite(card, ART_132.ui.cardPaper, 204, 310);
      card.addComponent(Button);
      card.on(Button.EventType.CLICK, () => {
        GuqinAudio.playWoodblock();
        this.notice = engine.interactPlot(i).message;
        this.render();
      });
      InkMotion.bindPressScale(card);
      this.bodyRoot.addChild(card);

      const bgImg = new Node('FieldBg');
      bgImg.layer = card.layer;
      bgImg.setPosition(0, 24, 0);
      const plotArt = stateVal < 0
        ? ART_132.ui.plotLocked
        : stateVal === 0
          ? ART_132.ui.plotEmpty
          : stateVal === 1
            ? ART_132.ui.plotReady
            : ART_132.ui.plotGrowing;
      setCustomSprite(bgImg, plotArt, 176, 114);
      card.addChild(bgImg);

      createLabelNode(card, 'PlotTitle', plotNames[i], {
        y: 124,
        w: 184,
        h: 28,
        fontSize: 17,
        colorHex: PACK_COLORS.INK,
      });

      const herbIcon = new Node('PlotSprite');
      herbIcon.layer = card.layer;
      herbIcon.setPosition(0, 26, 0);
      herbIcon.active = stateVal === 1;
      setCustomSprite(herbIcon, ART_132.pillsHerbs.herbLingzhi, 54, 54);
      card.addChild(herbIcon);

      createLabelNode(card, 'PlotState', stateVal === 1 ? '青灵草已成熟（+2）' : '灵土闲置 · 可播种', {
        y: -66,
        w: 188,
        h: 26,
        fontSize: 14,
        colorHex: stateVal === 1 ? PACK_COLORS.CELADON : PACK_COLORS.INK_SUB,
      });

      createPillButton(card, 'BtnPlotAct', stateVal === 1 ? '采摘收获' : '播下灵种', {
        y: -116,
        w: 152,
        h: 44,
        fontSize: 16,
        variant: stateVal === 1 ? 'cinnabar' : 'celadon',
        enabled: !s.zuo,
        onClick: () => {
          this.notice = engine.interactPlot(i).message;
          this.render();
        },
      });
    }

    const facilities: Array<{ id: 'cave' | 'field' | 'mine'; title: string; lv: number; max: number; desc: string; icon: string }> = [
      { id: 'field', title: `百草灵园 Lv.${s.field}/30`, lv: s.field, max: 30, desc: '扩建药圃灵脉，大幅提升灵田灵石产出与采药底蕴', icon: ART_132.pillsHerbs.herbQinglian },
      { id: 'mine', title: `玄铁矿脉 Lv.${s.mine}/30`, lv: s.mine, max: 30, desc: '深凿洞府玄铁矿脉，源源不断产出炼器所需矿石', icon: ART_132.pillsHerbs.matXianyu },
      { id: 'cave', title: `聚灵洞府 Lv.${s.cave}/20`, lv: s.cave, max: 20, desc: '增厚洞府聚灵阵法，全面加快打坐与周天吐纳速率', icon: ART_132.navBuildings.navDongfu },
    ];
    facilities.forEach((f, idx) => {
      const cy = -92 - idx * 116;
      const row = new Node(`FacRow_${f.id}`);
      row.layer = this.bodyRoot!.layer;
      row.setPosition(0, cy, 0);
      setSlicedSprite(row, ART_132.ui.cardPaper, 646, 102);
      this.bodyRoot!.addChild(row);

      const icon = new Node('Icon');
      icon.layer = row.layer;
      icon.setPosition(-270, 0, 0);
      setCustomSprite(icon, f.icon, 56, 56);
      row.addChild(icon);

      createLabelNode(row, 'Title', f.title, {
        x: -46,
        y: 20,
        w: 360,
        h: 28,
        fontSize: 18,
        colorHex: PACK_COLORS.INK,
      });
      createLabelNode(row, 'Desc', f.desc, {
        x: -46,
        y: -18,
        w: 372,
        h: 26,
        fontSize: 13,
        colorHex: PACK_COLORS.INK_SUB,
      });

      createPillButton(row, 'BtnUp', f.lv >= f.max ? '已满级' : '升级营造', {
        x: 228,
        y: 0,
        w: 144,
        h: 44,
        fontSize: 16,
        variant: 'celadon',
        enabled: !s.zuo && f.lv < f.max,
        onClick: () => {
          this.notice = engine.upgradeBuilding(f.id).message;
          this.render();
        },
      });
    });
  }
}
