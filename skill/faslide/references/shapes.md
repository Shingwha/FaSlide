# 形状与预置路径速查（81 个原生预设）

> 以 `@faslide/sdk` 的 `PRESET_SHAPE_NAMES`、`PRESET_SHAPE_GROUPS`、`PRESET_SHAPES` 为准；预设形状为固定原生路径，不接受 `adjustments` 参数。

## 1. 一条事实

**81 个预设全是原生自定义几何（custGeom）**：`presetShape(name, options)` 把固定 100×100 路径交给 `path(...)`，输出 `kind:"shape"`、`geometry.kind:"path"`；Scene 与 PPTX 共用同一路径，不依赖系统预设、图片或图标字体。**无 `adjustments`、旋转或翻转参数**，方向靠命名变体（`arrowUp`/`arrowDown`）；只按 `box` 绝对定位缩放（非等比会拉伸），不会自动避让、缩字或修复重叠/越界/压边，见 §5。

## 2. API 速览

```ts
import { PRESET_SHAPE_NAMES, PRESET_SHAPE_GROUPS, presetShape, line, stroke } from "@faslide/sdk";
// PRESET_SHAPE_NAMES：81 项；PRESET_SHAPE_GROUPS 为六组 {id, names}
presetShape("flowDecision", {
  id: "budget-ok", // 默认 shape-<name>，同页重复须显式唯一
  box: [530, 250, 160, 160],
  fill: "status.info.bg", stroke: stroke("status.info.fg", 1.5), text: "预算达标？",
  textOptions: { role: "h3", align: "center", verticalAlign: "middle", inset: { top: 34, right: 38, bottom: 34, left: 38 } },
});
// 直线箭头用 line()/connector；无原生折线/曲线/自动吸附
line({ id: "flow-1", from: [692, 414], to: [692, 456], stroke: stroke("ink.secondary", 1.5, { endArrow: "triangle" }) });
```

| API | 用途与要点 |
|---|---|
| `rect` / `roundRect({...opts, radius})` | 卡片、色块首选；`radius` 必填 px（常用 12–24，不超过短边一半）。 |
| `ellipse` | 圆点、头像底、状态灯；占比用原生图表。 |
| `path(viewBox, commands, opts?)` | 自绘：`M/L{x,y}`、`Q{cx,cy,x,y}`、`C{c1x,c1y,c2x,c2y,x,y}`、`Z`；可 `fillRule:"evenodd"`，缩放进 `box`。 |
| `shape({geometry,...})` / `text(...)` | 通用入口；`presetShape` 返回同类型 `ShapeNodeDef`。`text()` 即仅文字的 `rect` Shape。 |
| `line({from,to,...})` / `connector` | 原生直线；顶层 `from/to` 用幻灯片绝对坐标 `[x,y]`/`{x,y}`，作为 group 子节点时用组内局部坐标；包围盒至少 1px。默认 `ink.primary` 1px 实线；无折线、曲线、自动绑定。 |
| `stroke(color, width=1, opts?)` | 第三参是对象 `{dash?,opacity?,startArrow?,endArrow?}`；`dash`=`solid/dash/dot`，箭头=`triangle/stealth/diamond/oval/none`。**箭头仅对 `line` 几何生效**，预设/矩形描边加箭头无效。 |

- 预设选项是去掉 `geometry` 的 `ShapeOptions`（`id/box/fill/stroke/shadow/text/textOptions/opacity/name/tags/layer/locked`）；`fill` 可为角色、`solid()`、`gradient()` 或 `null`。默认 `box:[0,0,80,80]`、`fill:"accent.soft"`、`stroke("border.subtle",1)`、`id:"shape-<name>"`、`name:"preset:<name>"`；显式 `null` 保留无填充/无描边。
- 坐标单位逻辑 px（默认 1280×720）。`stack/row/grid` 是透明排版容器；`group` 子节点用相对左上角的局部坐标，`line()` 顶层用页面绝对坐标，作为 group 子节点时改用组内局部坐标。

## 3. 81 个预设（按 `PRESET_SHAPE_GROUPS` 分组顺序）

名称大小写敏感，传给 `presetShape`；中文仅作用途提示，非运行时字段。六组与 `PRESET_SHAPE_NAMES` 成员相同。

### basic · 基础与符号（17）

- `triangle`：尖朝上三角；金字塔分层、顶层，内接区小。
- `diamond`：菱形；核心概念、四象限焦点，慎放长标签。
- `pentagon`：五边形；五要素/五步徽章，不宜包长文。
- `hexagon`：左右尖六边形；六要素并列、能力单元。
- `octagon`：切角八边形；边界、约束、风控，无固有语义。
- `plus`：实心粗加号；叠加、协同、医疗，非细线图标。
- `trapezoid`：上窄下宽梯形；漏斗分层、底座，非转化率图。
- `parallelogram`：右斜平行四边形；输入输出、变换；数据流用 `flowData`。
- `rightTriangle`：直角在左下；增量、斜坡装饰，不代表面积。
- `teardrop`：尖朝上的水滴；液体、冷却、滴状标记，少用。
- `donut`：环宽固定圆环；闭环、环形结构；占比用 `doughnut` 图表。
- `foldedCorner`：右上折角便签/文件；备忘、资料卡，避开折角。
- `plaque`：切角铭牌；证章、眉标、重点结论牌，宜纸感。
- `homePlate`：右端尖五边形；右指标签、流程出口名，非房屋。
- `cube`：等轴测线框立方体；三维、模块、仓储隐喻。
- `moon`：弯月；夜间、睡眠、低活跃时段，须配文字。
- `sun`：圆心加 12 道放射光；日照、白天、能量，贴边易糊。

### flow · 流程图标准符号（20）

- `flowProcess`：矩形处理框；标准操作/处理步骤，流程主体。
- `flowAlternateProcess`：圆角处理框；替代、自动化步骤，靠标签区分。
- `flowDecision`：菱形判断框；是/否分支，标签与连线另放。
- `flowTerminator`：胶囊起止框；开始、结束、触发事件，放短词。
- `flowData`：平行四边形数据框；输入/输出、信息流步骤。
- `flowDocument`：波浪底文档框；报告、交付输出，流程文档首选。
- `document`：与 `flowDocument` 同轮廓；通用报告/文件卡，二选一。
- `flowPredefinedProcess`：两侧竖线预定义框；子程序、封装模块，少放字。
- `flowManualOperation`：上宽下窄倒梯形；人工操作、审核，对比自动化。
- `flowPreparation`：左右尖六边形准备框；准备、初始化、校准。
- `flowConnector`：小圆连接符；页内接续、编号、汇聚，不是连线。
- `flowOffpageConnector`：上平下尖页外连接符；跳附录/另册，写清去向。
- `flowMagneticDisk`：叠层圆柱磁盘；持久化存储、数据库的流程符号。
- `flowMerge`：上宽下尖倒三角；多路合并汇聚，配去向标签。
- `flowExtract`：下宽上尖向上三角；提取子项、向上输出。
- `flowDisplay`：上下平、左右弧边；展示或呈现给用户，非屏幕。
- `flowDelay`：左直右圆 D 形框；等待、排队、缓冲，时长写备注。
- `flowCollate`：两端宽中部窄；归并、汇总、校对，小尺寸易糊。
- `flowManualInput`：顶边倾斜输入框；人工录入、问卷、键盘输入。
- `flowPunchedCard`：左上切角打孔卡片；档案介质、历史留痕，现代少用。

### arrows · 箭头族（19）

- `arrowRight`：右向粗块箭头；正向推进、左到右阶段，靠标签。
- `arrowLeft`：左向粗块箭头；回流、回退、逆向流程，勿反用。
- `arrowUp`：向上粗块箭头；增长、提升、上升，定量用图表。
- `arrowDown`：向下粗块箭头；下降、降本，负面配 `status.critical` 与文字。
- `doubleArrow`：水平双向粗箭头；双向关系、权衡、区间。
- `chevronRight`：右指折角带；阶段导航，多枚等距等尺寸，非图标。
- `chevronLeft`：左指折角带；返回上一步、回看，方向语义一致。
- `chevronUp`：上指折角带；展开/收起、返回顶层，非增长箭头。
- `chevronDown`：下指折角带；下拉、下沉到下一层，不能旋转代替。
- `notchedRightArrow`：尾端凹口右向箭头；加速、跃迁、突破，一页一条。
- `upDownArrow`：垂直双向箭头；上下波动、伸缩、调节、权衡。
- `quadArrow`：四向粗箭头；全渠道覆盖、中心辐射，适合封面/章节。
- `bentArrow`：先下后右的 L 形弯箭头；绕行后抵达，方向固定。
- `bentUpArrow`：先右后上的 L 形折转；横向推进后的上升、跃升路径。
- `curvedRightArrow`：左下扬向右上、箭朝右；增长加速、突破的动势隐喻。
- `curvedLeftArrow`：右下扬向左上、箭朝左；反向动势/回流，数据页慎用。
- `curvedUpArrow`：右下起弧、箭朝上；向上突破、势能上升的动能隐喻。
- `curvedDownArrow`：左上起弧、箭朝下；下行压力、衰退隐喻，配事实标签。
- `uturnArrow`：左侧上行、右侧下行的 U 形回转；重试、返工、循环迭代。

### callouts · 标注与气泡（6）

尾巴属于路径、固定朝左下，**不可移动或指向任意坐标**；需指向右上目标时把气泡放目标左上，或用 `line()` 另画引线。文字避开尾巴。

- `speechBubble`：直角矩形气泡加左下尾；原声、引述，长文改卡片。
- `rectCallout`：直角矩形标注框；图表旁注释、要点强调。
- `roundRectCallout`：圆角标注框；产品说明、友好提示、培训小贴士。
- `ellipseCallout`：椭圆语音气泡；口语引述、访谈/声音，只放一句。
- `cloudCallout`：云朵主体加小泡尾；脑暴、设想、非正式提醒。
- `thoughtBubble`：同 `cloudCallout` 云朵形；内心想法、待验证假设。

### stars · 星形与放射形（11）

直边放射星形，尖度/内凹固定不可调；不承载正文，高角数小尺寸会糊，说明外置。没有 `star5` 别名。

- `star`：经典五角星；评分、推荐、荣誉、收藏。
- `burst`：八芒 16 顶爆炸形；促销、发布惊喜，正式/学术禁用。
- `star4`：四角细尖星；闪光、亮点、精品感，与 `sparkle` 择一。
- `star6`：六角星；品质徽章、承诺、纪念章，注意宗教敏感。
- `star7`：七角星；稀有、幸运、特色徽章，正文页少用。
- `star8`：八角星；罗盘、荣誉、优选标记，可叠圆底成奖章。
- `star10`：十角星；放射徽章、里程碑光芒，中大型仅作焦点。
- `star12`：十二角星；节庆底纹、包装感，装饰强，不作数据点。
- `star16`：十六角星；花边奖章底、年度高光，小尺寸易糊。
- `star24`：二十四角细密星；大型花饰背景、水印，不宜小尺寸。
- `star32`：三十二角最密放射纹；仅大型节庆装饰，小尺寸无细节。

### decorative · 装饰与隐喻（8）

- `cloud`：纯云朵无尾泡；天气、云服务、云端隐喻。
- `wave`：单道闭合波浪带；流动、波动、章节分隔动势，非折线图。
- `doubleWave`：双峰起伏波浪带；节奏、流动、封面底纹，正文慎用。
- `ribbon`：两端内凹飘带；章节题签、短口号、横幅，只放短词。
- `heart`：心形；关怀、公益、健康情感，严肃报告少用。
- `shield`：盾牌轮廓；安全、防护、合规，不含对勾，须配结论文字。
- `lightning`：闪电；能源、快速响应、灵感，勿表下降/故障或危险。
- `sparkle`：曲边四芒闪光；AI、新亮点、创意高光，克制不滥用。

## 4. 选型与禁忌速查

- **容器与流程**：卡片/模块用 `rect`/`roundRect`，步骤用 `flowProcess`/`flowAlternateProcess`；判断 `flowDecision`（非流程焦点可 `diamond`），起止 `flowTerminator`、输入输出 `flowData`、人工 `flowManualInput`/`flowManualOperation`、准备 `flowPreparation`。分支标签与箭头用 `line()` 另放；勿把长条件塞菱形或冒充真实拓扑。
- **文档、阶段与方向**：`flowDocument` 与 `document` 同轮廓二选一，轻便签 `foldedCorner`；阶段用等距 `chevronRight` 或 `arrowRight`/`notchedRightArrow` 主轴，转向 `bentArrow`/`bentUpArrow`/`uturnArrow`，四向覆盖 `quadArrow`。别混搭文件框、靠旋转臆造方向或用箭头表精确趋势；方向须与文字一致。
- **标注、荣誉与装饰**：注释引用用 `roundRectCallout`/`rectCallout`/`speechBubble`/`ellipseCallout`，精确指向另画直线引线；荣誉徽章 `star`/`star6`/`star8`，`star4` 或 `sparkle` 一页选一且限量；纸感母题 `plaque`/`ribbon`/`wave`，数字感 `chevronRight`/`quadArrow`/`curvedUpArrow`。正式结论不用 `cloudCallout`/`thoughtBubble`；审计、科研、合规不用 `burst` 或星形冒充显著性/评分/认证；数据区不铺装饰，无依据不用 `heart`/`lightning`/`sparkle`，小尺寸不用高角数星。
- **原创轮廓与体系**：用 `path(viewBox, commands, opts)` 或 `shape({geometry})`；不自造预设名、`adjustments`/旋转或位图当 path。Lucide 细线图标与预置块状形状不当同级混排（可形状做底、图标做标记）。

## 5. 容量、排版与禁忌

- **容量按内接矩形，不按外接框**：文字写入同一 Shape，仅按 `box` 矩形行盒 + `inset` 排版，不会沿斜边、尾巴、折角、竖线或光芒避让。三角、菱形、星形、箭头、气泡的安全区远小于外框；预设内只放 1 个短标签/数字并给足内边距（默认 0），解释句外置或换 `rect`/`roundRect` 卡片。
- **默认与颜色**：仅省略或 `undefined` 才套默认样式，显式 `fill:null`/`stroke:null` 即无填充/无描边；同页重复预设须显式不同 `id`。只用主题语义角色（`surface.*`/`ink.*`/`accent.*`/`status.*` 等），不写 hex；状态配文字，不只靠色。
- **自动修复有限**：带文字 Shape 默认 `fit:"fixed"`，高度不足报 `LAYOUT_OVERFLOW` error；`fit:"growShape"` 只拉高当前 Shape（预设轮廓随形变），不缩字号、不挪邻居；`stack/row/grid` 子项超容报 error。编译器不检查重叠、对比度或单行超宽；这些视觉质量由预览图与真实 PowerPoint 验收。
- **禁忌与验收**：数据用原生图表，不用预设手绘伪趋势/伪占比（见 [charts.md](charts.md)）；`shield` 不是认证徽章，星形不是显著性符号，云朵/星爆不进正式数据、学术、合规页；非 `line` 描边加箭头无效，不依赖自动让位。交付前用 `faslide build` 确认零 error，并在真实预览/PowerPoint 核对对齐、换行、裁切与可读性；图标见 [icons.md](icons.md)。
