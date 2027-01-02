# FaSlide

[English](README.md) | [中文](README.zh-CN.md)

**[线上画廊](https://shingwha.github.io/FaSlide/)**

FaSlide 将一个自包含的 TypeScript 项目转换为原生、可编辑的 PowerPoint 演示稿。编写的文件是唯一事实来源，最终交付物是项目目录和生成的 `.pptx` 文件。

## 功能

- 原生可编辑文字、列表、形状、路径、表格、图表和公式。
- 原生图片裁剪（椭圆、圆角矩形、预设形状、自定义路径），支持 PNG、JPEG、GIF 和 SVG 素材。
- 布尔形状、径向渐变、54 种预设图案填充、发光效果，以及绑定到形状的连接线。
- 基于 TypeScript 函数的确定性 Flex/Grid 布局。
- 字体嵌入、幻灯片切换和对象动画。
- 跨平台 CLI，支持离线构建、显式字体下载和逐页 Web 预览。
- 类型化的设计变量主题（颜色、字体、命名的文字/形状/表格/图表样式），配合结构化诊断与作者路径定位。
- 内置面向 AI Agent 的 authoring Skill。

## 安装

运行 CLI（包括打包的运行时）需要 PATH 上有 Node.js 22 或更高版本；不需要 npm。

### CLI

Windows PowerShell：

```powershell
irm https://raw.githubusercontent.com/Shingwha/FaSlide/main/install.ps1 | iex
```

Linux 或 macOS：

```bash
curl -fsSL https://raw.githubusercontent.com/Shingwha/FaSlide/main/install.sh | sh
```

### Skill

```powershell
faslide skill install
```

## 快速开始

```powershell
faslide check my-deck
faslide build my-deck
faslide render my-deck
```

`check` 校验 deck，`build` 写出 `my-deck/my-deck.pptx`，`render` 为每页写出一张 PNG。安装、第一个 deck 和完整 CLI 参考见 [快速开始](docs/getting-started.md)；Agent 制作流程见 [SKILL](skill/faslide/SKILL.md)。

## 文档

| 我想…… | 阅读 |
|---|---|
| 安装、运行第一个 deck、查阅 CLI 命令 | [快速开始](docs/getting-started.md) |
| 制作或修改 deck（流程、布局、交付） | [Authoring Skill](skill/faslide/SKILL.md) |
| 查询类型、默认值、诊断与预览保真度 | [API 参考](skill/faslide/references/api.md) |
| 复制可运行示例 | [示例配方](skill/faslide/references/recipes.md) |
| 做视觉设计决策 | [设计指南](skill/faslide/references/design.md) |
| 了解内部架构 | [架构](docs/architecture.md) |
| 贡献、测试或发布 | [开发指南](docs/development.md) |
