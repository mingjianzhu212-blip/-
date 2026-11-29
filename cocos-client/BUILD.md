# 《九霄问道》独立 Cocos 客户端构建说明

## 1. 工程边界与验收命令

- 本目录为独立工程；根目录 Web 原型与旧 `cocos/jiuxiao-cocos38` 不得覆盖。
- 设计分辨率 750×1334，Fit Width，竖屏；入口场景为 `CreateRoleScene`，有档路由 `MainGameScene`。
- 根存档键：`jiuxiao_wendao_cocos_client_v1`，与 Web/旧 Cocos 隔离。

在 `cocos-client/` 下执行：

```sh
npm run typecheck
npm test
```

无 Node 的本机可用：

```sh
ELECTRON_RUN_AS_NODE=1 "D:/Qoder CN/Qoder CN.exe" node_modules/typescript/bin/tsc --noEmit
ELECTRON_RUN_AS_NODE=1 "D:/Qoder CN/Qoder CN.exe" --test tests/*.test.mjs
```

## 2. 先导入编辑器

1. Cocos Dashboard 添加本目录，使用 Creator 3.8.x 打开并等待资源导入。
2. 核对 Project Settings：750×1334、Fit Width、WebGL2。
3. 将 `CreateRoleScene` 设为启动场景。`GameApp` 会按独立存档键自动路由。
4. 八张标准图位于 `assets/resources/art/`，缺失时由 `ArtLoader` 返回宣纸色块与朱砂印章，不依赖场景静态图。

## 3. Android APK

前置：Creator Android 构建支持、Android SDK/NDK、JDK 17。当前环境未安装/未定位 Creator 编辑器，**本次未产出 APK，也未验证真机安装**。

本工程约定见 `build-config/android.json`，原生模板见 `build-templates/android/AndroidManifest.xml`：

- 包名 `com.jiuxiao.wendao`，仅 `arm64-v8a`，竖屏。
- minSdk 23、targetSdk 35；禁止 CleartextTraffic，不配置远程资源域名。
- 输出 `build/android/`。

使用已安装的编辑器构建（路径必须显式传入，不猜测、不下载安装）：

```sh
npm run build:android -- --creator "D:/path/to/CocosCreator.exe"
```

也可在编辑器 Project → Build 面板选择 Android，按上述配置手工构建。`build-config/*.json` 是本工程可测试的构建约定，原生打包仍由 Creator 执行；若面板选项与约定不一致，以本文件为准修正面板后再打包。

## 4. 微信小游戏

前置：Creator 微信构建支持、微信开发者工具。当前环境未安装/未定位二者，**本次未产出小游戏包，也未验证上传/真机**。

本工程约定见 `build-config/wechatgame.json`，模板见 `build-templates/wechatgame/`：

- `touristappid` 是游客占位，不填写真实 AppID；正式发布前由制作人提供并替换。
- 竖屏、隐藏状态栏、ES6、增强编译、代码压缩；不配置服务器域名。
- 输出 `build/wechatgame/`。

```sh
npm run build:wechatgame -- --creator "D:/path/to/CocosCreator.exe"
```

构建后用微信开发者工具导入输出目录，选择真实 AppID 后预览。禁止上传到线上。

## 5. 分包与首包规范

当前只有 8 张共用美术，未创建异步子包，`game.json.subpackages` 必须保持 `[]`，避免无收益分包。

工程约束（实际发布同时受微信当时账号/类目限制约束）：

1. 首包目标 ≤4 MiB，全部包目标 ≤20 MiB；超出时先压缩纹理/字体，不得用隐藏大图绕过。
2. 首包只放启动场景、共用脚本、色板与创角必需图；镇妖塔、秘境、人物等非首屏大图不得塞入首包。
3. 新增大型章节素材时，按章节独立目录设子包，通过 `ArtLoader` 异步加载；禁止在 `onLoad` 同步等待下载。
4. 子包缺失/超时必须走现有宣纸印章降级，不得阻塞创角、不得白屏。
5. 单张背景优先长边 1440、单张目标 <1 MiB；JPEG 质量与导入纹理尺寸需在编辑器内复核。
6. 素材加载结果以真机/开发者工具网络与首开耗时为准；静态单测只能证明降级逻辑与文件存在。

## 6. 当前未验证项

- Creator 3.8 实际资源导入、场景节点绑定和渲染。
- APK 编译、签名、安装、启动；微信小游戏编译、预览、上传。
- 刘海屏/底部手势条真机 SafeArea。
- 压缩后首包与总包体积、首开耗时。

以上不得以 `tsc` 或核心单测通过替代。
