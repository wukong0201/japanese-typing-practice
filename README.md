# 日语打字练习 · Japanese Typing Practice

一个零依赖、离线可用的日语打字练习小工具，面向在日华人与日语学习者。
不用注册、不用服务器：下载后双击 `index.html` 就能练，所有数据只存在你自己的浏览器里。

A zero-dependency, offline Japanese typing-practice tool for Chinese speakers
living in Japan and Japanese learners. No account, no server: open
`index.html` and start practising. All data stays in your own browser.

## 功能 / Features

- **双键盘模式**：英文键盘打罗马字，或日文输入法打假名/汉字。
  - 罗马字规则：`ん → nn`（单个 `n` 也接受）、`っ →` 双写辅音、`を → wo`（`o` 也接受）、
    `。 → .`、`、 → ,`；助词 `は` 读 `wa`、`へ` 读 `e`，两种拼法都算对；
    `こんにちは / こんばんは` 按实际读音判定。常见异拼（`shi/si`、`chi/ti`、`fu/hu` 等）也接受。
  - 日文输入法模式：原文、全假名读音、把片假名打成平假名，都算对；
    输入法组字（composition）过程中不判定，不会误报错误。
- **注音显示**：汉字上方显示平假名注音（ふりがな），下方显示罗马字，附中文释义；
  「隐藏注音 / 隐藏罗马字 / 隐藏片假名读音」可分别开关，隐藏时保留占位，版面不跳动。
- **打字 / 阅读双模式**：阅读模式只看句子，方向键或按钮翻页。
- **「记」标记**：把难句标上「记」（按钮或快捷键 `M`），可只练标记句；
  导航方块一眼看清当前位置与标记句。
- **分类与随机**：按场景分类筛选，或随机抽一句。
- **统计**：本句进度 %、错误次数（只在「进入错误状态」时计数，错误输入有记录）、
  每句完成次数 / 上次错误 / 是否曾一次打对，以及累计完成、一次打对、输入正确率。
  完成一句后按回车直接进入下一句。
- **导入自己的句库**：CSV / JSON 文件或粘贴文本均可，导入后立刻能练；
  重复句自动跳过，可一键清除导入内容恢复内置示例。
- **隐私**：「记」标记、练习记录、导入句库、显示设置全部保存在浏览器
  `localStorage`，不上传任何服务器。换浏览器/清缓存会丢失，请自行备份句库文件。

English summary: dual romaji / Japanese-IME typing with the rules above,
furigana + romaji + Chinese translation display with independent hide toggles,
a reading mode, per-sentence "mark for review" flags, category filter,
progress/error/accuracy statistics, and CSV/JSON sentence-bank import.
Everything is stored locally in `localStorage`.

## 本地打开 / Run locally

直接双击 `index.html` 即可（`file://` 可用，无需构建、无需联网）。

或者起一个静态服务：

```bash
python3 -m http.server 8000
# 打开 http://localhost:8000
```

Just open `index.html` in a browser, or serve the folder with any static
file server. There is no build step.

## 导入自己的句库 / Import your own sentence bank

点页面上的「导入句库」，选择 `.csv` / `.json` 文件，或把内容粘贴进去。
仓库里的 `sample-sentences.csv` 与 `sample-sentences.json` 是可直接导入的
示例（内容相同，各含 6 句，导入后句库从内置 40 句变为 46 句）。

### CSV 格式

第一行是表头，后面一行一句：

```csv
category,text,reading,translation,words
日常,今日はいい天気です。,きょうはいいてんきです。,今天天气很好。,今日:きょう|は|いい|天気:てんき|です|。
交通,駅まで歩いて十分かかります。,えきまであるいてじゅっぷんかかります。,到车站走路要十分钟。,駅:えき|まで|歩いて:あるいて|十分:じゅっぷん|かかります|。
```

### JSON 格式

一个数组（或 `{"sentences": [...]}`），每项字段同下：

```json
[
  {
    "category": "日常",
    "text": "今日はいい天気です。",
    "reading": "きょうはいいてんきです。",
    "translation": "今天天气很好。",
    "words": [
      {"t": "今日", "r": "きょう"},
      {"t": "は", "r": "は"},
      {"t": "いい", "r": "いい"},
      {"t": "天気", "r": "てんき"},
      {"t": "です", "r": "です"},
      {"t": "。", "r": "。"}
    ]
  }
]
```

### 字段说明 / Fields

| 字段 | 必填 | 说明 |
| --- | --- | --- |
| `text` | 是 | 日语句子原文（汉字假名混写）。 |
| `reading` | 否 | 全句平假名读音。缺省时由 `words` 拼出，再缺省则把原文片假名转平假名（汉字无法自动注音，建议填写）。 |
| `translation` | 否 | 中文释义。 |
| `category` | 否 | 分类名（如场景、课次），用于筛选；缺省为「未分类」。 |
| `words` | 否 | 分词，用于注音与助词判定。CSV 里写成 `词:读音\|词\|词:读音`（读音与词相同可省略 `:读音`）；JSON 里是 `[{"t": 词, "r": 读音}]`。把助词 `は`、`へ`、`を` 单独分词，判定会按 `wa`/`e`/`wo` 处理。缺省时整句作为一个词显示。 |

也接受中文表头：`分类/场景、原文/日语、读音/假名、中文/翻译/释义`。
没有表头的 CSV 按 `category,text,reading,translation,words` 的顺序解析。
无效行会跳过并在导入结果里报告；与已有句子（原文+读音相同）重复的也会跳过。

Field notes (EN): `text` is required; `reading` is the full hiragana reading;
`words` splits the sentence for furigana display and particle handling
(keep `は`/`へ`/`を` as separate words). Invalid and duplicate rows are
skipped and reported.

## 关于示例句与版权 / About the sample sentences & copyright

- 内置的 **40 句**示例（`data/sample-sentences.js`）和示例导入文件里的
  **6 句**，都是为本项目**新写的日常日语句子**（假名+汉字+中文释义），
  不是从任何教材、词典或网站复制的，可随本项目以 MIT 协议自由使用。
- 本工具源自一个个人练习空间；那个空间里个人积累的完整句库来源包含
  教材课次等内容，**因版权原因不随本仓库公开**。这也是本工具把「导入
  自己的句库」做成核心功能的原因：请导入你有权使用的句子（自己写的、
  课堂笔记、已获授权的材料等），不要把受版权保护的教材整库再分发。

The 40 built-in sentences and the 6 sentences in the sample import files
were written originally for this project and are MIT-licensed with it.
The author's personal sentence bank is **not** included: it contains
textbook-derived material and cannot be redistributed. Please import only
sentences you have the right to use.

## 项目结构 / Layout

```
index.html                  页面入口（直接打开）
styles.css                  样式（含手机适配与深色模式）
app.js                      判定逻辑 + 界面（零依赖）
data/sample-sentences.js    内置 40 句自创示例
sample-sentences.csv        导入示例（6 句）
sample-sentences.json       导入示例（同上，JSON 版）
tests/logic.test.js         逻辑测试（node tests/logic.test.js）
```

## 测试 / Tests

```bash
node tests/logic.test.js
```

覆盖：示例句一致性、每句罗马字可打完、判定规则（nn/促音/助词/句号）、
IME 三种可接受拼法、CSV/JSON 导入解析与去重计数等。无第三方依赖。

## License

[MIT](LICENSE)
