# DevCockpit

一个面向个人开发者的项目管理和日常工作记录工具。

## 功能

- 项目、任务、里程碑和风险管理
- 日历、日志和周复盘
- 清单、专注计时、依赖关系和阻塞项
- 可选的 AI 助手
- 本地 SQLite 数据存储
- 浅色与深色主题

## 快速开始

需要 Node.js 18+ 和 Git。

```bash
git clone https://github.com/spdore/dev-cockpit.git
cd dev-cockpit
npm install
npm run dev
```

浏览器打开 [http://localhost:3000](http://localhost:3000)。AI 功能可以在“设置”页面配置，不使用 AI 时无需配置。

## 本地数据

应用会将本地数据库放在 `database/` 目录。数据库、备份、环境变量和应用密钥均已被 Git 忽略，请勿提交或公开。

部署时建议设置一个足够长的随机 `DEVCOCKPIT_SECRET`，并将它保存在仓库之外。

## 常用命令

```bash
npm run dev       # 启动开发服务
npm run build     # 构建生产版本
npm start         # 启动生产服务
npm test          # 运行测试
npm run lint      # 代码检查
```

## 许可证

MIT
