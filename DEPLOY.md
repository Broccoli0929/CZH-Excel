# 部署到 Vercel 指南

## 前置准备：在 Coze 平台创建智能体并获取密钥

本工具依赖 Coze（扣子）的视觉大模型来识别图片。部署前需要先准备好两样东西：

### 1. 获取个人访问令牌（COZE_API_TOKEN）

1. 访问 https://www.coze.cn 并登录
2. 点击右上角头像 → **API 密钥管理**（或访问 https://www.coze.cn/open/oauth/pats）
3. 点击 **"添加新令牌"**
4. 名称随意，权限选择以下（至少勾选）：
   - `chat`（发起对话）
   - `file`（文件上传）
5. 复制生成的令牌（以 `pat_` 开头），**只显示一次，请妥善保存**

### 2. 创建一个支持视觉的智能体并获取 bot_id

1. 访问 https://www.coze.cn/space 创建并进入一个工作空间
2. 点击 **"创建智能体"**
3. 填写名称（如"单据识别助手"），点击确认进入编排页
4. **关键**：在「模型」设置中，选择一个**支持视觉/图片理解**的模型，例如：
   - 豆包·视觉理解模型（Doubao-vision）
   - Doubao-Seed-1.6（多模态）
5. 其他设置保持默认即可，点击右上角 **"发布"**（发布到 API 渠道）
6. 从浏览器地址栏获取 bot_id。URL 格式如：
   `https://www.coze.cn/space/xxxxx/bot/73428668xxxxx`
   其中 `73428668xxxxx` 就是 `bot_id`

> 注意：必须把智能体**发布**后 API 才能调用。在编排页右上角点"发布"，勾选 API 渠道。

---

## 一、上传代码到 GitHub

### 方式 A：GitHub 网页上传（最简单）

1. 下载源码 zip 并解压
2. 登录 GitHub，右上角 **"+"** → **"New repository"**
3. 仓库名填 `image-to-excel`，选 Public，点 **"Create repository"**
4. 在新仓库页面点击 **"uploading an existing file"**
5. 把解压后的**所有文件和文件夹**拖进去（注意是里面的文件，不是外层文件夹）
6. 点底部 **"Commit changes"**

### 方式 B：本地 Git 推送

```bash
git init
git add .
git commit -m "图片识别转 Excel"
git remote add origin https://github.com/你的用户名/image-to-excel.git
git branch -M main
git push -u origin main
```

---

## 二、在 Vercel 部署

1. 访问 https://vercel.com ，用 GitHub 账号登录
2. 点击 **"Add New Project"**
3. 找到刚上传的仓库，点 **"Import"**
4. Framework Preset 会自动识别为 **Next.js**（无需修改）
5. 展开 **"Environment Variables"**，添加以下两个环境变量：

   | Name | Value |
   |------|-------|
   | `COZE_API_TOKEN` | 第 1 步获取的 `pat_` 开头的令牌 |
   | `COZE_BOT_ID` | 第 2 步创建的智能体的 bot_id（纯数字） |

6. 点击 **"Deploy"**

约 1 分钟后部署完成，你会得到一个永久域名：
`https://image-to-excel-xxx.vercel.app`

---

## 三、验证

1. 打开你的 Vercel 域名
2. 上传一张单据图片
3. 点击"开始识别"
4. 如果能返回表格数据，说明配置成功
5. 点击"下载 Excel"即可导出

---

## 常见问题

### 报错 "Incorrect API key provided"
- 原因：之前误把密钥配置成了 OpenAI 的 key 或用错了变量名
- 解决：本应用**不使用 OpenAI**。请在 Vercel 环境变量中只配置 `COZE_API_TOKEN`（pat_ 开头）和 `COZE_BOT_ID`，不要配置任何 `OPENAI_API_KEY`。

### 报错 "发起对话失败 / 4000 参数错误"
- 原因：智能体没有发布，或模型不支持图片理解
- 解决：回到 Coze 智能体编排页，选择视觉模型，并重新发布到 API 渠道。

### 报错 "bot not found / 无权限"
- 原因：bot_id 填错，或令牌权限不足
- 解决：核对 bot_id；重新生成令牌并勾选 chat、file 权限。

### 识别速度较慢
- 正常现象，图片识别需要 5-15 秒，代码已做轮询等待。

---

## 工作原理（自动适配）

代码会自动判断运行环境：
- **配置了 `COZE_API_TOKEN` + `COZE_BOT_ID`**（如 Vercel）：调用 Coze 官方开放 API
- **未配置**（如 Coze 沙箱预览环境）：使用沙箱内置能力，无需任何配置

这样在开发预览和正式部署时都能正常工作。

## 费用

- **Vercel**：免费版足够个人使用（100GB 带宽/月）
- **Coze API**：按模型调用量计费，图片识别为轻量调用，费用很低，具体参考 Coze 官网定价
