# Siren 手机 App

iOS 和安卓共用一份代码（Expo SDK 58、React Native）。告警的分级和名称直接用网站的 `../src/lanes.mjs`、`../src/alert-names.mjs`，两边不会说不一样的话。

| 屏 | 内容 | 数据 |
| --- | --- | --- |
| 现在 | 示例集群整体好不好，哪些只是降级 | `srn.observer/api/siren/views/alerts`，匿名 |
| 事故 | 结束了吗、是我还是外面、什么引起的；谁在值班；接手；分享交接 | 用户自己的 Siren 服务器；没连接时是 `src/lib/demo.json` 里的模拟事故 |
| 设置 | 服务器地址和令牌、提醒、语言 | 令牌在系统钥匙串，其余在本机 |

## 规则

- 整个集群当成一台大机器。只有 P0、P1 会提醒，机器掉线只算降级。
- 读不到数据时写“看不见”，不说“正常”。旧数据和录像都写明时间。
- 提醒是手机自己定期去看，最快约 15 分钟一次，iOS 可能隔几小时。它不能代替值班呼叫。
- 没有账号，不收集数据。服务器只接受 https；开发时本机可以用 http。

## 运行

```sh
npm ci
npm run typecheck && npm test
npx expo run:ios       # 需要 macOS 和 Xcode 26 以上
npx expo run:android   # 需要 Android SDK
npm run web            # 只供开发时看界面，提醒和钥匙串在浏览器里不可用
npx tsx scripts/demo.mts <Siren 服务器源码目录>   # 重做模拟事故
```

`ios/` 和 `android/` 由 `app.json` 生成，不进仓库。`mobile-app` 工作流构建安卓包，并在模拟器里打开每一屏。

## 上架前（2026-12-31 核对过两家的规则）

- 苹果：Xcode 26 和 iOS 26 SDK；4.2 不收重新打包的网站；2.1 要求审核员能看到全部功能，所以模拟事故要保留，接手功能需要给审核员一台可用的服务器。
- Google Play：目标版本至少 Android 16（API 36）。2023-11-13 以后注册的个人账号要先让 12 名测试者连续参加 14 天封闭测试。
- 两家都要隐私政策网址和隐私问卷。
- 应用编号 `observer.srn.siren` 首次上传后不能改。

## 还没做

- BizOps 登录。做的时候走系统浏览器，由 BizOps 选择身份供应商。若选项里有 Google 等第三方登录，苹果 4.8 要求同时给一个保护隐私的选项；若能注册账号，两家都要求在 App 里删除账号，Google 还要网页入口。
- 真正的推送。需要 APNs 密钥、Firebase 项目，以及 Siren 服务器登记设备和发送的接口。

字体 ZCOOL QingKe HuangYou 使用 SIL Open Font License。
