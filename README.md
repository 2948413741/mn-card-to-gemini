# CardToGemini v0.6.4（卡片菜单直出「问 Gemini」 + 一键剪贴板 + 自动跳转）

面向 **iPadOS（兼容 macOS）** 的 MarginNote 5 + Gemini 极速协同插件：在脑图或文档中**点一下任意卡片**，卡片旁会直接弹出蓝色 **「问 Gemini」** 按钮 → 点一下自动生成**无 OCR 干扰**的高清长图、静默写入系统剪贴板（`UIPasteboard`）并自动打开 Gemini（或执行你的 iPadOS 快捷指令），过去直接点粘贴即可！

## v0.6.4 核心体验：点卡即现「问 Gemini」

1. **点任意卡片**：MarginNote 弹出卡片菜单的同时，卡片旁自动浮出蓝色 **「问 Gemini」** 快捷按钮（智能避让原生菜单，菜单关闭时自动隐藏）。
2. **点「问 Gemini」**：自动抓取该卡片原图与手写/笔记（已过滤 MarginNote 自动 OCR 文字），渲染带当前 Prompt 的高清长图写入系统剪贴板，并自动按设定跳转 Gemini。
3. **切回 MN5 一键回贴**：复制 Gemini 回答后切回 MN5，点底栏 **「回贴」** → 自动读取剪贴板、清洗 Markdown 并写入刚才提问的那张卡片（支持一键撤销）。
   - **v0.6.4 公式自动修复**：从 Gemini 网页复制时丢失的 `$` 定界符会自动补回（如 `f_{\max}`、`\mu`、`\theta > 0` → `$…$`；`\(…\)`/`\[…\]` → `$…$`/`$$…$$`；整行等式 → 独立公式块），回贴后公式正常渲染，代码块不受影响。

## 3 种复制后自动跳转模式（在「展开」面板里 1 点切换并自动记住）

1. **直开网页（默认，零配置）**：写入系统剪贴板后自动打开 Safari 的 `https://gemini.google.com/app`，直接粘贴即可。
2. **快捷指令（直达 Gemini App）**：写入系统剪贴板后自动调用 `shortcuts://run-shortcut?name=打开Gemini`（指令名可自定义）。
   - **iPad 快捷指令 10 秒配置**：打开系统「快捷指令」App → 点右上角 `+` → 搜索添加 **「打开 App」** → 选择 **Gemini** → 把该快捷指令重命名为 **`打开Gemini`**，完成！
3. **仅复制（分屏用）**：当你处于左右分屏（左 MN5 + 右 Safari）时，只静默写入剪贴板不切屏。

## 底部浮条辅助能力

- **「复制图」/「复制文」**：同样保留，支持多卡拼图或直接复制结构化 Markdown。
- **「+ 拼卡」**：多卡跨页合并时，逐张点 `+ 拼卡` 暂存，再点 **「复制图」** 合成一张长图发走。
- **「回贴」**：原生静默读取剪贴板、清洗 Markdown 并写入目标卡片。

## iPad 更新步骤

1. 在 MarginNote 5「设置 → 插件」删除旧版 `CardToGemini`。
2. 从 Google Drive 导入 `CardToGemini-0.6.4.mnaddon` 与 `CardToGemini-0.6.4.mntemplate`。
3. 切换到 **CardToGemini 协同模板** 并重新进入学习集，点击任意卡片即可看到 **「问 Gemini」** 按钮。

## 下载

到 [Releases](https://github.com/2948413741/mn-card-to-gemini/releases) 下载最新的 `.mnaddon` 与 `.mntemplate`。

## 从源码构建

```bash
pnpm install
pnpm check && pnpm build && pnpm package   # 产物在 release/
```

## 开源协议

[MIT](LICENSE)
