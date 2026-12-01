import { _decorator, Component, Graphics, Label, Node, UITransform } from 'cc';
import { THEME_COLORS } from '../data/ThemeTokens';
import { GameApp } from './GameApp';
import { InkMotion } from './InkMotion';
import {
  buildSubPageShell,
  clearChildren,
  createLabelNode,
  createPillButton,
  drawCardBox,
  resolveItemSpritePath,
  setCustomSprite,
} from './SubViewKit';

const { ccclass } = _decorator;

/** 清虚坊市独立可视化子页面（全图标货架：一键买卖灵草、矿石、丹药与神兵）。 */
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
    if (typeof UITransform !== 'function' || typeof Graphics !== 'function') return;
    if (!this.active || !this.active.isValid) {
      const host = new Node('MarketSubViewHost');
      host.layer = parentNode.layer;
      parentNode.addChild(host);
      this.active = host.addComponent(MarketSubView);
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
    const shell = buildSubPageShell(this.node, '清虚坊市 · 灵宝商行', '', () => this.close());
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
        fillHex: '#F3EBD8',
        borderHex: '#C6A468',
        textHex: THEME_COLORS.INK_PRIMARY,
        enabled: this.page > 0,
        onClick: () => { this.page--; this.render(); },
      });
      createPillButton(this.bodyRoot, 'BtnMktNext', '下一页', {
        x: 140,
        y: 400,
        w: 130,
        h: 38,
        fontSize: 16,
        fillHex: '#F3EBD8',
        borderHex: '#C6A468',
        textHex: THEME_COLORS.INK_PRIMARY,
        enabled: this.page < totalPages - 1,
        onClick: () => { this.page++; this.render(); },
      });
    }

    slice.forEach((row, idx) => {
      const cy = 312 - idx * 124;
      const card = new Node(`MktRow_${row.id}`);
      card.layer = this.bodyRoot!.layer;
      card.addComponent(UITransform).setContentSize(674, 110);
      card.setPosition(0, cy, 0);
      drawCardBox(card.addComponent(Graphics), 674, 110, {
        radius: 14,
        fillHex: row.unlocked ? '#FFFDF7' : '#F3EFE6',
        borderHex: '#D5C09A',
      });
      this.bodyRoot!.addChild(card);

      const icon = new Node('Icon');
      icon.layer = card.layer;
      icon.setPosition(-286, 0, 0);
      setCustomSprite(icon, resolveItemSpritePath(row.id), 58, 58);
      card.addChild(icon);

      createLabelNode(card, 'Name', `${row.name}（持有 ${row.owned}）`, {
        x: -88,
        y: 22,
        w: 320,
        h: 28,
        fontSize: 19,
        colorHex: THEME_COLORS.INK_PRIMARY,
      });
      const priceStr = row.unlocked
        ? `买入 ${row.buyPrice} 灵石  ·  卖出 ${row.sellPrice} 灵石`
        : '境界尚浅，暂未开放此阶珍宝';
      createLabelNode(card, 'Price', priceStr, {
        x: -88,
        y: -18,
        w: 330,
        h: 24,
        fontSize: 14,
        colorHex: row.unlocked ? THEME_COLORS.GOLD : THEME_COLORS.CINNABAR,
      });

      const canBuy = !s.zuo && row.unlocked && s.stone >= row.buyPrice;
      const canSell = !s.zuo && row.owned >= row.amount;
      createPillButton(card, 'BtnBuy', `买(${row.buyPrice})`, {
        x: 152,
        y: 0,
        w: 118,
        h: 44,
        fontSize: 16,
        fillHex: '#2B6E6E',
        enabled: canBuy,
        onClick: () => {
          this.notice = engine.buyFromMarket(row.id).message;
          this.render();
        },
      });
      createPillButton(card, 'BtnSell', `卖(${row.sellPrice})`, {
        x: 274,
        y: 0,
        w: 108,
        h: 44,
        fontSize: 16,
        fillHex: '#C68B3A',
        enabled: canSell,
        onClick: () => {
          this.notice = engine.sellToMarket(row.id).message;
          this.render();
        },
      });
    });
  }
}
