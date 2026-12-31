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
- 内置面向 AI Agent 的 authoring Skill。

## 安装

需要 **Node.js 22 或更高版本**，不需要 npm。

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

### 验证

```powershell
faslide --version
faslide update check
faslide skill status
```

## 基本使用

```powershell
faslide build deck.ts -o deck.pptx
faslide render deck.ts
```

`build` 接受 `deck.ts` 文件或包含 `deck.ts` 的目录。校验失败时会阻止写出，并保留已有输出。构建过程离线运行；需要的字体请提前显式下载。`render` 将每页 PNG 输出到 `<deck>/render/`。

## 文档

- [快速开始](docs/getting-started.md)
- [Authoring Skill](skill/faslide/SKILL.md)
- [API 参考](skill/faslide/references/api.md)
- [示例配方](skill/faslide/references/recipes.md)
- [设计指南](skill/faslide/references/design.md)
- [架构](docs/architecture.md)
- [开发指南](docs/development.md)
