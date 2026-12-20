package main

import (
	"bytes"
	"context"
	"encoding/json"
	"errors"
	"fmt"
	"io"
	"net"
	"net/http"
	"net/url"
	"os"
	"path/filepath"
	"strings"
	"sync"
	"time"
	"unicode/utf8"

	sdk "github.com/t8y2/dbx/plugins/sdk/go/dbx-plugin-sdk"
)

const schemaPrompt = `你是设计产品交互原型的助手。仅根据用户提供的虚构需求生成中文页面和可试用的模拟记录。
只返回一个合法 JSON 对象，不输出说明、代码块、HTML、脚本、URL 或额外属性。不要复制真实个人信息。示例结构如下：
{"version":1,"title":"预约管理","entity":"预约","accent":"indigo","navigation":{"row":"detail","save":"detail"},"pages":{"list":"预约列表","detail":"预约详情","form":"新建预约"},"fields":[{"label":"预约事项","type":"text","required":true},{"label":"来访日期","type":"date","required":true},{"label":"状态","type":"select","options":["待确认","已完成"]}],"rows":[["展厅导览","2026-11-18","已完成"]]}
必须独立规划视觉设计。根对象加入 design，例如 {"style":"paper","nav":"top","home":"gallery","list":"cards"}。用户指定风格优先，否则结合业务选择不同组合与 accent，避免照搬示例。style 选 paper（暖白人文）、console（深蓝工业）、clean（明亮商务）；nav 选 top 或 side；home 选 gallery（图书商品等内容目录）、board（项目审批等流程看板）、analytics（数据分布优先）、overview（快捷办理优先）；list 选 cards（卡片）或 table（密集表格）。board 必须有状态字段。system.landing 为 home。
在根对象中添加 system 字段，按用户的场景设计首页、关联人员、业务操作与报表。示例 "system":{"home":"预约总览","role":"接待员","desk":"预约处理","report":"预约分析","state":"状态","people":["林晓","陈舟","方言"],"moves":[["待确认","已完成","确认接待","pick"]]}。state 是必填下拉字段名，moves 每项为 [当前状态,目标状态,按钮文案,人员规则]，两状态必须是该字段不同的选项。pick 选择关联人员，keep 保留，clear 解除关联。借阅类每行一本，状态为可借和借出，登记借出用 pick，确认归还用 clear。角色使用单个名词，模块名最多 16 字。people 为 4 至 8 个不同的虚构姓名。不要生成 owners 或 history。
navigation.row 指点击记录后跳转到 detail 或 form，navigation.save 指提交后跳转到 detail 或 list。
用需求中的业务替换示例，title 和页面名最多 24 字，entity 最多 10 字。accent 从 indigo, teal, blue, rose, amber 选一个。生成 3 至 7 个有意义且不重名的字段，标签最多 12 字。首列必须为必填 text，代表记录名称。其余类型限 text, number, date, select, textarea。select 带 2 至 6 个不重复的 options，每个最多 12 字。required 为布尔值。生成 6 至 10 行合理且各异的虚构数据，rows 每行是与字段同序且等长的字符串数组，数字用十进制字符串，日期用合法 YYYY-MM-DD，下拉值必须来自 options，单元格最多 80 字，不得为空。`

type settings struct {
	endpoint, model, key, disabled string
	local, mock                    bool
}

func configure(base, model, key string) settings {
	base = strings.TrimSpace(base)
	model = strings.TrimSpace(model)
	if base == "" || model == "" {
		return settings{disabled: "请填写服务地址和模型名称。"}
	}
	u, err := url.Parse(base)
	if err != nil || u.Hostname() == "" || u.User != nil || u.RawQuery != "" || u.ForceQuery || u.Fragment != "" || strings.Contains(base, "#") || len(base) > 1024 || len(model) > 160 || strings.ContainsAny(model, "\r\n") {
		return settings{disabled: "模型配置有误。使用不含账号、参数或片段的模型 API 基址。"}
	}
	ip := net.ParseIP(u.Hostname())
	local := ip != nil && ip.IsLoopback()
	if u.Scheme != "https" && !(u.Scheme == "http" && local) {
		return settings{disabled: "仅支持 HTTPS，或本机回环 IP 的 HTTP 地址。"}
	}
	if model == "studio-mock" && (!local || key != "") {
		return settings{disabled: "模拟服务只允许无凭据的本机回环地址。"}
	}
	return settings{endpoint: strings.TrimRight(u.String(), "/") + "/chat/completions", model: model, key: key, local: local, mock: model == "studio-mock"}
}

type plugin struct {
	cfg  settings
	mu   sync.Mutex
	jobs map[string]context.CancelFunc
}

func fail(msg string) *sdk.PluginError { return sdk.NewError(-32001, msg) }
func (p *plugin) Handle(_ sdk.RequestContext, method string, params json.RawMessage, _ *sdk.Emitter) (any, *sdk.PluginError) {
	switch method {
	case "studio/config":
		info := describe(p.cfg)
		if keyError == nil {
			info["recipient"] = recipient.PublicKey().Bytes()
		}
		return info, nil
	case "studio/validate":
		var s sealedSettings
		if json.Unmarshal(params, &s) != nil {
			return nil, fail("设置格式错误")
		}
		return describe(s.open()), nil
	case "studio/generate", "studio/cancel":
		var input struct {
			ID        string
			Brief     string
			Confirmed bool
			Session   *sealedSettings
		}
		if json.Unmarshal(params, &input) != nil || len(input.ID) < 1 || len(input.ID) > 80 {
			return nil, fail("请求标识无效")
		}
		if method == "studio/cancel" {
			p.mu.Lock()
			if cancel := p.jobs[input.ID]; cancel != nil {
				cancel()
			}
			p.mu.Unlock()
			return map[string]bool{"ok": true}, nil
		}
		cfg := p.cfg
		if input.Session != nil {
			cfg = input.Session.open()
		}
		if cfg.disabled != "" {
			return nil, fail(cfg.disabled)
		}
		input.Brief = strings.TrimSpace(input.Brief)
		if !input.Confirmed || input.Brief == "" || utf8.RuneCountInString(input.Brief) > 1600 {
			return nil, fail("请确认发送 1 至 1600 字的虚构需求。")
		}
		p.mu.Lock()
		if len(p.jobs) >= 2 || p.jobs[input.ID] != nil {
			p.mu.Unlock()
			return nil, fail("有任务正在生成，请稍后再试。")
		}
		ctx, cancel := context.WithTimeout(context.Background(), 60*time.Second)
		p.jobs[input.ID] = cancel
		p.mu.Unlock()
		defer func() { cancel(); p.mu.Lock(); delete(p.jobs, input.ID); p.mu.Unlock() }()
		return cfg.generate(ctx, input.Brief)
	case "studio/export":
		return exportFile(params)
	default:
		return nil, sdk.MethodNotFound(method)
	}
}

var client = &http.Client{
	Timeout:       60 * time.Second,
	CheckRedirect: func(*http.Request, []*http.Request) error { return http.ErrUseLastResponse },
	Transport:     &http.Transport{MaxResponseHeaderBytes: 65536, IdleConnTimeout: 15 * time.Second, TLSHandshakeTimeout: 10 * time.Second},
}

func (c settings) generate(ctx context.Context, brief string) (any, *sdk.PluginError) {
	body, _ := json.Marshal(map[string]any{
		"model": c.model, "stream": false,
		"messages": []map[string]string{{"role": "system", "content": schemaPrompt}, {"role": "user", "content": brief}},
	})
	req, err := http.NewRequestWithContext(ctx, "POST", c.endpoint, bytes.NewReader(body))
	if err != nil {
		return nil, fail("模型地址无效。")
	}
	req.Header.Set("Content-Type", "application/json")
	if c.key != "" {
		req.Header.Set("Authorization", "Bearer "+c.key)
	}
	res, err := client.Do(req)
	if err != nil {
		if errors.Is(err, context.Canceled) {
			return nil, fail("生成已取消。")
		}
		if errors.Is(err, context.DeadlineExceeded) {
			return nil, fail("模型响应超时，请稍后重试。")
		}
		return nil, fail("无法连接模型，请检查服务地址和证书。")
	}
	defer res.Body.Close()
	if res.StatusCode != 200 {
		return nil, fail(fmt.Sprintf("模型返回 HTTP %d，请检查模型、授权和服务状态。", res.StatusCode))
	}
	const limit = 512 * 1024
	b, err := io.ReadAll(io.LimitReader(res.Body, limit+1))
	if err != nil || len(b) > limit {
		return nil, fail("模型响应不完整或超过 512 KiB。")
	}
	var result struct {
		Choices []struct {
			Message      struct{ Content string }
			FinishReason string `json:"finish_reason"`
		}
	}
	if json.Unmarshal(b, &result) != nil || len(result.Choices) == 0 || result.Choices[0].FinishReason == "length" {
		return nil, fail("模型返回格式不符或内容被截断，请精简需求。")
	}
	content := strings.TrimSpace(result.Choices[0].Message.Content)
	fence := strings.Repeat(string(rune(96)), 3)
	if strings.HasPrefix(content, fence) && strings.HasSuffix(content, fence) && len(content) > 6 {
		content = strings.TrimSpace(strings.TrimPrefix(strings.TrimSpace(content[3:len(content)-3]), "json"))
	}
	if len(content) == 0 || len(content) > 128*1024 || content[0] != '{' || !json.Valid([]byte(content)) || (c.key != "" && strings.Contains(content, c.key)) {
		return nil, fail("模型未返回有效的原型 JSON，请调整需求后重试。")
	}
	// Never return headers, error bodies or reasoning. The UI validates the document before use.
	return map[string]any{"project": json.RawMessage(content)}, nil
}

func exportFile(params json.RawMessage) (any, *sdk.PluginError) {
	var input struct {
		Kind    string
		Project json.RawMessage
	}
	if json.Unmarshal(params, &input) != nil || (input.Kind != "json" && input.Kind != "html") || len(input.Project) == 0 || input.Project[0] != '{' || len(input.Project) > 192*1024 {
		return nil, fail("无法导出该项目，请检查格式和大小。")
	}
	// Re-marshal with HTML escaping so data can never terminate the inert script element.
	safe, err := json.Marshal(input.Project)
	if err != nil {
		return nil, fail("项目 JSON 无效。")
	}
	data := safe
	if input.Kind == "html" {
		data = bytes.Replace(viewer, []byte("__STUDIO_DATA__"), safe, 1)
	}
	dir := os.Getenv("DBX_PROTOTYPE_EXPORT_DIR")
	if dir == "" {
		if p := os.Getenv("DBX_PLUGIN_DATA_DIR"); filepath.IsAbs(p) {
			dir = filepath.Join(p, "exports")
		}
	}
	if !filepath.IsAbs(dir) || os.MkdirAll(dir, 0700) != nil {
		return nil, fail("没有可写的导出目录，请设置 DBX_PROTOTYPE_EXPORT_DIR 绝对路径。")
	}
	f, err := os.CreateTemp(dir, "prototype-"+time.Now().Format("20060102-150405")+"-*."+input.Kind)
	if err != nil {
		return nil, fail("导出失败，请检查目录权限。")
	}
	_, writeErr := f.Write(data)
	if f.Close() != nil || writeErr != nil {
		os.Remove(f.Name())
		return nil, fail("未能写入完整文件。")
	}
	return map[string]any{"path": f.Name(), "size": len(data)}, nil
}

func main() {
	cfg := configure(os.Getenv("DBX_PROTOTYPE_BASE_URL"), os.Getenv("DBX_PROTOTYPE_MODEL"), os.Getenv("DBX_PROTOTYPE_API_KEY"))
	meta := sdk.Metadata{ID: "com.zhenzk.prototype-studio", Version: "0.2.1", Capabilities: []string{}}
	if sdk.NewServer(meta, &plugin{cfg: cfg, jobs: map[string]context.CancelFunc{}}).Serve() != nil {
		os.Exit(1)
	}
}
