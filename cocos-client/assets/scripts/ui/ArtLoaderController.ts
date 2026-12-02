import { _decorator, Component, Sprite } from 'cc';
import { ART_132, sf } from './ArtRegistry';
import { applySprite } from './AssetLoader';

const { ccclass } = _decorator;

/** 扫描场景中的标准美术挂点，统一绑定新版 132 资产 SpriteFrame。 */
@ccclass('ArtLoaderController')
export class ArtLoaderController extends Component {
  private static readonly MOUNTS: ReadonlyArray<readonly [string, string]> = [
    ['CreateRoleLayer/BG', ART_132.scenes.celingtai],
    ['CreateRoleLayer/CharacterStage/HeroPortrait', ART_132.portraits.male],
    ['CreateRoleLayer/CharacterStage/Taixu', ART_132.portraits.taixu],
    ['CreateRoleLayer/CharacterStage/MottoSeal', ART_132.ui.btnCinnabar],
    ['MainGameLayer/TabPages/CavePane/BG', ART_132.scenes.dongfu],
    ['MainGameLayer/TabPages/CavePane/HeroPortrait', ART_132.portraits.male],
    ['MainGameLayer/TabPages/TownPane/BG', ART_132.scenes.qingxuzhen],
    ['MainGameLayer/TabPages/TownPane/CuiJiuPortrait', ART_132.portraits.cuijiu],
    ['MainGameLayer/TabPages/ExplorePane/BG', ART_132.scenes.yunyuan],
    ['MainGameLayer/TabPages/StoryPane/BG', ART_132.scenes.cangjingge],
    ['MainGameLayer/TabPages/RolePane/BG', ART_132.scenes.dongfu],
    ['MainGameLayer/TabPages/RolePane/HeroPortrait', ART_132.portraits.male],
    ['MainGameLayer/TabPages/RolePane/NpcTaixu', ART_132.portraits.taixu],
    ['MainGameLayer/TabPages/RolePane/NpcStele', ART_132.portraits.shenbei],
    ['MainGameLayer/TabPages/RolePane/NpcCuijiu', ART_132.portraits.cuijiu],
    ['GuideOverlayLayer/GuideBarRoot/TaixuPortrait', ART_132.portraits.taixu],
  ];

  onLoad(): void {
    for (const [path, key] of ArtLoaderController.MOUNTS) {
      const node = this.node.getChildByPath(path);
      const sprite = node?.getComponent(Sprite);
      if (sprite) void applySprite(sprite, sf(key));
    }
  }
}
