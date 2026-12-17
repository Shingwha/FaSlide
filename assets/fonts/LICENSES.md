# 字体库许可说明

本目录保存字体库元数据 [registry.json](registry.json) 与本说明。仓库、源码归档和发布包只包含元数据，不包含 TTF/OTF 字体字节。注册表中的 27 款字体由 `@faslide/fonts` 按需从本机缓存 `<FASLIDE_HOME 或 ~/.faslide>/assets/fonts` 读取，或按注册表的 `url` / `mirrors` 下载后校验并原子写入缓存。使用或再分发下载得到的字体时，请遵守对应上游发布的许可原文。

注册表的 `license` 字段是上游字体库（free-font 镜像）对许可的摘要，不构成法律意见：

| 注册表字体文件（缓存名） | 字体 / 角色 | 注册表注明的许可 |
|---|---|---|
| SourceHanSerifCN.ttf | 思源宋体 Source Han Serif CN Regular —— 正文衬线 / 编辑设计 | SIL OFL 1.1 免费商用 |
| LXGWXinXiHei.ttf | 霞鹜新晰黑 LXGW Neo XiHei Regular —— 清晰无衬线正文 | 注册表注明为免费商用（IPA Font License 1.0 系） |
| AlimamaShuHeiTi-Bold.ttf | 阿里妈妈数黑体 Bold —— 几何粗体展示 / 强标题 | 阿里妈妈免费商用字体许可 |
| 其余 24 款 | 见注册表 `key` / `family` / `license` / `url` | 以注册表逐项注明及上游发布为准 |

## 来源备注

注册表字体条目沿用 free-font / open-pptd 字体目录的索引信息，用于按需定位上游字体文件并记录其许可摘要。字体文件归各上游作者所有，FaSlide 不重新分发字体字节。

测试用微型 `Extra.otf` 夹具位于 [tests/support/fixtures](../../tests/support/fixtures)，来源与范围见该目录 [README](../../tests/support/fixtures/README.md)；它属于测试输入，不是字体库资产，也不进入发布归档。
