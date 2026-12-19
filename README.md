# DBX 原型工作室 0.1.0

把一段虚构需求变成可操作的列表、详情和表单。用模拟记录走一遍操作流程，在开发前和使用者确认字段、必填项、状态与跳转。支持 Windows x64，不连接真实数据库。

## 三分钟体验

1. 在 DBX 中打开「原型工作室」，或者用 Node.js 22 运行 `node tools/build.cjs` 后打开 `output/原型工作室.html`。不需要启动 DBX 或配置模型。点击「项目管理」「客户跟进」「采购申请」切换内置样例。
2. 试试筛选状态、搜索、查看详情、新建、修改和删除记录。编辑状态下对模拟记录的修改会进入下一次导出。「撤销」「重做」最多保留 25 步。
3. 点击「编辑原型」。可改标题、主题色、字段名称、顺序、类型、必填设置和下拉选项。首列是记录名称，必须为单行文本。字段结构变更可能会把不兼容的值换成示例值，可撤销。
4. 把「点击记录」设成「直接编辑」，把「保存后」设成「返回列表」。右侧箭头仍可查看详情。切换到手机宽度检查表单和列表卡片。
5. 「演示」使用独立副本。退出后丢弃试用修改。编辑状态的「重置试用」恢复最近一次生成、导入或修改字段结构时的记录。
6. 点击「导出」。给评审人员发 HTML，自己保留 JSON。只导出已提交的模拟记录，切换页面前先保存表单。关闭或刷新会丢失未导出的修改。下次点击「打开」选择项目 JSON，或粘贴 JSON 即可继续。

| 可点击的评审文件 | 可继续编辑的项目 | 建议试用 |
| --- | --- | --- |
| 项目管理 | 项目 JSON | 点名称看详情，修改状态，返回列表按状态筛选 |
| 工作坊预约 | 预约 JSON | 点活动直接编辑人数，保存后回到列表，点箭头看详情 |

两个样例都采用虚构数据。预览 HTML 自带脚本与样式，用 Chrome 或 Edge 打开。它只运行当前的交互原型，刷新后恢复导出时的记录。

## 本机启动无凭据模拟

在 PowerShell 7 中执行以下命令。脚本直接查找本机已有的 CLI 和 SDK，禁用 Go 模块联网和 npm 在线解析。不要运行 npm install 或 npx 下载依赖。

```powershell
# 在项目根目录执行
pwsh -NoProfile -File .\tools\local.ps1 demo
```

打开终端输出的回环地址，默认端口 5190。点击开发宿主左栏的「原型工作室」，输入「做一个虚构图书借阅登记，包含书名、馆区、入馆日期和状态」，点「测试模拟接口」并确认。含「图书」时返回图书数据，否则返回预约数据。还可以输入「返回错误」「异常结构」「慢响应」检查失败和取消。脚本会从子进程环境中移除模型密钥。模拟服务只监听 127.0.0.1，没有真实推理。完成后 Ctrl+C 退出。

## 用自己的模型

**自动调用**适合已有支持 [Chat Completions 接口](https://developers.openai.com/api/reference/resources/chat) 的模型服务。模型需要能遵循 JSON 指令，返回非流式文本。插件不提供模型或凭据，不读取 DBX 的模型配置。

在启动宿主之前，由用户自行在本机启动环境中设置下列变量。请使用自己信任的端点和仅供本次进程使用的配置。不要在需求、代码、基址、日志、项目文件或截图中填密钥。

| 环境变量 | 配置 |
| --- | --- |
| `DBX_PROTOTYPE_BASE_URL` | 模型 API 基址，含版本路径，例如你已有服务的 `http://127.0.0.1:11434/v1`。端口仅为示例。自动追加 `/chat/completions`。远程只接受 HTTPS，不允许 URL 用户信息、查询参数、片段和重定向。HTTP 只允许回环 IP。 |
| `DBX_PROTOTYPE_MODEL` | 服务接受的精确模型 ID。保留值 `studio-mock` 仅用于本机模拟。 |
| `DBX_PROTOTYPE_API_KEY` | 仅当服务要求 Bearer 授权时由用户提供。无密钥服务保持未设置。Sidecar 负责添加请求头，页面不收集或保存密钥。 |

配置完成后在同一启动环境中运行下列命令。配置修改后重启宿主。

```powershell
# 在项目根目录执行
pwsh -NoProfile -File .\tools\local.ps1 dev
```

在「模型设置」检查基址与模型名。配置状态不代表服务可达。只输入虚构业务需求。点击「AI 生成原型」后会先显示接收地址、模型和待发送文本。确认后，Go Sidecar 发送固定格式指令和当前需求，附加必要的模型标识与用户配置的授权头。不会自动发送现有记录、项目文件、数据库上下文或剪贴板。模型服务可能留存请求，回环服务也可能转发到远端。开发宿主的调试面板可能显示 RPC 输入与结果。**请始终使用虚构数据。**

调用最长约 60 秒，可以取消。模型应返回 `choices[0].message.content`，内容为 JSON 对象或带 json 围栏的代码块。响应过大、错误或字段校验失败时保留原型并提示原因，不会偷偷回退到模拟响应。服务端可能已收到取消前发出的请求。

**手动生成**适合已有 AI 助手或 DBX 桌面进程没有继承变量的情况。点击「获取 AI 提示词」，也可从「模型设置 → 查看提示词」进入。检查内容，手动复制给自己的 AI，拿到回复后点击「导入 JSON」。页面不会自动打开或读取 AI 对话。可先粘贴 [符合格式的虚构样例](tests/booking.json) 试用。

## DBX 安装与导出

- [Windows x64 本地开发包](https://github.com/zhenzk/dbx-prototype-studio/releases/download/v0.1.0/com.zhenzk.prototype-studio-0.1.0-windows-x64.dbxp) 使用官方 CLI 生成，内含原生 Go Sidecar。请核对同目录 [摘要与大小](https://github.com/zhenzk/dbx-prototype-studio/releases/download/v0.1.0/com.zhenzk.prototype-studio-0.1.0-windows-x64.artifact.json)。仅在你信任本地包并希望测试时，按 [官方本地测试说明](https://dbxio.com/cn/docs/plugin-development) 在插件中心显式开启「允许安装未签名开发包」，选择本地文件测试，完成后可以关闭该开关。本项目没有修改客户端的设置。
- 插件只贡献工作台，Manifest 权限为空。没有连接入口、数据库操作、浏览器网络请求、AI 观测、剪贴板读取或自动保存。Go Sidecar 能进行原生网络和文件操作，不受浏览器 CSP 约束。它只在用户确认生成时访问已配置的模型，在用户明确导出且宿主缺少文件桥时写文件。
- 有 `capabilities.fileTransfer.beginSave` 时使用宿主选择目标并分块写入。否则从本机目录导出，成功后显示具体路径。开发脚本使用本项目 `output/exports/`，桌面环境优先使用用户预设的绝对目录 `DBX_PROTOTYPE_EXPORT_DIR`，其次为 `DBX_PLUGIN_DATA_DIR/exports/`。直接打开编辑器时使用浏览器下载。
- 仅在内存里保留当前项目和撤销历史，避开 opaque origin 的 localStorage 和 host.storage 的 256 KiB 单值、1 MiB 总量限制。单项目最多 10 个字段、100 行、规范化 JSON 不超过 180 KiB。手动输入文件上限 1 MiB。导出的 HTML 和 JSON 包含实际显示的模拟记录，请先检查内容。
- 采用原生 HTML、CSS、JavaScript 和固定组件。未找到已安装的 Puck，未下载或测试 Puck。允许文字、数字、日期、下拉和多行文本。模型不能指定任意 HTML、脚本、数据源、远程组件或跳转网址。第一版一个原型有一个业务对象和三种页面，暂不支持自由拖拽布局、多实体关系和真实业务提交。

## 开发与验证

修改 `src/` 中的编辑器、数据校验与渲染器，或修改 `backend/main.go` 中的模型适配与提示词。编辑器和独立预览共用 `src/model.js` 与 `src/viewer.js`。构建脚本生成 `ui/index.html`、`backend/viewer_gen.go`、`backend/standalone.html` 和离线编辑器，不要直接编辑生成文件。

```powershell
# 在项目根目录执行
pwsh -NoProfile -File .\tools\local.ps1 test
pwsh -NoProfile -File .\tools\local.ps1 package
pwsh -NoProfile -File .\tools\local.ps1 e2e
```

本机已使用 Node 22.12.0、Go 1.26.2、@dbx-app/plugin-cli 0.1.11 及其随包 SDK、已有 Playwright 与 Chrome。脚本在 npm 本机缓存查找 CLI，也可把 `DBX_LOCAL_CLI_DIR` 指向已有的 @dbx-app/plugin-cli 包目录。不会自动安装。端到端测试会校验并解包 dist 中的 Windows 包，直接在官方 Dev Host 运行其中的 UI 和 Sidecar。

- 通过 Go 测试与 5 组 JavaScript 测试、15 组浏览器检查。覆盖无凭据回环模型接口、失败和取消、编辑、跳转、模拟记录、演示隔离、HTML/JSON 导出与重新打开、桌面和窄屏显示。新版文件桥使用接口模拟验证，开发宿主实际走 Sidecar 导出。

- 已用虚构需求验证一次兼容模型调用，在 Windows DBX 桌面版验证了安装、原生 HTML 和 JSON 保存及重新导入。尚未验证桌面端环境变量继承和其他系统。
