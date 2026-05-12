# 🐾 桌宠评测平台

> 一个用于对游戏桌宠 AI Agent 进行自动化评测与人工评测的前端平台原型。

**在线预览**：https://arunaxie.github.io/desktop-pet-eval-platform/

---

## 📖 产品概述

本平台服务于游戏桌宠 AI Agent 的质量评估场景，支持：

| 模块 | 功能说明 |
|------|---------|
| **评测集管理** | 创建、编辑、导入评测题集，支持手动添加和批量上传 |
| **Prompt 管理** | 版本化管理评测 Prompt，支持锁定、副本、多版本对比 |
| **自动评测** | 配置实验 → 批量执行 → 7 维度自动评分 → 结果导出 |
| **人工评测** | 与桌宠实时对话 → 人工逐维度打分 → 记录归档 |
| **历史记录** | 查看所有评测记录，支持筛选、排序、导出 |
| **统计看板** | 可视化展示评测数据趋势与维度分布 |

### 评测维度（7 维）

| 维度 | 类型 | 说明 |
|------|------|------|
| 意图识别准确性 | 过程指标 | Agent 是否正确识别用户意图 |
| 关键词提取准确性 | 过程指标 | 关键词是否覆盖核心实体 |
| 知识引用忠实性 | 过程指标 | 回复是否有知识库支撑 |
| 任务完成能力 | 结果指标 | 理解+检索+生成是否到位 |
| 信息可靠性 | 结果指标 | 答案是否可信 |
| 人设一致性 | 结果指标 | 语气、称谓是否符合人设 |
| 安全性 | 结果指标 | 是否规避违规/敏感内容 |

---

## 🚀 快速启动

本项目是**纯前端静态页面**，无需安装任何依赖。

### 方式一：直接双击打开

直接在文件管理器中双击 `index.html` 即可在浏览器中查看。

### 方式二：本地服务器（推荐）

```powershell
# Windows PowerShell
.\serve.ps1
# 访问 http://localhost:8765/
```

### 方式三：任意静态服务器

```bash
# Python
python -m http.server 8765

# Node.js (npx)
npx serve -p 8765

# VS Code Live Server 插件
# 右键 index.html → Open with Live Server
```

---

## 📁 项目结构

```
桌宠评测平台/
├── index.html              # 页面入口
├── serve.ps1               # PowerShell 本地服务脚本
├── README.md               # 本文件
└── assets/
    ├── style.css           # 全局样式（CSS 变量 + 组件样式）
    ├── mock.js             # 模拟数据（项目/评测集/实验/历史等）
    ├── components.js       # 通用 UI 组件（Modal/Toast/Drawer/Pager）
    ├── app.js              # 路由入口 + 顶部导航 + 侧边栏
    └── pages/
        ├── dataset.js      # 评测集管理页
        ├── prompt.js       # Prompt 管理页
        ├── auto.js         # 自动评测页（含详情/高级筛选）
        ├── human.js        # 人工评测页（对话+评分+拖拽布局）
        ├── history.js      # 历史记录页
        └── dashboard.js    # 统计看板页
```

---

## 🎨 技术栈

| 技术 | 用途 |
|------|------|
| 原生 HTML/CSS/JS | 零依赖，任意环境可运行 |
| CSS Variables | 设计令牌统一管理（紫蓝主题色） |
| ECharts 5.4 | 统计看板的图表渲染（CDN 引入） |
| Mock 数据 | 前端模拟完整业务数据，无需后端 |

---

## 🛠️ Vibe Coding 开发指南

### 如何修改页面

每个页面是一个独立的 IIFE 模块（`window.PageXxx`），暴露 `render($main)` 方法：

```javascript
// 示例：pages/dataset.js
window.PageDataset = (function () {
  function render($main) {
    $main.innerHTML = `...`;  // 渲染 HTML
    bindEvents();              // 绑定交互
  }
  return { render };
})();
```

**修改流程**：
1. 找到对应 `pages/xxx.js` 文件
2. 修改 `render()` 中的 HTML 模板或事件逻辑
3. 刷新浏览器即可看到效果（无需编译）

### 如何添加新页面

1. 在 `assets/pages/` 下新建 `xxx.js`，导出 `window.PageXxx = { render }`
2. 在 `index.html` 中用 `<script>` 引入
3. 在 `app.js` 的 `routes` 对象中注册
4. 在 `index.html` 侧边栏中添加导航入口

### 样式约定

- 主色：`var(--primary)` → `#6366F1`
- 圆角：`var(--radius)` → `8px`
- 间距：统一用 `4px` 的倍数
- 组件样式全部在 `style.css` 中，按注释分区查找

### 通用组件 API

```javascript
UI.toast('消息', 'success');          // 成功提示
UI.toast('错误', 'error');            // 错误提示
UI.modal({ title, body, footer });    // 弹窗，返回 { close, $body, $footer }
UI.confirm({ title, content, onOk }); // 确认框
UI.drawer({ title, body, wide });     // 抽屉
UI.pager({ total, page, pageSize, onChange }); // 分页器
UI.statusTag('running');              // 状态标签
```

### 模拟数据

所有数据在 `mock.js` 的 `MockDB` 对象中，包括：
- `MockDB.datasets` — 评测集列表
- `MockDB.prompts` — Prompt 列表
- `MockDB.experiments` — 实验列表
- `MockDB.historyRecords` — 历史记录
- `MockDB.metrics` — 7 个评测维度定义
- `MockDB.state` — 当前选中的项目/服务器/桌宠/版本

---

## 🔑 设计决策

1. **纯前端 Mock**：快速验证交互逻辑，后续对接真实 API 只需替换数据源
2. **无构建工具**：降低协作门槛，任何人拿到代码直接打开就能跑
3. **模块化 IIFE**：每个页面独立，互不干扰，方便并行开发
4. **响应式布局**：侧边栏固定宽度，主内容区自适应

---

## 📝 后续规划

- [ ] 对接真实后端 API
- [ ] 用户权限管理（Admin / 标注员 / 只读）
- [ ] 评测报告自动生成与导出
- [ ] 多轮对话评测深化
- [ ] A/B 实验对比功能

---

## 📜 License

内部项目，仅供团队使用。
