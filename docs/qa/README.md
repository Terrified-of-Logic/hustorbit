# 2026-12-10 前后端联调

使用 Chromium 和独立 SQLite，以脚本模拟两个学生和一个运营账号。耗时是同一次运行中相邻验收点的间隔。未进行真人访谈。冰岩和画像提取用受控响应覆盖，真实 OpenCode Go 另用本地服务及临时账号验证，返回 HTTP 200 与有效回答。

| 流程 | 结果 | 联调耗时 |
|---|---|---:|
| 注册、填写画像、进入首页、隐藏推荐并刷新 | 通过 | 3.9 秒 |
| 通知设置刷新后保持 | 通过 | 1.4 秒 |
| 375px 打开竞赛认定详情、加入计划、加到期任务、通知标记已读 | 通过 | 1.6 秒 |
| 手动在修课程与日程刷新后保留，删除日程 | 通过 | 1.5 秒 |
| CSV 预览、替换冲突成绩及修改缺失行、批量导入 | 通过 | 0.6 秒 |
| 模拟冰岩课表、已修和首页资料 | 通过 | 0.6 秒 |
| 选择培养方案，375px 键盘推演并保存，刷新载入后预期分一致，进入推免页 | 通过 | 2.1 秒 |
| 双账号申请、队长批准和共享任务 | 通过 | 2.5 秒 |
| 375px 与 1707px 星籍页、键盘打开星伴，确认画像候选后撤销提取授权 | 通过 | 5.0 秒 |
| 导出 JSON、仅删除成绩、注销账号 | 通过 | 0.4 秒 |
| 错误冰岩 Key，模拟无当前学期、缺权限和失效 | 通过，手动录入入口可用 | 5.1 秒 |
| 学生拒绝访问运营页，运营处理线索、预览批量导入、草稿审核发布、下线和回滚 | 通过 | 1.7 秒 |
| 减少动态模式下 Tab 顺序为比赛、课程、学业、星伴，Enter 打开对话 | 通过 | 4.4 秒 |

接口验证记录包括草稿和已下线资源返回 `404`、越过审核步骤返回 `409`、未处理的 CSV 缺失行返回 `422`。脚本未捕获页面运行异常。浏览器保存 375px 与 1707px 星籍页、375px 学业页、键盘焦点与减少动态录屏。后端另有截止版本及认定变更通知去重、数据隔离和权限回归测试。

## 复现

三个仓库并列。以下命令在前端仓库根目录运行。脚本使用独立数据库和模拟密钥。浏览器脚本将隔离库中的一位验收账号提升为管理员，以覆盖运营权限。截图、日志和录屏写入 `QA_ARTIFACTS`。

```bash
export QA_DIR=$(mktemp -d)
export QA_DB="$QA_DIR/hustorbit.db"
export QA_BACKEND="$QA_DIR/backend"
export QA_ARTIFACTS="$QA_DIR/artifacts"
mkdir -p "$QA_ARTIFACTS"

npm install --prefix "$QA_DIR" playwright@1.65.2
export PLAYWRIGHT_MODULE="$QA_DIR/node_modules/playwright"
node "$PLAYWRIGHT_MODULE/cli.js" install chromium ffmpeg
python3 docs/qa/mock-bingyan-agent.py &
printf '%s\n' '{"apiKey":"fixture-ai-key","endpoint":"http://127.0.0.1:18082/chat/completions"}' > "$QA_DIR/ai.json"

(
  cd ../hustorbit-backend
  go build -o "$QA_BACKEND" .
  DATABASE_PATH="$QA_DB" "$QA_BACKEND" import-competitions ../hustorbit-data/data/competitions
  DATABASE_PATH="$QA_DB" "$QA_BACKEND" import-academic ../hustorbit-data/data/academic/bundle.json
  HOST=127.0.0.1 PORT=18081 DATABASE_PATH="$QA_DB" JWT_SECRET="$(openssl rand -hex 32)" \
    BINGYAN_ENCRYPTION_KEY="$(openssl rand -base64 32)" BINGYAN_BASE_URL=http://127.0.0.1:18082 \
    AI_CONFIG_PATH="$QA_DIR/ai.json" "$QA_BACKEND"
) &
HUSTORBIT_API_TARGET=http://127.0.0.1:18081 pnpm dev --port 5180 &

curl -f http://127.0.0.1:18081/healthz
curl -f http://127.0.0.1:5180/api/v1/ping
node docs/qa/browser-main.cjs
node docs/qa/browser-ops.cjs
```

服务启动后再运行两个脚本。若本机已经有 Chromium，可设置 `QA_CHROMIUM` 指向其可执行文件。网页端口可用 `QA_ORIGIN` 替换。比赛报名日历、培养方案年份与模拟响应使用 2026 年 12 月验收资料。

另行执行 `pnpm typecheck`、`pnpm test`、`pnpm build`、`go vet ./...`、`go test -race ./...` 及数据仓库的培养方案校验。前端 28 个测试通过，构建仍有大资源块提示。数据校验得到 163 个已发布方案和 3 个待审方案，未发现结构错误。
