# CampusPlay

CampusPlay 现在被改造成了一个更贴近 Rochester Institute of Technology 场景的校园运动 MVP，并加入了更完整的产品结构、移动端 App 组织和深浅色主题。

## 当前能力

- RIT 内容版首页：场馆、运动项目和文案都替换为 RIT 场景
- RIT 登录入口：新增 `/auth/rit` 跳转，默认指向 `https://mycourses.rit.edu/`
- 本地开发登录：保留姓名 + 学号方式，便于继续开发和演示
- Light / Dark mode：会自动记住用户选择
- 首页 / 场地页 / 组局页 / 教练页 / 个人中心
- 场地列表、预约入口、地图位置、场地评论数
- 发布约局并支持时间 / 项目 / 水平 / 地点信息
- 约局操作：感兴趣、私聊发起者、我想参加、收藏、举报
- 发布教练 / 陪练服务并支持身份、训练方向、证书、认证、评分
- 教练筛选：项目、价格、性别偏好、是否有证书、是否校园认证
- 预约教练试课
- 本地 JSON 数据持久化
- UI 重构为“高级皮革质感 + 微型运动图案”风格，并按运动项目区分颜色

## 启动方式

1. 在项目目录运行：

```bash
npm start
```

2. 浏览器打开：

```text
http://localhost:3000
```

## 项目结构

- `server.js`：Node 原生 HTTP 服务和接口
- `index.html`：页面结构
- `styles.css`：界面样式
- `app.js`：前端交互和接口请求
- `data/data.json`：本地数据存储

## 当前接口

- `GET /api/bootstrap`：拉取首页所有数据
- `GET /auth/rit`：跳转到 RIT 账号登录入口
- `POST /api/login`：登录或注册本地用户
- `POST /api/matches`：发布约局
- `POST /api/matches/:id/interest`：标记感兴趣
- `POST /api/matches/:id/chat`：发起私聊
- `POST /api/matches/:id/join`：报名运动局
- `POST /api/matches/:id/favorite`：收藏运动局
- `POST /api/matches/:id/report`：举报运动局
- `POST /api/coaches`：发布教练服务
- `POST /api/bookings`：提交教练预约

## RIT 账号接入说明

当前版本做的是“接入口”和产品层适配，不是完整的 RIT 官方 SSO 集成。

- 现在点击 `Continue with RIT Account` 会跳转到 `/auth/rit`
- 服务端默认会再跳到 `https://mycourses.rit.edu/`
- 这只是把用户送到 RIT 入口，并不会自动带着登录态回到你的 App
- 如果你后面拿到 RIT 官方 SSO / Shibboleth 接入信息，可以通过环境变量覆盖：

```bash
RIT_SSO_URL=https://your-real-rit-sso-entry npm start
```

要做成真正登录成功并回到你自己的应用，还需要：

1. RIT 侧允许你的应用接入
2. 明确 callback URL
3. 拿到可识别用户身份的返回字段
4. 在后端建立 session 或 token 机制

## 下一阶段建议

1. 把 `/auth/rit` 升级为真正的 RIT SSO callback 流程。
2. 用数据库替代 `data/data.json`，如 PostgreSQL。
3. 增加 joined matches、举报、评价和通知系统。
