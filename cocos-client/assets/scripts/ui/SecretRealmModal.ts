import { _decorator, Button, Color, Component, Graphics, Label, Node, Sprite, UITransform } from 'cc';
import { ART_SCENES } from '../core/ArtRegistry';
import { BEASTS } from '../data/PetData';
import { ITEMS } from '../data/ItemData';
import { ART_MANIFEST, THEME_COLORS } from '../data/ThemeTokens';
import { InventorySystem } from '../core/InventorySystem';
import { ActionBattleModal } from './ActionBattleModal';
import { CocosArtLoader } from './CocosArtLoader';
import { GameApp } from './GameApp';
import { GuqinAudio } from './GuqinAudio';
import { InkMotion } from './InkMotion';
import {
  ITEM_ART,
  buildSubPageShell,
  clearChildren,
  createLabelNode,
  createPillButton,
  drawCardBox,
  resolveItemSpritePath,
  setCustomSprite,
  setSubOverlayOpen,
} from './SubViewKit';

const { ccclass } = _decorator;

type TileKind = 'empty' | 'treasure' | 'beast' | 'event' | 'spring' | 'boss';

interface RealmTile {
  x: number;
  y: number;
  kind: TileKind;
  revealed: boolean;
  cleared: boolean;
  beastId?: string;
}

interface ChoiceEventDef {
  title: string;
  desc: string;
  choices: Array<{ label: string; run: () => string }>;
}

/**
 * 5×5 云渊秘境自由探索 + 《鬼谷八荒》式奇遇分支抉择：
 * - 点击相邻格子驱散迷雾自由探索：宝箱 / 游荡妖兽（触发实时御剑弹幕战）/ 古修奇遇碑（三选一抉择）/ 灵泉 / 秘境首领
 * - 支持随时重置开启全新随机秘境！
 */
@ccclass('SecretRealmModal')
export class SecretRealmModal extends Component {
  private static active: SecretRealmModal | null = null;

  private readonly gridSize = 5;
  private tiles: RealmTile[] = [];
  private px = 0;
  private py = 4;
  private stepsLeft = 18;
  private clearedCount = 0;
  private notice = '';
  private activeEvent: ChoiceEventDef | null = null;
  private built = false;

  private titleLabel: Label | null = null;
  private subLabel: Label | null = null;
  private noticeLabel: Label | null = null;
  private bodyRoot: Node | null = null;

  public static open(parentNode: Node): void {
    if (typeof UITransform !== 'function' || typeof Graphics !== 'function') return;
    if (!this.active || !this.active.isValid) {
      const host = new Node('SecretRealmModalHost');
      host.layer = parentNode.layer;
      parentNode.addChild(host);
      this.active = host.addComponent(SecretRealmModal);
    }
    const inst = this.active;
    inst.node.active = true;
    setSubOverlayOpen('secret_realm', true);
    (inst.node as unknown as { setSiblingIndex?: (i: number) => void }).setSiblingIndex?.(
      Math.max(0, (inst.node.parent?.children.length ?? 1) - 1),
    );
    inst.buildOnce();
    if (inst.tiles.length === 0) inst.generateMap();
    inst.render();
    InkMotion.fadeIn(inst.node, 0.18);
  }

  public close(): void {
    setSubOverlayOpen('secret_realm', false);
    this.node.active = false;
  }

  private buildOnce(): void {
    if (this.built) return;
    this.built = true;
    const shell = buildSubPageShell(this.node, '云渊秘境 · 自由探索', '', () => this.close());
    this.titleLabel = shell.titleLabel;
    this.subLabel = shell.subLabel;
    this.noticeLabel = shell.noticeLabel;
    this.bodyRoot = shell.bodyRoot;
  }

  private generateMap(): void {
    const engine = GameApp.instance?.engine;
    const myPow = engine?.getTotalPower() ?? 1000;
    const pool = BEASTS.filter(b => b.power <= myPow * 1.35);
    const pickBeast = (): string => {
      const list = pool.length > 0 ? pool : BEASTS.slice(0, 4);
      return list[Math.floor(Math.random() * list.length)].id;
    };

    this.tiles = [];
    this.px = 0;
    this.py = 4;
    this.stepsLeft = 18;
    this.clearedCount = 0;
    this.activeEvent = null;
    this.notice = '点击角色上下左右相邻的云雾地块，自由探索秘境奇遇！';

    for (let y = 0; y < this.gridSize; y++) {
      for (let x = 0; x < this.gridSize; x++) {
        let kind: TileKind = 'empty';
        if (x === 0 && y === 4) {
          kind = 'empty';
        } else if (x === 4 && y === 0) {
          kind = 'boss';
        } else {
          const r = Math.random();
          if (r < 0.24) kind = 'treasure';
          else if (r < 0.48) kind = 'beast';
          else if (r < 0.72) kind = 'event';
          else if (r < 0.84) kind = 'spring';
          else kind = 'empty';
        }
        this.tiles.push({
          x,
          y,
          kind,
          revealed: false,
          cleared: x === 0 && y === 4,
          beastId: kind === 'beast' || kind === 'boss' ? pickBeast() : undefined,
        });
      }
    }
    this.revealAround(this.px, this.py);
  }

  private tileAt(x: number, y: number): RealmTile | undefined {
    return this.tiles.find(t => t.x === x && t.y === y);
  }

  private revealAround(cx: number, cy: number): void {
    for (const [dx, dy] of [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const t = this.tileAt(cx + dx, cy + dy);
      if (t) t.revealed = true;
    }
  }

  private onClickTile(tile: RealmTile): void {
    if (this.activeEvent) return;
    const dist = Math.abs(tile.x - this.px) + Math.abs(tile.y - this.py);
    if (dist !== 1) {
      this.notice = '只能向当前位置上下左右相邻的 1 格移动探索！';
      this.render();
      return;
    }
    if (this.stepsLeft <= 0) {
      this.notice = '本次秘境行动力已耗尽，请点击下方「重开秘境」开启新图！';
      this.render();
      return;
    }

    GuqinAudio.playWoodblock();
    this.px = tile.x;
    this.py = tile.y;
    this.stepsLeft--;
    this.revealAround(this.px, this.py);

    if (tile.cleared || tile.kind === 'empty') {
      tile.cleared = true;
      this.notice = '踏过云雾山径，四周风平浪静，继续探寻秘境深处。';
      this.render();
      return;
    }

    const engine = GameApp.instance?.engine;
    if (!engine) return;
    const s = engine.state;

    if (tile.kind === 'treasure') {
      tile.cleared = true;
      this.clearedCount++;
      const stone = Math.max(120, Math.floor(240 + s.rank * 65));
      const herb = 4 + Math.floor(Math.random() * 5);
      const ore = 6 + Math.floor(Math.random() * 8);
      s.stone += stone;
      s.herb += herb;
      s.ore += ore;
      s.stats.stoneEarned = (s.stats.stoneEarned || 0) + stone;
      engine.bus.emit('state:changed', s);
      GuqinAudio.playBell(false);
      this.notice = `开启古修灵脉宝箱！获得灵石 +${stone}、青灵草 +${herb}、玄铁矿 +${ore}！`;
      this.render();
      return;
    }

    if (tile.kind === 'spring') {
      tile.cleared = true;
      this.clearedCount++;
      this.stepsLeft += 3;
      const expGain = Math.max(60, Math.floor(s.need * 0.08));
      s.exp += expGain;
      engine.bus.emit('state:changed', s);
      GuqinAudio.playGuqin(2);
      this.notice = `偶遇回春灵泉！修为 +${expGain}，秘境行动力 +3！`;
      this.render();
      return;
    }

    if (tile.kind === 'event') {
      this.activeEvent = this.buildRandomChoiceEvent(tile);
      this.render();
      return;
    }

    // 游荡妖兽或秘境首领 → 立即拉起实时御剑弹幕实战！
    const isBoss = tile.kind === 'boss';
    const beastId = tile.beastId || 'wolf';
    const basePow = Math.max(200, Math.floor(engine.getTotalPower() * (isBoss ? 1.12 : 0.88)));
    const host = this.node.parent ?? this.node;
    ActionBattleModal.open(host, {
      title: isBoss ? '秘境首领决战' : '秘境遭遇妖兽',
      beastId,
      enemyPower: basePow,
      allowUnderdog: true,
      onVictory: () => {
        tile.cleared = true;
        this.clearedCount++;
        const stone = isBoss ? Math.max(500, 680 + s.rank * 120) : Math.max(180, 260 + s.rank * 55);
        s.stone += stone;
        s.stats.stoneEarned = (s.stats.stoneEarned || 0) + stone;
        if (isBoss) {
          InventorySystem.add(s, 'dan2', ITEMS.dan2?.n ?? '中品破境丹', 1);
          s.eggs.push(beastId);
        } else {
          InventorySystem.add(s, 'mat_core', ITEMS.mat_core?.n ?? '妖丹', 2);
        }
        engine.bus.emit('state:changed', s);
        const msg = isBoss
          ? `秘境首领伏诛！通关大奖：灵石 +${stone}、中品破境丹 ×1、灵兽卵 ×1！`
          : `斩杀秘境妖兽！获得灵石 +${stone}、妖丹 ×2！`;
        this.notice = msg;
        this.render();
        return msg;
      },
    });
  }

  private buildRandomChoiceEvent(tile: RealmTile): ChoiceEventDef {
    const engine = GameApp.instance?.engine;
    const s = engine?.state;
    const events: ChoiceEventDef[] = [
      {
        title: '古修丹窟 · 残炉余温',
        desc: '雾气散去，前方竟是一座尘封百年的丹修洞府，炉中隐隐有丹香逸出，但洞口刻着一道残缺雷阵。',
        choices: [
          {
            label: '【御剑强破雷阵】夺取炉中灵丹（高收益）',
            run: () => {
              tile.cleared = true;
              this.clearedCount++;
              if (!engine || !s) return '';
              if (Math.random() < 0.72) {
                InventorySystem.add(s, 'dan2', ITEMS.dan2?.n ?? '中品破境丹', 1);
                s.herb100 += 1;
                engine.bus.emit('state:changed', s);
                return '一剑斩破残阵！夺得【中品破境丹】×1 与【百年灵草】×1！';
              }
              this.stepsLeft = Math.max(0, this.stepsLeft - 2);
              s.herb += 8;
              engine.bus.emit('state:changed', s);
              return '阵纹反噬消耗 2 点行动力，但仍采得青灵草 +8！';
            },
          },
          {
            label: '【细察阵纹参悟】稳妥取药并涨悟道值',
            run: () => {
              tile.cleared = true;
              this.clearedCount++;
              if (!engine || !s) return '';
              s.wisdom += 2;
              s.herb += 6;
              engine.bus.emit('state:changed', s);
              return '参透半卷古阵，悟道值 +2、青灵草 +6！';
            },
          },
          {
            label: '【焚香祭拜前辈】结善缘得宗门声望',
            run: () => {
              tile.cleared = true;
              this.clearedCount++;
              if (!engine || !s) return '';
              s.sect.contrib += 60;
              s.stone += 180;
              engine.bus.emit('state:changed', s);
              return '冥冥中得前辈庇佑，宗门贡献 +60、灵石 +180！';
            },
          },
        ],
      },
      {
        title: '剑冢残碑 · 剑意共鸣',
        desc: '荒坡上一柄断剑插于石碑之侧，隐隐发出清越剑鸣，似在试探来者道心。',
        choices: [
          {
            label: '【拔剑试锋】引动剑意淬炼修为',
            run: () => {
              tile.cleared = true;
              this.clearedCount++;
              if (!engine || !s) return '';
              const exp = Math.max(90, Math.floor(s.need * 0.14));
              s.exp += exp;
              engine.bus.emit('state:changed', s);
              return `剑意灌顶！修为暴涨 +${exp}！`;
            },
          },
          {
            label: '【采掘碑下玄铁】收入器室铸剑',
            run: () => {
              tile.cleared = true;
              this.clearedCount++;
              if (!engine || !s) return '';
              s.ore += 18;
              engine.bus.emit('state:changed', s);
              return '掘得千年寒铁，玄铁矿 +18！';
            },
          },
          {
            label: '【拓印碑文】带回藏经阁参悟',
            run: () => {
              tile.cleared = true;
              this.clearedCount++;
              if (!engine || !s) return '';
              s.wisdom += 3;
              engine.bus.emit('state:changed', s);
              return '拓下古剑诀残篇，悟道值 +3！';
            },
          },
        ],
      },
    ];
    return events[Math.floor(Math.random() * events.length)];
  }

  private render(): void {
    if (!this.bodyRoot) return;
    if (this.titleLabel) this.titleLabel.string = `云渊秘境 · 剩余行动力 ${this.stepsLeft}`;
    if (this.subLabel) {
      this.subLabel.string = `已探索奇遇 ${this.clearedCount} 处  ·  点击上下左右相邻格移动，右上角为秘境首领`;
    }
    if (this.noticeLabel) this.noticeLabel.string = this.notice;

    clearChildren(this.bodyRoot);

    // 0. 秘境棋盘底层铺设真实水墨云渊山水画卷，让 5×5 云台格宛如悬浮仙山之上
    const mapBg = new Node('RealmMapSceneBg');
    mapBg.layer = this.bodyRoot.layer;
    mapBg.addComponent(UITransform).setContentSize(656, 656);
    mapBg.setPosition(0, 26, 0);
    const bgSp = mapBg.addComponent(Sprite);
    bgSp.type = Sprite.Type.SIMPLE;
    const sizeModeEnum = (Sprite as unknown as { SizeMode?: { CUSTOM?: number } }).SizeMode;
    if (sizeModeEnum?.CUSTOM !== undefined) {
      (bgSp as unknown as { sizeMode?: number }).sizeMode = sizeModeEnum.CUSTOM;
    }
    bgSp.color = new Color(245, 240, 228, 175);
    void CocosArtLoader.shared.apply(bgSp, ART_SCENES.exploreSecretRealm);
    this.bodyRoot.addChild(mapBg);

    // 1. 渲染 5×5 水墨秘境棋盘
    const cell = 118;
    const gap = 10;
    const originX = -((this.gridSize - 1) * (cell + gap)) / 2;
    const originY = 264;

    for (const t of this.tiles) {
      const cx = originX + t.x * (cell + gap);
      const cy = originY - t.y * (cell + gap);
      const isHere = t.x === this.px && t.y === this.py;
      const isAdj = Math.abs(t.x - this.px) + Math.abs(t.y - this.py) === 1;

      const node = new Node(`Tile_${t.x}_${t.y}`);
      node.layer = this.bodyRoot.layer;
      node.addComponent(UITransform).setContentSize(cell, cell);
      node.setPosition(cx, cy, 0);

      let fill = '#E6DFD0';
      let border = '#C4B69B';
      if (isHere) { fill = '#E2F2EE'; border = '#2B6E6E'; }
      else if (t.revealed) {
        if (t.cleared) { fill = '#F6F2E8'; border = '#D6C8AE'; }
        else if (t.kind === 'boss') { fill = '#FBECE8'; border = '#A62D26'; }
        else if (t.kind === 'treasure') { fill = '#FCF5E2'; border = '#C68B3A'; }
        else if (t.kind === 'event') { fill = '#F2EEF8'; border = '#6A4C93'; }
        else if (t.kind === 'spring') { fill = '#EAF6F2'; border = '#2B6E6E'; }
        else { fill = '#FAF5EA'; border = isAdj ? '#8C6E3F' : '#C8B89A'; }
      } else if (isAdj) {
        fill = '#DFD6C3';
        border = '#8C6E3F';
      }

      drawCardBox(node.addComponent(Graphics), cell, cell, {
        radius: 14,
        fillHex: fill,
        fillAlpha: t.revealed || isHere ? 236 : 196,
        borderHex: border,
        lineWidth: isHere || isAdj ? 2.2 : 1.2,
      });

      node.addComponent(Button);
      node.on(Button.EventType.CLICK, () => this.onClickTile(t));
      InkMotion.bindPressScale(node);
      this.bodyRoot.addChild(node);

      if (isHere) {
        const sex = GameApp.instance?.engine?.state.sex;
        const avatarArt = sex === 'f' ? ART_MANIFEST.ui.avatarFemale : ART_MANIFEST.ui.avatarMale;
        const sp = new Node('HereIcon');
        sp.layer = node.layer;
        sp.setPosition(0, 12, 0);
        setCustomSprite(sp, avatarArt, 64, 64);
        node.addChild(sp);
        createLabelNode(node, 'Lbl', '道友在此', { y: -36, w: 108, h: 22, fontSize: 14, colorHex: THEME_COLORS.JADE });
      } else if (!t.revealed) {
        createLabelNode(node, 'Fog', isAdj ? '云深可探' : '云雾缭绕', {
          w: 100,
          h: 36,
          fontSize: 14,
          colorHex: isAdj ? '#4E3C24' : '#7C7262',
        });
      } else if (t.cleared) {
        createLabelNode(node, 'Done', '已探', { w: 96, h: 26, fontSize: 15, colorHex: THEME_COLORS.INK_MUTE });
      } else {
        let art: string = ITEM_ART.scroll;
        let lbl = '奇遇';
        let col: string = THEME_COLORS.INK_PRIMARY;
        if (t.kind === 'treasure') { art = ITEM_ART.stone; lbl = '灵脉宝箱'; col = THEME_COLORS.GOLD; }
        else if (t.kind === 'beast') { art = resolveItemSpritePath(t.beastId || 'wolf'); lbl = '游荡妖兽'; col = THEME_COLORS.CINNABAR; }
        else if (t.kind === 'boss') { art = resolveItemSpritePath(t.beastId || 'tiger'); lbl = '秘境首领'; col = THEME_COLORS.CINNABAR; }
        else if (t.kind === 'event') { art = ITEM_ART.scroll; lbl = '奇遇抉择'; col = '#6A4C93'; }
        else if (t.kind === 'spring') { art = ITEM_ART.herb100; lbl = '回春灵泉'; col = THEME_COLORS.JADE; }
        const sp = new Node('TileSprite');
        sp.layer = node.layer;
        sp.setPosition(0, 12, 0);
        setCustomSprite(sp, art, 60, 60);
        node.addChild(sp);
        createLabelNode(node, 'Lbl', lbl, { y: -36, w: 110, h: 22, fontSize: 14, colorHex: col });
      }
    }

    // 2. 底部重开秘境按钮
    createPillButton(this.bodyRoot, 'BtnResetRealm', '重置秘境（开启全新随机地图）', {
      y: -368,
      w: 360,
      h: 48,
      fontSize: 18,
      fillHex: '#2B6E6E',
      borderHex: '#C9A462',
      onClick: () => {
        this.generateMap();
        this.render();
      },
    });

    // 3. 若当前触发了奇遇分支抉择，叠加渲染《鬼谷八荒》式三选一抉择卷轴
    if (this.activeEvent) {
      const ev = this.activeEvent;
      const modal = new Node('ChoiceEventModal');
      modal.layer = this.bodyRoot.layer;
      modal.addComponent(UITransform).setContentSize(624, 460);
      modal.setPosition(0, 16, 0);
      drawCardBox(modal.addComponent(Graphics), 624, 460, {
        radius: 18,
        fillHex: '#FCF7EA',
        fillAlpha: 254,
        borderHex: '#C9A462',
        lineWidth: 2.2,
      });
      this.bodyRoot.addChild(modal);

      createLabelNode(modal, 'EvTitle', ev.title, {
        y: 184,
        w: 560,
        h: 36,
        fontSize: 24,
        colorHex: THEME_COLORS.CINNABAR,
      });
      createLabelNode(modal, 'EvDesc', ev.desc, {
        y: 108,
        w: 560,
        h: 82,
        fontSize: 17,
        colorHex: THEME_COLORS.INK_PRIMARY,
      });

      ev.choices.forEach((ch, idx) => {
        createPillButton(modal, `EvChoice_${idx}`, ch.label, {
          y: -4 - idx * 72,
          w: 540,
          h: 54,
          fontSize: 17,
          fillHex: idx === 0 ? '#A62D26' : (idx === 1 ? '#2B6E6E' : '#8C5E1F'),
          borderHex: '#DFBC78',
          onClick: () => {
            this.notice = ch.run();
            this.activeEvent = null;
            this.render();
          },
        });
      });
    }
  }
}
