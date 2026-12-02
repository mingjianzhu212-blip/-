import { _decorator, Component, Label, Node, UITransform } from 'cc';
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
  resolveItemSpritePath,
  setCustomSprite,
  setSlicedSprite,
  setSubOverlayOpen,
} from './SubViewKit';

const { ccclass } = _decorator;

/** 清虚坊市独立可视化子页面（全部采用新版 132 资产九宫格与物品图标，严禁 Graphics 画框）。 */
@ccclass('MarketSubView')
export class MarketSubView extends Component {
  private static active: MarketSubView | null = null;

  private page = 0;
  private notice = '';
  private built = false;
  private titleLabel: Label | null = null;
  private subLabel: Label | null = null;
  private noticeLabel: Label | null = null;
  private bodyRoot: Node | null = null;

  public static open(parentNode: Node): void {
    if (typeof UITransform !== 'function') return;
    if (!this.active || !this.active.isValid) {
      const host = new Node('MarketSubViewHost');
      host.layer = parentNode.layer;
      parentNode.addChild(host);
      this.active = host.addComponent(MarketSubView);
    }
    const inst = this.active;
    inst.node.active = true;
    setSubOverlayOpen('market', true);
    (inst.node as unknown as { setSiblingIndex?: (i: number) => void }).setSiblingIndex?.(
      Math.max(0, (inst.node.parent?.children.length ?? 1) - 1),
    );
    inst.notice = '';
    inst.buildOnce();
    inst.render();
    InkMotion.fadeIn(inst.node, 0.18);
  }

  public close(): void {
    setSubOverlayOpen('market', false);
    this.node.active = false;
  }

  private buildOnce(): void {
    if (this.built) return;
    this.built = true;
    const shell = buildSubPageShell(this.node, '清虚坊市 · 灵宝商行', '', () => this.close(), ART_132.scenes.fangshi);
    this.titleLabel = shell.titleLabel;
    this.subLabel = shell.subLabel;
    this.noticeLabel = shell.noticeLabel;
    this.bodyRoot = shell.bodyRoot;
  }

  private render(): void {
    const engine = GameApp.instance?.engine;
    if (!engine || !this.bodyRoot) return;
    const s = engine.state;
    const rows = engine.getMarketView();
    const perPage = 6;
    const totalPages = Math.max(1, Math.ceil(rows.length / perPage));
    this.page = Math.max(0, Math.min(totalPages - 1, this.page));
    const slice = rows.slice(this.page * perPage, this.page * perPage + perPage);

    if (this.titleLabel) this.titleLabel.string = `清虚坊市 · 灵石 ${Math.floor(s.stone)}`;
    if (this.subLabel) {
      this.subLabel.string = `青灵草 ${Math.floor(s.herb)}  ·  玄铁矿 ${Math.floor(s.ore)}  ·  货架第 ${this.page + 1}/${totalPages} 页`;
    }
    if (this.noticeLabel) {
      this.noticeLabel.string = this.notice || '坊市明码标价，可购炼丹灵草、铸器矿石、破境灵丹与神兵法宝';
    }

    clearChildren(this.bodyRoot);

    if (totalPages > 1) {
      createPillButton(this.bodyRoot, 'BtnMktPrev', '上一页', {
        x: -140,
        y: 400,
        w: 130,
        h: 38,
        fontSize: 16,
        variant: 'banner',
        enabled: this.page > 0,
        onClick: () => { this.page--; this.render(); },
      });
      createPillButton(this.bodyRoot, 'BtnMktNext', '下一页', {
        x: 140,
        y: 400,
        w: 130,
        h: 38,
        fontSize: 16,
        variant: 'banner',
        enabled: this.page < totalPages - 1,
        onClick: () => { this.page++; this.render(); },
      });
    }

    slice.forEach((row, idx) => {
      const cy = 312 - idx * 124;
      const card = new Node(`MktRow_${row.id}`);
      card.layer = this.bodyRoot!.layer;
      card.setPosition(0, cy, 0);
      setSlicedSprite(card, ART_132.ui.cardPaper, 646, 110, row.unlocked ? '#FFFFFF' : '#E2DBD0');
      this.bodyRoot!.addChild(card);

      const frame = new Node('Frame');
      frame.layer = card.layer;
      frame.setPosition(-270, 0, 0);
      setSlicedSprite(frame, getTierFrameSprite(row.unlocked ? 4 : 1), 68, 68);
      card.addChild(frame);

      const icon = new Node('Icon');
      icon.layer = card.layer;
      icon.setPosition(-270, 0, 0);
      setCustomSprite(icon, resolveItemSpritePath(row.id), 52, 52);
      card.addChild(icon);

      createLabelNode(card, 'Name', `${row.name}（持有 ${row.owned}）`, {
        x: -74,
        y: 22,
        w: 300,
        h: 28,
        fontSize: 18,
        colorHex: PACK_COLORS.INK,
      });
      const priceStr = row.unlocked
        ? `买入 ${row.buyPrice} 灵石  ·  卖出 ${row.sellPrice} 灵石`
        : '境界尚浅，暂未开放此阶珍宝';
      createLabelNode(card, 'Price', priceStr, {
        x: -74,
        y: -18,
        w: 310,
        h: 24,
        fontSize: 13,
        colorHex: row.unlocked ? PACK_COLORS.GOLD : PACK_COLORS.CINNABAR,
      });

      const canBuy = !s.zuo && row.unlocked && s.stone >= row.buyPrice;
      const canSell = !s.zuo && row.owned >= row.amount;
      createPillButton(card, 'BtnBuy', `买(${row.buyPrice})`, {
        x: 148,
        y: 0,
        w: 112,
        h: 44,
        fontSize: 15,
        variant: 'celadon',
        enabled: canBuy,
        onClick: () => {
          this.notice = engine.buyFromMarket(row.id).message;
          this.render();
        },
      });
      createPillButton(card, 'BtnSell', `卖(${row.sellPrice})`, {
        x: 266,
        y: 0,
        w: 106,
        h: 44,
        fontSize: 15,
        variant: 'cinnabar',
        enabled: canSell,
        onClick: () => {
          this.notice = engine.sellToMarket(row.id).message;
          this.render();
        },
      });
    });
  }
}
