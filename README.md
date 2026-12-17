# 境象剧场 · MIRAGE ARCHIVE（1000 人生产级全球直连创作者会员站）

专为独立原创 AI 影像（意识移形 / 心理催眠悬疑 / 拟态身份伪装等严格 SFW 原创幻想题材）与 AI 实验产品设计的个人赞助会员网站：
- **免开公司 & 全球收款**：内置 Paddle（个人免公司 · 全端支付宝 + 电脑端原生微信扫码）、Unifans（补齐手机微信 + 支付宝）、Lemon Squeezy（支付宝 + 全球卡备用）三通道外链与 Webhook 自动回调，外加 **12 位通行码批量签发/核销系统**。
- **海外部署、国内免梯子直连**：零 Google Fonts / 零被墙外链、支持香港节点 + Caddy 自动 HTTPS、内置「国内直连 / Global CDN」双播放线路与双通道下载标注。
- **1000 人生产级安全底座**：Node 24 原生 `node:sqlite`（WAL 高并发事务、订单 `external_id` 严格幂等、精确到期日自动叠加）、加盐密码认证、**单账号 2 台设备防共享互踢**、会员编号淡水印防盗录。
- **海外收款过审就绪**：内置中/英双语切换，以及完整的 **Terms / Privacy / Refund Policy / 100% 原创成年 SFW 声明**弹窗。

---

## 一、本地运行与体验

```bash
npm install
npm run build
npm start
# 打开 http://127.0.0.1:3840
```

- **示例账号**：`linche@example.com` / 密码 `mirage2026`（也可以在右上角「通行证 / 登录 → 体验切换」一键切换 4 种身份）
- **体验通行码**：`MRG-COMP-2026`（同行者 30 天）、`MRG-PROD-2026`（联合出品人 90 天）、`MRG-LITE-2026`（点灯人 30 天）

---

## 二、香港免备案服务器 10 分钟上线清单（国内免梯子直连）

1. **买独立域名**（如 `.com` / `.studio` / `.art`，约 ¥70/年），将域名 `A` 记录解析到你的香港服务器公网 IP。
2. **买纯净香港 / 新加坡轻量服务器**（阿里云国际 / 腾讯云国际 2核2G 约 ¥30/月；**铁律：该机器只跑网站，绝不同机搭任何个人代理服务**，保证 IP 长期纯净直连）。
3. **上传代码并一键启动 HTTPS**：
   ```bash
   cp .env.example .env
   # 编辑 .env，填入你的 SITE_DOMAIN、ADMIN_PIN 及收款通道密钥
   docker compose up -d --build
   ```
   Caddy 会自动向 Let's Encrypt 签发并续期 HTTPS 证书，几分钟后国内三网和海外即可直连 `https://你的域名`。
4. **配置全球收款 Webhook（选你开通的免公司通道）**：
   - 在 Paddle / Unifans / Lemon Squeezy 后台填入对应回调地址：
     - `https://你的域名/api/webhooks/paddle`（监听 `transaction.completed`，适配微信延迟入账）
     - `https://你的域名/api/webhooks/unifans`
     - `https://你的域名/api/webhooks/lemonsqueezy`
   - 在网页右上角「工作台 → 全球收款通道」填入各通道收款页链接；也可在「通行码与订单」随时批量签发 12 位通行码，彻底摆脱单一平台依赖。
5. **视频大文件托管建议**：1000 人同时看片请将成片转 HLS（`.m3u8`）存至 **Cloudflare R2（免出口流量费）** 或香港对象存储 CDN，并由后端按会员登录态签发限时链接。
