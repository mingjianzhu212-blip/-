import { ROOT, SCRIPTS_ROOT, fs, path, test, assert, loadTsModule } from './helpers.mjs';

const walk = dir => fs.readdirSync(dir, { withFileTypes: true }).flatMap(e => e.isDirectory() ? walk(path.join(dir, e.name)) : [path.join(dir, e.name)]);

test('纯核心与数据层零 cc/DOM 依赖', () => {
  for (const folder of ['core', 'data']) {
    for (const file of walk(path.join(SCRIPTS_ROOT, folder)).filter(f => f.endsWith('.ts'))) {
      const src = fs.readFileSync(file, 'utf8');
      assert.doesNotMatch(src, /from\s+['"]cc['"]|require\(['"]cc['"]\)|document\.|window\./, file);
    }
  }
});

test('缺失素材：加载异常和空资源都返回宣纸印章降级，不抛错', async () => {
  const { ArtLoader } = loadTsModule('core/ArtLoader.ts');
  const missing = new ArtLoader({ load: async () => { throw new Error('missing'); } });
  const empty = new ArtLoader({ load: async () => null });
  for (const result of await missing.loadAll(['BG_CAVE','ROLE_MALE','NPC_STELE'])) {
    assert.equal(result.fallback, true);
    assert.equal(result.asset, null);
    assert.ok(result.label.length > 0);
  }
  const none = await empty.load('BG_TOWN');
  assert.equal(none.fallback, true);
  const ok = await new ArtLoader({ load: async () => ({ id: 'sprite' }) }).load('BG_CREATE');
  assert.equal(ok.fallback, false);
  assert.equal(ok.asset.id, 'sprite');
});

test('八张标准素材、meta 与唯一别名完整', () => {
  const { ART_PATHS, STANDARD_ART_KEYS } = loadTsModule('data/AssetPaths.ts');
  const expected = new Map([
    ['bg_create','测灵台'],['bg_cave','洞府'],['bg_town','清虚观'],
    ['role_male_cutout','乾'],['role_female_cutout','坤'],['npc_taixu_cutout','太虚'],
    ['npc_shenbei_cutout','沈碑'],['npc_cuijiu_cutout','崔九'],
  ]);
  assert.equal(STANDARD_ART_KEYS.length, 8);
  assert.equal(new Set(STANDARD_ART_KEYS.map(key => ART_PATHS[key])).size, 8);
  for (const key of STANDARD_ART_KEYS) {
    const rel = ART_PATHS[key];
    const name = rel.split('/').pop();
    assert.ok(expected.has(name), rel);
    const extension = name.startsWith('role_') || name.startsWith('npc_') ? '.png' : '.jpg';
    const file = path.join(ROOT, 'assets/resources/art', `${name}${extension}`);
    assert.ok(fs.existsSync(file), file);
    assert.ok(fs.statSync(file).size > 1000);
    assert.ok(fs.existsSync(`${file}.meta`), `${file}.meta`);
  }
});

test('透明立绘与创角面板：PNG 均导入为 SpriteFrame 且禁止动态合图', () => {
  for (const name of ['role_male_cutout', 'role_female_cutout', 'npc_taixu_cutout', 'npc_shenbei_cutout', 'npc_cuijiu_cutout']) {
    const meta = JSON.parse(fs.readFileSync(path.join(ROOT, `assets/resources/art/${name}.png.meta`), 'utf8'));
    assert.equal(meta.subMetas.f9941.importer, 'sprite-frame', name);
    assert.equal(meta.subMetas.f9941.userData.packable, false, name);
    assert.equal(meta.userData.type, 'sprite-frame', name);
  }
  for (const name of ['create_role_panel', 'create_role_foot_mask', 'create_role_motto_seal']) {
    const meta = JSON.parse(fs.readFileSync(path.join(ROOT, `assets/resources/ui/${name}.png.meta`), 'utf8'));
    assert.equal(meta.subMetas.f9941.importer, 'sprite-frame', name);
    assert.equal(meta.subMetas.f9941.userData.packable, false, name);
  }
});

test('双场景、750×1334、SafeArea、宣纸色板与引导文案静态验收', () => {
  const project = JSON.parse(fs.readFileSync(path.join(ROOT, 'settings/v2/packages/project.json'), 'utf8'));
  assert.deepEqual(project.general.designResolution, { width: 750, height: 1334, fitWidth: true, fitHeight: false });
  const { THEME_COLORS } = loadTsModule('data/ThemeTokens.ts');
  assert.equal(THEME_COLORS.XUAN_BG.toLowerCase(), '#f4efe2');
  assert.equal(THEME_COLORS.INK_PRIMARY.toLowerCase(), '#1c2127');
  assert.equal(THEME_COLORS.JADE.toLowerCase(), '#287577');
  const safe = fs.readFileSync(path.join(ROOT, 'assets/scripts/ui/SafeAreaController.ts'), 'utf8');
  assert.match(safe, /getSafeArea/);
  assert.match(safe, /bottom: 34/);
  for (const scene of ['CreateRoleScene','MainGameScene']) {
    const json = JSON.parse(fs.readFileSync(path.join(ROOT, `assets/scenes/${scene}.scene`), 'utf8'));
    assert.ok(json.some(x => x.__type__ === 'cc.SceneAsset' && x._name === scene));
    const artSprites = json.filter(x => x.__type__ === 'cc.Sprite');
    assert.ok(artSprites.length >= 13);
    const artDir = path.join(ROOT, 'assets/resources/art');
    const artUUIDs = new Set(fs.readdirSync(artDir).filter(f => f.endsWith('.jpg.meta'))
      .map(f => JSON.parse(fs.readFileSync(path.join(artDir, f), 'utf8')).uuid));
    const remainingArt = artSprites.filter(sprite => sprite._spriteFrame && artUUIDs.has(sprite._spriteFrame.__uuid));
    assert.equal(remainingArt.length, 0, `${scene} 标准背景必须由 ArtLoader 运行时接管`);
    assert.ok(fs.existsSync(path.join(ROOT, `assets/scenes/${scene}.scene.meta`)));
  }
  const { GUIDE_STEPS } = loadTsModule('data/GameConfigs.ts');
  assert.equal(GUIDE_STEPS[1].text, '站住。……测灵台动静不小，是你把古碑惊动的？既入我门便跟紧老道，灵气不咬人，乱练才要命。');
  assert.equal(GUIDE_STEPS[7].targetNode, 'NpcRowStele');
});

test('Starter Pack：29 张分类素材、manifest 与三个核心文件原样复用', () => {
  const packRoot = path.join(ROOT, '..', 'jiuxiao-cocos-starter-pack');
  const manifest = JSON.parse(fs.readFileSync(path.join(ROOT, 'assets/resources/art/manifest.json'), 'utf8'));
  const sourceManifest = JSON.parse(fs.readFileSync(path.join(packRoot, 'assets/resources/art/manifest.json'), 'utf8'));
  assert.deepEqual(manifest, sourceManifest);
  assert.equal(manifest.count, 29);
  assert.equal(manifest.assets.length, 29);
  assert.equal(new Set(manifest.assets.map(x => x.resourcePath)).size, 29);
  for (const item of manifest.assets) {
    const relative = item.file.replace(/^assets\/resources\/art\//, '');
    const target = path.join(ROOT, 'assets/resources/art', relative);
    const source = path.join(packRoot, item.file);
    assert.ok(fs.existsSync(target), target);
    assert.ok(fs.existsSync(`${target}.meta`), `${target}.meta`);
    assert.deepEqual(fs.readFileSync(target), fs.readFileSync(source), `${relative} 必须与参考包原图一致`);
  }
  for (const name of ['DesignTokens.ts', 'Types.ts', 'ArtRegistry.ts']) {
    const target = path.join(SCRIPTS_ROOT, 'core', name);
    const source = path.join(packRoot, 'assets/scripts/core', name);
    assert.deepEqual(fs.readFileSync(target), fs.readFileSync(source), `${name} 必须原样复用`);
  }
  const { DESIGN_RESOLUTION, PALETTE } = loadTsModule('core/DesignTokens.ts');
  assert.deepEqual(DESIGN_RESOLUTION, { width: 750, height: 1334, fitWidth: true, fitHeight: false });
  assert.deepEqual(
    [PALETTE.xuanBg, PALETTE.xuanCard, PALETTE.inkPrimary, PALETTE.jade, PALETTE.gold, PALETTE.cinnabar],
    ['#F4EFE2', '#FBF8F0', '#1C2127', '#287577', '#9A6E28', '#A62D26'],
  );
  const { ART_SCENES, ART_PORTRAITS, ART_ICONS } = loadTsModule('core/ArtRegistry.ts');
  assert.equal(Object.keys(ART_SCENES).length, 9);
  assert.equal(Object.keys(ART_PORTRAITS).length, 5);
  assert.equal(Object.keys(ART_ICONS).length, 15);
  assert.deepEqual(
    [...Object.values(ART_SCENES), ...Object.values(ART_PORTRAITS), ...Object.values(ART_ICONS)].sort(),
    manifest.assets.map(x => x.resourcePath).sort(),
  );
});

test('Android/微信构建模板与首包约束存在', () => {
  const android = JSON.parse(fs.readFileSync(path.join(ROOT, 'build-config/android.json'), 'utf8'));
  const wechat = JSON.parse(fs.readFileSync(path.join(ROOT, 'build-config/wechatgame.json'), 'utf8'));
  assert.equal(android.orientation, 'portrait');
  assert.equal(wechat.orientation, 'portrait');
  assert.equal(wechat.remoteServerAddress, '');
  const manifest = fs.readFileSync(path.join(ROOT, 'build-templates/android/AndroidManifest.xml'), 'utf8');
  assert.match(manifest, /android:screenOrientation="portrait"/);
  assert.match(manifest, /android:usesCleartextTraffic="false"/);
  const game = JSON.parse(fs.readFileSync(path.join(ROOT, 'build-templates/wechatgame/game.json'), 'utf8'));
  assert.equal(game.deviceOrientation, 'portrait');
  assert.deepEqual(game.subpackages, []);
  assert.ok(fs.existsSync(path.join(ROOT, 'BUILD.md')));
});
