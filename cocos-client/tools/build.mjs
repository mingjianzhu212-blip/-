import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { spawnSync } from 'node:child_process';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const platform = process.argv[2];
const creatorIndex = process.argv.indexOf('--creator');
if (!['android', 'wechatgame'].includes(platform)) {
  console.error('用法: node tools/build.mjs <android|wechatgame> --creator <CocosCreator 可执行文件绝对路径>');
  process.exit(2);
}
const config = JSON.parse(fs.readFileSync(path.join(root, `build-config/${platform}.json`), 'utf8'));
if (config.remoteServerAddress) throw new Error('本任务禁止配置远程资源域名');
const template = path.join(root, config.template);
if (!fs.existsSync(template)) throw new Error(`缺少构建模板: ${template}`);
if (creatorIndex < 0 || !process.argv[creatorIndex + 1]) {
  console.error('未提供 --creator；不会猜测本机编辑器路径，也不会伪造构建成功。');
  console.error(`已校验 ${platform} 配置与模板。请在 Cocos Dashboard 安装 Android/微信开发者工具后重试。`);
  process.exit(2);
}
const creator = process.argv[creatorIndex + 1];
if (!fs.existsSync(creator)) throw new Error(`Cocos Creator 不存在: ${creator}`);
const out = path.join(root, config.outputPath);
const result = spawnSync(creator, ['--project', root, '--build', `platform=${platform};debug=false`], { stdio: 'inherit' });
if (result.error) throw result.error;
if (result.status !== 0) process.exit(result.status ?? 1);
if (platform === 'android' && !fs.existsSync(path.join(out, 'proj/build/outputs/apk'))) {
  throw new Error('构建进程返回 0，但未找到 APK 输出；请检查 Android SDK/NDK 与构建模板。');
}
if (platform === 'wechatgame' && !fs.existsSync(path.join(out, config.outputName, 'game.js'))) {
  throw new Error('构建进程返回 0，但未找到微信 game.js；请检查构建输出目录。');
}
console.log(`构建产物已确认: ${out}`);
