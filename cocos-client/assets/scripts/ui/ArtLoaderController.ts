import { _decorator, Component, Sprite } from 'cc';
import { ArtResourceKey } from '../data/AssetPaths';
import { ART_PORTRAITS, ART_SCENES } from '../core/ArtRegistry';
import { CocosArtLoader } from './CocosArtLoader';

const { ccclass } = _decorator;

/** 扫描场景中的标准美术挂点，统一经 ArtLoader 加载/降级。 */
@ccclass('ArtLoaderController')
export class ArtLoaderController extends Component {
  private static readonly MOUNTS: ReadonlyArray<readonly [string, ArtResourceKey]> = [
    ['CreateRoleLayer/BG', ART_SCENES.creationClouds],
    ['CreateRoleLayer/HeroPortrait', ART_PORTRAITS.male],
    ['CreateRoleLayer/Taixu', ART_PORTRAITS.taixu],
    ['MainGameLayer/TabPages/CavePane/BG', ART_SCENES.caveCultivation],
    ['MainGameLayer/TabPages/CavePane/HeroPortrait', ART_PORTRAITS.male],
    ['MainGameLayer/TabPages/TownPane/BG', ART_SCENES.qingxuTown],
    ['MainGameLayer/TabPages/TownPane/CuiJiuPortrait', ART_PORTRAITS.cuiJiu],
    ['MainGameLayer/TabPages/ExplorePane/BG', ART_SCENES.exploreSecretRealm],
    ['MainGameLayer/TabPages/StoryPane/BG', ART_SCENES.storyScroll],
    ['MainGameLayer/TabPages/RolePane/BG', ART_SCENES.roleHall],
    ['MainGameLayer/TabPages/RolePane/HeroPortrait', ART_PORTRAITS.male],
    ['MainGameLayer/TabPages/RolePane/NpcTaixu', ART_PORTRAITS.taixu],
    ['MainGameLayer/TabPages/RolePane/NpcStele', ART_PORTRAITS.shenBei],
    ['MainGameLayer/TabPages/RolePane/NpcCuijiu', ART_PORTRAITS.cuiJiu],
    ['GuideOverlayLayer/GuideBarRoot/TaixuPortrait', ART_PORTRAITS.taixu],
  ];

  onLoad(): void {
    for (const [path, key] of ArtLoaderController.MOUNTS) {
      const node = this.node.getChildByPath(path);
      const sprite = node?.getComponent(Sprite);
      if (sprite) void CocosArtLoader.shared.apply(sprite, key);
    }
  }
}
