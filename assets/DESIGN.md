# 星海之岛 · 原木奶油风 UI 设计契约

## 目标

星海之岛（原星浮 App）是一款个人生活记录与记账 App。本原型面向移动端，交付「原木奶油风」全套 UI：设计令牌、组件库，以及生活账本首页、记一笔、统计、我的四个核心页面，用于视觉确认与后续实现参考。

## 视觉方向

原木奶油风：像午后阳光晒暖的奶油色木屋。奶油白底、原木棕主色、暖橘点缀，圆角饱满、阴影柔和、留白充足。卡片是奶油便签纸质感，图标用食物、家居感的 emoji 呈现。整体克制统一，不使用高饱和渐变与玻璃拟态。

## 设计令牌（Token）

令牌统一定义在 `theme.css`：

- 主色原木棕 `--color-primary` #b07b4f，深棕 `--color-primary-dark` #8a5a35，浅棕底 `--color-primary-soft` #f3e6d3，暖橘点缀 `--color-accent` #e8a05c
- 背景奶油白 `--color-background` #fbf6ee，卡片面 `--color-surface` #fffdf8，次级面 `--color-surface-2` #f6edde
- 文字深棕 `--color-text` #3e2e20，次要文字 `--color-muted-text` #9a8674，边框 `--color-border` #eadcc8，焦点 `--color-focus` #c98a4b
- 语义色：成功 `--color-success` #7b9e6b，危险 `--color-danger` #c96f5b
- 字体：系统圆润无衬线 `--font-body` / `--font-display`（PingFang SC / 系统默认）
- 圆角：`--radius-sm` 12px、`--radius-md` 20px、`--radius-lg` 28px；间距基数 `--space-unit` 4px；内容宽度 `--content-width` 28rem
- 阴影：卡片 `--shadow-card`，底部导航 `--shadow-nav`，悬浮汇总卡 `--shadow-float`

## 共享壳层

- 移动端单列布局：`body.mobile-shell` 最大宽度 28rem 居中，`min-height: 100dvh`
- 顶部 `app-header` 吸顶，适配 `env(safe-area-inset-top)`；编辑页使用左侧圆形返回按钮
- 一级页面（home / stats / mine）共享固定底部导航：生活账本 / 统计 / 我的，当前项 `aria-current="page"`；record 为编辑页，不显示底部导航，改用顶部返回与底部固定保存按钮
- 卡片统一 `card` 样式：surface 底 + 1px 边框 + `--radius-md` + `--shadow-card`

## 页面

| 页面 | 文件 | data-page-id | 说明 |
| --- | --- | --- | --- |
| 组件库总览（入口） | ui-kit.html | ui-kit | 色板、按钮、输入框、选择控件、卡片、底部导航、底部弹层、空状态、页面索引 |
| 生活账本 | home.html | home | 今日汇总卡、记一笔入口、本月预算进度、今日账目列表 |
| 记一笔 | record.html | record | 收支分段切换、金额输入、分类选择、备注、日期、保存 |
| 统计 | stats.html | stats | 月份切换、本月汇总、分类占比、每日支出趋势 |
| 我的 | mine.html | mine | 用户卡片、设置菜单、版本信息 |

页面关系：ui-kit 为入口页，链接到四个核心页面；home / stats / mine 通过底部导航互通；home 的「记一笔」进入 record；record 保存与返回回到 home；mine 提供返回组件库的入口。

## 状态与交互

- 按钮：默认、禁用（`disabled`）、加载（`.btn-loading` + `aria-busy`）
- record：收支分段按钮与分类格子使用 `aria-pressed` 表示选中；金额输入框 `inputmode="decimal"`；点击保存返回 home
- ui-kit：底部弹层通过 `aria-expanded` / `aria-controls` 控制，带遮罩与取消 / 删除操作
- stats：月份切换按钮更新月份标签（`aria-live="polite"`）
- 空状态：列表为空时显示图标、说明与引导按钮（ui-kit 空状态示例 `data-state="empty"`）
- 页面容器使用 `data-state="default|empty|loading|error|complete"` 标记当前状态
- 尊重 `prefers-reduced-motion`，关闭过渡与动画

## 资产与来源

- 无外部图片资产：图标全部使用 emoji 字符或纯 CSS 图形，不引用外部资源
- 设计参考：项目仓库 `DESIGN.md` 的记账分类体系（餐饮、购物、交通、居住、娱乐、医疗、学习、其他）与 1.1.0 记账模块功能
- 令牌来源：`theme.css`（本原型唯一设计令牌来源）
