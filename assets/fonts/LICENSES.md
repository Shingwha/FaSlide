# 字体库许可说明（不随包分发字体文件）

自 2026-12-16 核心能力补全起，本目录只保留字体库元数据 [registry.json](registry.json) 与本说明，不再包含任何 TTF/OTF 字体字节；仓库、源码归档与发布包均不随附字体文件。27 款字体全部由 `@faslide/fonts` 在需要时从本机缓存 `<FASLIDE_HOME 或 ~/.faslide>/assets/fonts` 读取，或按注册表的 `url` / `mirrors` 下载后校验并原子落盘。使用或再分发下载得到的字体时，请以对应上游发布的许可原文为准。

注册表的 `license` 字段是上游字体库（free-font 镜像）对许可的摘要，不构成法律意见：

| 注册表字体文件（缓存名） | 字体 / 角色 | 注册表注明的许可 |
|---|---|---|
| SourceHanSerifCN.ttf | 思源宋体 Source Han Serif CN Regular —— 正文衬线 / 编辑设计 | SIL OFL 1.1 免费商用 |
| LXGWXinXiHei.ttf | 霞鹜新晰黑 LXGW Neo XiHei Regular —— 清晰无衬线正文 | 注册表注明为免费商用（IPA Font License 1.0 系） |
| AlimamaShuHeiTi-Bold.ttf | 阿里妈妈数黑体 Bold —— 几何粗体展示 / 强标题 | 阿里妈妈免费商用字体许可 |
| 其余 24 款 | 见注册表 `key` / `family` / `license` / `url` | 以注册表逐项注明及上游发布为准 |

## 历史来源

上述三款字体在早期阶段曾作为仓库资产随包分发，原始文件取自本机旧项目 open-pptd 的字体库（free-font 镜像），仅用于渲染与一致性验证。现已从 git 跟踪与工作树移除，不再属于 FaSlide 的仓库或发布产物；保留此表仅作为注册表下载项的许可与来源备注。

测试用微型 `Extra.otf` 夹具位于 `packages/fonts/test/fixtures/`（KaTeX 0.16.22，MIT），来源与范围见该目录 README；它不是字体库资产，也不进入发布归档。
