# Standard Feishu Diagram

> 把模糊的文字描述、代码、API 文档或业务规则，自动转化为**标准、可评审、可在飞书白板编辑**的图表。

📌 **完整说明文档**：https://my.feishu.cn/wiki/JkNfw9EotibgKdkn2TRcge1znpd?from=from_copylink

---

## 这是什么

一个 ZCode Skill，核心能力是：

1. **选对图**——根据你想表达的问题，推荐最合适的图表类型
2. **建模型**——把内容抽象成中立的 Diagram Model JSON
3. **校验**——lint 模型，保证语义正确
4. **渲染**——渲染成飞书白板**原生可编辑**的形状
5. **绑定验证**——检查连线是否真正绑定到节点对象（而非仅坐标连线）

## 支持的图表类型

![支持的图表类型总览](assets/diagram-type-guide.png)

| 类别 | 图表 | 一句话用途 |
| --- | --- | --- |
| 流程与路径类 | 流程图 / 决策树 / 泳道图 / 用户关键路径 / 页面流程图 / 用户旅程图 | 表达步骤、规则判断、职责分工、操作路径 |
| 系统交互与架构类 | 系统上下文图 / 服务依赖图 / 数据流图 / 时序图 / 交互流 / UML 用例·组件·部署图 | 表达系统边界、调用依赖、数据流转、交互顺序 |
| 数据与模型类 | ER 图 / UML 类图 / 状态机图 | 表达表结构、类继承、对象生命周期 |
| 产品结构与知识类 | 能力地图 / 功能全景 / 信息架构 / 站点图 / 思维导图 / 组织结构图 | 表达功能分组、内容层级、知识结构 |
| 计划与路线类 | 时间线 / 甘特图 / 产品路线图 | 表达时间节点、任务排期、阶段目标 |
| 分析与决策类 | 矩阵 / 四象限 / 优先级矩阵 / 鱼骨图 | 表达比较取舍、优先级排序、根因分析 |

**快速选择规则**：讲步骤→流程图；讲规则→决策树；讲责任分工→泳道图；讲系统关系→上下文图/依赖图；讲数据流转→数据流图；讲调用顺序→时序图/交互流；讲比较取舍→矩阵；讲问题原因→鱼骨图。

## 快速开始

```bash
# 1. 校验模型
node scripts/lint-diagram-model.mjs assets/examples/refund-flow.json

# 2. 本地渲染 SVG 预览
node scripts/render-feishu-svg.mjs assets/examples/refund-flow.json /tmp/refund-flow.svg

# 3. 安装固定版本的本地转换依赖
npm install

# 4. 本地生成/校验（默认不写入飞书）
node scripts/create-feishu-diagram.mjs assets/examples/refund-flow.json --svg-route

# 5. 确认覆盖目标白板后再写入飞书
node scripts/create-feishu-diagram.mjs assets/examples/refund-flow.json --write --overwrite --token "$FEISHU_WHITEBOARD_TOKEN"
```

> `assets/examples/` 下有退款流程、泳道、时序、ER、状态机、思维导图等完整示例可直接试用。

## 主要脚本

| 脚本 | 作用 |
| --- | --- |
| `scripts/create-feishu-diagram.mjs` | 主入口：lint → 渲染 → 转换 → 可选写入飞书 → 校验绑定 |
| `scripts/lint-diagram-model.mjs` | 校验 Diagram Model，强制执行标准规则 |
| `scripts/render-feishu-svg.mjs` | 把模型渲染成飞书可编辑的 SVG 原生图元 |
| `scripts/render-feishu-mermaid.mjs` | 渲染关系图为 Mermaid（走飞书对象绑定连线） |
| `scripts/render-feishu-plantuml.mjs` | 渲染泳道图为 PlantUML partition 语法 |
| `scripts/check-whiteboard-connectors.mjs` | 检查飞书原始 JSON，报告坐标连线 |
| `scripts/extract-code-diagram-model.mjs` | 有限扫描本地代码库，生成服务依赖 Diagram Model |
| `scripts/preflight.sh` | 检查 Node、lark-cli、飞书鉴权、本地 whiteboard-cli |
| `scripts/write-feishu-whiteboard.sh` | SVG 转白板 JSON 并更新飞书画板 |

## 项目结构

```
standard-feishu-diagram/
├── SKILL.md                  # Skill 主说明（工作流、质量标准）
├── README.md
├── agents/openai.yaml        # Agent 配置
├── assets/
│   ├── palettes.json         # 配色
│   ├── diagram-type-guide.svg # 图表类型速查图
│   └── examples/             # 各类图表示例模型
├── references/               # 各图表类型的设计标准与飞书白板图元说明
└── scripts/                  # 校验、渲染、写入飞书的脚本
```

## 关键质量标准

- 每个节点都有**有语义的类型**，不只是视觉样式
- 每条边都有**描述动作/条件/数据/事件/依赖的标签**
- 关系图在飞书中查询回的坐标连线数为 **0**，连线端点真正绑定节点对象
- 主路径视觉突出，异常路径次要可见
- 飞书输出使用原生可编辑图元（rect / circle / line / text 等）

## 📖 详细文档

完整设计标准、工作流程与飞书集成说明见飞书文档：
**https://ycntz0fj30bw.feishu.cn/docx/RZPfdE3nKor1uhxLu9jcmfDtnQf**

## License

MIT
