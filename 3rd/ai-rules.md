# AI Rules · 归墟七章 · 青龙屿

> 本文档供 AI 辅助写作与维护时参考。所有规则均为当前生效标准。

---

## 一、项目结构

```
3rd/
├── index.html                    ← 唯一入口
├── _shared/
│   ├── app.js                    ← 核心渲染引擎
│   ├── style.css                 ← 全部样式
│   ├── manifest.json             ← 卷元数据（可读源）
│   └── manifest-data.js          ← 运行时副本（<script>加载）
├── content/
│   └── vol-1/ … vol-10/
│       ├── content.html          ← 叙事内容（源文件，直接编辑此文件）
│       └── content-data.js       ← 运行时副本（每次改content.html后必须重生）
├── characters/index.html         ← 人物介绍页
├── outline/guixu-outline.html    ← 故事大纲页
└── 线索与视角映射.html            ← 线索映射调试页
```

**核心原则**：`content.html` 是唯一源文件，`content-data.js` 是副本。改完 content.html 后必须重生对应 content-data.js。

---

## 二、角色命名规范

### 字辈谱
`承 → 厚 → 渊（男）/ 蕙（女） → 长`

### 当前角色（15人）

| 角色 | 字辈 | 代 | 身份 | 结局 |
|------|------|-----|------|------|
| 陆承运 | 承 | 14 | 家主，篡位者 | 卷一·第一起被害 |
| 陆渊亭 | 渊 | 16 | 长子 | 卷四·宗族堂 |
| 林素芬 | — | — | 陆渊亭之妻 | 卷四·宗族堂 |
| 陆蕙锦 | 蕙 | 16 | 次女，复仇策划者 | 幸存 |
| 赵廷芳 | — | — | 陆蕙锦之夫（外姓） | 卷四·宗族堂 |
| 赵廷玉 | — | — | 赵廷芳之弟（外姓） | 卷四·宗族堂 |
| 陆渊临 | 渊 | 16 | 三子，嫁祸对象 | 卷四·宗族堂 |
| 林景川 | — | — | 林素芬之兄（外姓） | 卷四·宗族堂 |
| 陆渊泽 | 渊 | 16 | 幼子，读者之眼 | 卷十·沉船 |
| 宋泊川 | — | — | 塾师，推理引导者 | 卷十·沉船 |
| 陈守正 | — | — | 管家，执行者 | 伪造死亡后潜逃 |
| 秋棠 | — | — | 女仆（陆渊临乳母） | 卷六·扼杀 |
| 秋荷 | — | — | 厨房杂役 | 卷六·扼杀 |
| 苏念慈 | — | — | 厨娘兼郎中 | 卷六·扼杀 |
| 陆长宁 | 长 | 17 | 陆渊亭之女，第三辈 | 卷十·沉船 |

### 命名规则
- **男性**：渊字辈 → `陆渊X`
- **女性**：蕙字辈（第16代）→ `陆蕙X`；长字辈（第17代）→ `陆长X`
- **外姓**：不加字辈 → `赵廷芳`、`林景川`、`宋泊川`、`陈守正`
- **仆人**：名字不跟字辈 → `秋棠`、`秋荷`、`苏念慈`
- **赵怀瑾**：陆蕙锦与陈守正的私生子，9岁，未登岛。继承陆家全部遗产。

### HTML 中角色标签
```html
<!-- 核心角色（可点击跳转人物介绍） -->
<a class="char-tag" data-pid="char-渊泽">陆渊泽</a>

<!-- 非核心角色（不可点击） -->
<span class="char-tag">赵廷芳</span>
```

**核心角色 PIDs**：`char-承运` `char-渊亭` `char-蕙锦` `char-渊临` `char-渊泽` `char-长宁` `char-守正` `char-泊川`

---

## 三、卷结构规范

### manifest.json 中每卷定义
```json
{
  "id": "vol-N",
  "num": "之N",
  "numShort": "N",
  "title": "卷名",
  "subtitle": "副标题",
  "constellation": "四 字 装 饰",
  "theme": "sea | accent | accent2",
  "event": "第N起 | 推理过渡 | null",
  "epigraph": "卷首引语，支持多行",
  "sections": [
    {"num": "一", "title": "章节名", "time": "腊月初X · 辰时"}
  ],
  "povs": ["yuanze","huijin","shouzheng","bochuan"],
  "preview": "卷N+1预告：...",
  "recap": "前情提要文本"
}
```

### theme 配色
- `sea` — 海蓝色（卷1/2/7/10）
- `accent` — 金色（卷3/5）
- `accent2` — 暗红（卷4/6/8/9）

### Section 时间格式
- **必须使用十二时辰**：`子时/丑时/寅时/卯时/辰时/巳时/午时/未时/申时/酉时/戌时/亥时`
- 可加后缀：`末`（+12°指针偏转）、`初`（-6°）
- 范围格式：`未时至酉时`（取中点角度）
- 格式：`腊月初X · 时辰`

---

## 四、叙事内容格式（content.html）

### 章节结构
```html
<section class="section" data-section-id="vol-3-s2">
  <div class="section-header">
    <span class="section-num">二</span>
    <span class="section-title">镜影</span>
    <span class="section-time">腊月初三 · 酉时末</span>
  </div>
  <div class="section-body">
    <p>叙事段落...</p>
    
    <!-- 线索（可点击收集） -->
    <p>段落中的<span class="clue" data-clue-id="vol-3-扳指">关键文本</span>...</p>
    
    <!-- 视角标注（隐藏，需收集线索解锁） -->
    <div class="perspective-note locked" data-pov="huijin" data-section-id="vol-3-s2">
      <span class="note-label">陆蕙锦 · 行动</span>
      角色内心文本...
    </div>
  </div>
</section>

<div class="divider"><span class="symbol">◆</span></div>
```

### 线索规则
- `.clue` 包裹 2-8 字的关键词，从现有叙事文本中标记
- 每个有 POV 标注的章节至少一条主线索引
- `data-clue-id` 建议手写稳定 ID，不写则自动分配
- **嵌套线索**：在 POV 标注文本中嵌入 `<span class="clue">深层信息</span>`，标注解锁后可在调查模式点击

### 视角标注规则
- `data-pov`：`yuanze`(陆渊泽) / `huijin`(陆蕙锦) / `shouzheng`(陈守正) / `bochuan`(宋泊川)
- `class="locked"` — 初始隐藏，收集线索后解锁
- `class="visible"` — 解锁后添加
- `.note-label` 格式：`角色名 · 简短标题`（如 `陈守正 · 准备`）
- **深层标注**：`data-layer="deep"` — 需要集齐主线索+嵌套线索后才能解锁

### 全知叙事规则
- 不解释手法和诡计，只描述可观察的事实
- 不提前透露角色的内心动机（留给 POV 标注）
- 不做推理引导（"显然"、"毫无疑问"等词避免）

### 卷末收集提示
每个卷最后一节末尾添加：
```html
<p style="text-align:center;margin-top:2rem;font-size:0.8rem;color:var(--muted)">
  <span class="clue" data-clue-id="vol-N-complete">—— 卷之N · 终 —— 点击收集线索</span>
</p>
```

---

## 五、JS 功能说明

### app.js 核心流程
1. 页面加载 → 读取 `manifest-data.js` → 渲染首页（10卷卡片）
2. 点击卷 → 动态加载 `content-data.js` → 渲染叙事内容
3. 渲染时：全知叙事可见，线索标记为 `.reading-mode`（不可点击），POV 标注 `display:none`

### 调查模式
- 读完本卷全部章节 → 底部出现"调查模式"按钮
- 进入后：线索变为可点击（悬浮高亮 → 点击收集 → 金色标记）
- 集齐章节主线索 → 解锁该节浅层 POV 标注
- 标注中如有嵌套线索 → 在调查模式中可见可点击
- 集齐主线索+嵌套线索 → 解锁深层标注（`data-layer="deep"`）

### 阅读进度
- localStorage key: `guixu_progress`
- IntersectionObserver 监测章节进入视口 → 标记为已读
- 页面重开自动恢复已读状态

### 线索收集
- localStorage key: `guixu_clues_vol-N`
- 已收集线索保持金色高亮，页面重开自动恢复

### 视角解锁
- localStorage key: `guixu_pov_revealed`
- 已解锁的 POV 标注保持可见

### 时钟
- IntersectionObserver 监测当前可见章节 → 读取 `.section-time`
- `shichenToAngle()` 解析时辰 → 指针旋转
- 钟面上12时辰标签，冬季白天扇区（辰→申）亮于黑夜

### 调试模式
- URL 参数 `?debug` → 全部线索自动收集、全部 POV 标注解锁、标注显示前置线索

### 角色跳转
- 点击 `.char-tag[data-pid]` → 新窗口打开 `characters/index.html#char-NAME`

---

## 六、内容修改后必做操作

1. 修改 `content/vol-N/content.html`
2. 如果修改了章节数/时间，同步更新 `_shared/manifest.json`
3. 重新生成 `content/vol-N/content-data.js`
4. 如果改了 manifest.json，重新生成 `_shared/manifest-data.js`

### 生成命令（content.html → content-data.js）
读取 content.html 全文，用模板字面量包裹，转义反引号（`→\x60）和 `${`（→$\x7b），写入为：
```
window.GUIXU_DATA=window.GUIXU_DATA||{};window.GUIXU_DATA['vol-N']=`...`;
```

---

## 七、双扳指逻辑

- 陆承运和陆承业各有一枚相同的墨玉扳指
- 陆承运常年佩戴从不离身（卷一·归途）
- 陆承业不常佩戴，死后由陈福托给顾婉卿，再托给陆蕙锦（仅 POV 标注中透露）
- 第一起后陆承运的扳指失踪——陈守正拿走（卷三·镜影）
- 仓库发现刻有"承业"的扳指（卷五·仓库）——证明仓库在下雪前布置，嫁祸陆渊临不成立
- **全知叙事中不能提及存在两枚扳指**——这是读者的推理发现

---

## 八、10卷七星事件

| 卷 | 标题 | 事件 | 星宿 |
|-----|------|------|------|
| 之一 | 暗流涌动的归途 | 登岛 · 家宴 | — |
| 之二 | 暴雪将封的黄昏 | 宗族堂辩论 | — |
| 之三 | 角木悬虚的黑蛟 | 第一起 · 书房悬案 | 角木蛟 |
| 之四 | 亢金沉星的残龙 | 第二起 · 宗族堂血宴 | 亢金龙 |
| 之五 | 氐土雪隐的黯貉 | 第三起 · 仓库迷踪 | 氐土貉 |
| 之六 | 房日断魂的狡兔 | 第四起 · 仆人房疑云 | 房日兔 |
| 之七 | 围炉话鬼的残局 | 间章 · 推理 | — |
| 之八 | 心月惑言的妖狐 | 第五起 · 指控 | 心月狐 |
| 之九 | 尾火焚碑的赤虎 | 第六起 · 大火 | 尾火虎 |
| 之十 | 箕水覆舟的凶豹 | 第七起 · 离岛 | 箕水豹 |

---

## 九、人物死亡时间线

| 日期 | 时辰 | 事件 | 死者 |
|------|------|------|------|
| 腊月初三 | 酉时 | 书房悬梁 | 陆承运 |
| 腊月初三 | 深夜 | 宗族堂混战 | 陆渊亭、林素芬、赵廷芳、赵廷玉、林景川、陆渊临 |
| 腊月初五 | 子时 | 仆人房扼杀 | 秋棠、秋荷、苏念慈 |
| 腊月初六 | 未时 | 伪造畏罪自杀 | 陈守正（假） |
| 腊月初六 | 丑时 | 沉船 | 陆长宁、陆渊泽、宋泊川 |
| — | — | 幸存 | 陆蕙锦、陈守正 |

---

## 十、constellation 列表

| 卷 | constellation |
|-----|-------------|
| 之一 | 青 龙 孤 屿 |
| 之二 | 风 雪 困 局 |
| 之三 | 角 木 蛟 |
| 之四 | 亢 金 龙 |
| 之五 | 氐 土 貉 |
| 之六 | 房 日 兔 |
| 之七 | 密 室 悖 论 |
| 之八 | 心 月 狐 |
| 之九 | 尾 火 虎 |
| 之十 | 箕 水 豹 |
