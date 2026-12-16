# 图标速查（Lucide-only · 394）

`@faslide/sdk` 图标只有 Lucide 一套：`LIBRARY_ICON_PATHS` 394 条唯一路径（`lucide-static v0.468.0`，ISC），可编辑的原生描边自定义几何，不是图片、图标字体、外链 SVG 或运行时依赖。仅描边，无彩色/填充图标、旧 20 精选（`icon()`/`ICON_NAMES`）或其他图标库；合法名即下方 394 个精确小写 kebab-case 名，未知名抛“未知扩展图标”。

## API 与选项

```ts
import { libraryIcon, LIBRARY_ICON_NAMES } from "@faslide/sdk/icons"; // 根入口 @faslide/sdk 同样导出
const insight = libraryIcon("lightbulb", { // 原生描边 Path Shape；可放 nodes、布局或 group children
  id: "icon-insight",       // 默认 icon-<name>；同页两次同名图标须给唯一 id
  name: "lucide:lightbulb", // 默认 lucide:<name>；仅图层名，可重复
  box: [108, 112, 36, 36],  // 默认 [0, 0, 28, 28]；正式页务必显式定位
  color: "accent.base",     // 默认 ink.primary；须是主题语义色角色
  strokeWidth: 1.75,        // 默认 2；实线线宽，不是字号或透明度
  opacity: 0.9,             // 可选，默认 1
});
const total = LIBRARY_ICON_NAMES.length; // 394；可用 .includes(name) 运行时查名
```

- `libraryIcon(name, options)` 返回普通 `ShapeNodeDef`（`kind:"shape"`、`geometry.kind:"path"`、24×24 viewBox），仅描边：`fill:null`、实线 `stroke(color, strokeWidth)`，圆点也由短描边线段表达，无填充面。可放 nodes、布局或 `group`（局部坐标），可按 `id` 作动效目标。
- `IconOptions` 只有 `id/name/box/color/strokeWidth/opacity` 六项；无 `fill`、`dash`、渐变、`tags`、`layer`、`locked`。`LibraryIconName` 只是 `string`，拼错类型检查不报错，须查 `LIBRARY_ICON_NAMES` 或索引。子入口可按需加载，根入口重导出同一份；`LIBRARY_ICON_PATHS`/`tupleCommands` 为内部实现。

## 颜色、尺寸与使用节制

- **只用语义色**：常规说明 `ink.secondary`（标题旁可 `ink.primary`/`accent.base`），弱辅助 `ink.muted`；焦点/锚点 `accent.base`（一屏 1–3 个）。浅强调底 `accent.soft`+`accent.base`，实心徽章 `accent.base` 底+`accent.onBase`，深色面 `surface.inverse`+`ink.inverse`。不写 hex，不随机套 `data.categorical.*`；主题按角色取色。
- **状态不只靠色**：`status.{positive,caution,critical,info}` 的 `.fg` 配同组 `.bg` 浅底，并配文字或不同轮廓，不只靠红绿。
- **尺寸与线宽**：默认 28px 适合正文/卡片，行内不小于 16–18px；`h3` 旁 24–28px；大数字角标 36–48px；封面大图标 64–96px。`strokeWidth` 默认 2 适合 24–32px；18–22px 可 2 或 1.75；48px 以上 1.5–1.75；同类统一。
- **留白与层级**：图标与文字隔 8–12px，卡片内缘留 16–24px；加圆角/圆形徽章底时每边比图标 `box` 大 12–16px 并同心（28px 图标放 56×56 底，偏移 14px）。一张卡至多一个主图标，不与大 `metric` 数字抢焦点。
- **节制与边界**：封面 0–1 个概念图标，内页每页 0–4 个语义图标，信息图每模块至多一个；不逐条/逐格/逐标题贴。图标只是辅助标记，不单独承载意义，不代替原生图表、数据、按钮或官方标志；不用 `sparkles` 堆 AI 感、`rocket` 暗示高增长、`award`/`medal` 编造获奖。`github`/`figma`/`slack` 等是通用单色线性符号，非官方彩色 logo，不暗示合作；真实 logo 用授权图片。Lucide 细线图标不与预置块状形状混作同级；可形状做底、图标做标记。

## 常用推荐（精选）

- **导航结构**：house, compass, map-pin, arrow-right, chevron-right, layout-dashboard, workflow
- **数据经营**：chart-column, chart-line, chart-pie, trending-up, target, table, database
- **商业协作**：briefcase, building, store, factory, truck, credit-card, rocket, lightbulb, users, user-check
- **文档内容**：file-text, file-check, folder-open, notebook-pen, book-open, newspaper, clipboard-list, image
- **安全风控**：shield-check, shield-alert, lock, key, fingerprint, siren, triangle-alert, bug
- **通用操作**：check, circle-check, circle-check-big, circle-x, info, settings, refresh-cw, trash-2, pencil, copy
- **时间计划**：calendar, calendar-clock, calendar-check, clock, timer, hourglass, milestone
- **技术产品**：cpu, server, hard-drive, cloud-upload, monitor, laptop, code, terminal, git-branch, bot, component, blocks
- **研学行业**：graduation-cap, library-big, lightbulb, globe, mountain, leaf, thermometer, plane, coffee, heart

## 全量索引（394，字母序）

以下即 `LIBRARY_ICON_NAMES` 全部成员，仅按字母重排便于查名；精确匹配后传给 `libraryIcon`，或运行时查 `LIBRARY_ICON_NAMES`。

<!-- ICON_INDEX_START -->
```text
accessibility, activity, alarm-clock, align-center, align-end-horizontal, align-end-vertical, align-left,
align-right, align-start-horizontal, align-start-vertical, angry, apple, archive, arrow-down,
arrow-down-left, arrow-down-right, arrow-left, arrow-right, arrow-up, arrow-up-left, arrow-up-right, at-sign,
award, baby, badge-alert, badge-check, badge-dollar-sign, badge-help, badge-info, badge-plus, banknote,
baseline, battery, beer, bell, bell-off, bell-ring, bike, binary, blocks, bluetooth, bold, book, book-marked,
book-open, bookmark, bot, box, boxes, braces, brain, briefcase, bug, building, building-2, bus, cake,
calculator, calendar, calendar-check, calendar-clock, calendar-days, calendar-plus, calendar-x, camera, car,
chart-area, chart-bar, chart-column, chart-line, chart-pie, chart-scatter, check, check-check, chevron-down,
chevron-left, chevron-right, chevron-up, chevrons-down, chevrons-left, chevrons-right, chevrons-up, circle,
circle-alert, circle-check, circle-check-big, circle-dollar-sign, circle-help, circle-play,
circle-user-round, circle-x, circuit-board, clipboard, clipboard-check, clipboard-list, clock, clock-3,
clock-4, cloud, cloud-rain, cloud-upload, code, code-xml, coffee, coins, columns-3, combine, compass,
component, contact, copy, copyright, cpu, credit-card, crosshair, cup-soda, database, diamond, divide,
dollar-sign, droplet, equal, eraser, euro, expand, eye, eye-off, facebook, factory, fast-forward, figma,
file, file-check, file-plus, file-spreadsheet, file-text, filter, fingerprint, flame, flower-2, focus,
folder, folder-closed, folder-git-2, folder-open, folder-sync, frown, fullscreen, gamepad-2, gauge, gift,
git-branch, git-commit-horizontal, git-merge, git-pull-request, github, glasses, globe, graduation-cap,
grid-2x2, grip, grip-horizontal, grip-vertical, group, hand, hard-drive, hash, heading-1, heading-2,
heading-3, headphones, heart, hexagon, highlighter, history, hourglass, house, id-card, image, image-plus,
images, inbox, info, instagram, italic, kanban, key, keyboard, lamp, landmark, laptop, laugh, layers,
layers-2, layout-dashboard, layout-grid, layout-list, layout-template, leaf, library, library-big, lightbulb,
link, link-2, linkedin, list, list-checks, list-ordered, loader, loader-circle, lock, lock-open, log-in,
log-out, mail, map, map-pin, maximize, medal, meh, memory-stick, menu, message-circle, message-square,
message-square-warning, mic, mic-off, milestone, minimize, minus, monitor, moon, mountain, mouse,
mouse-pointer, mouse-pointer-2, mouse-pointer-click, move-down, move-horizontal, move-left, move-right,
move-up, move-vertical, music, navigation, network, newspaper, notebook, notebook-pen, octagon,
octagon-alert, package, paint-bucket, paintbrush, palette, party-popper, pause, pen-tool, pencil, percent,
phone, pipette, pizza, plane, play, plug, plus, podcast, pound-sterling, power, printer, puzzle, quote,
radio, receipt, rectangle-horizontal, redo, redo-2, refresh-ccw, refresh-cw, repeat, rewind, rocket,
rotate-ccw, rotate-cw, rows-3, rss, save, save-all, scan-face, scan-line, scissors, scroll-text, search,
send, send-horizontal, server, settings, settings-2, shapes, share, share-2, sheet, shield, shield-alert,
shield-check, shield-x, ship, shopping-bag, shopping-cart, shrink, shuffle, siren, skip-back, skip-forward,
slack, sliders-horizontal, sliders-vertical, smartphone, smile, snowflake, sparkles, speaker, sprout, square,
square-kanban, stamp, star, sticker, store, strikethrough, sun, table, tablet, tag, tags, target, tent,
terminal, text, thermometer, thumbs-down, thumbs-up, ticket, timer, timer-reset, touchpad, train-front,
trash, trash-2, tree-pine, trending-down, trending-up, triangle, triangle-alert, trophy, truck, tv, twitter,
type, umbrella, underline, undo, undo-2, ungroup, unlink, user, user-check, user-cog, user-minus, user-plus,
user-round, user-x, users, utensils, video, volume-2, volume-x, wallet, wallet-cards, wand-sparkles,
warehouse, watch, waypoints, webhook, wifi, wind, wine, workflow, x, youtube, zap, zoom-in, zoom-out
```
<!-- ICON_INDEX_END -->
