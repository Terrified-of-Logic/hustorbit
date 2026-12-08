import { useState } from 'react';
import { LogOut } from 'lucide-react';
import { useNavigate } from 'react-router';
import { buildSystemPrompt } from '@hustorbit/rules';
import { useChatContext } from '@/app/chat-context';
import { useApp, useBingyan, useProfile, useSettings } from '@/app/store';
import { PageHeader, SectionCard } from '@/components/common';
import { clearAiConfig, loadAiConfig } from '@/components/ChatPanel';
import { ProfileFields, toProfile, type ProfileDraft } from '@/components/ProfileFields';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Slider } from '@/components/ui/slider';
import { dateTime } from '@/lib/format';

const STATUS_TEXT = {
  disconnected: '未连接',
  connected: '已连接',
  expired: 'Key 已失效',
  rate_limited: '请求受限',
} as const;

export function AccountPage() {
  const { account, logout } = useApp();
  const { profile, saveProfile } = useProfile();
  const { target, setTarget } = useSettings();
  const { status, keyMasked, updatedAt, connect, disconnect } = useBingyan();
  const ctx = useChatContext();
  const navigate = useNavigate();

  const [draft, setDraft] = useState<ProfileDraft>({
    college: profile?.college ?? 'cs',
    grade: profile?.grade ?? '大二',
    interests: profile?.interests ?? [],
  });
  const [saved, setSaved] = useState(false);
  const [key, setKey] = useState('');
  const [keyError, setKeyError] = useState<string | null>(null);
  const [aiConfigured, setAiConfigured] = useState(() => loadAiConfig().apiKey.length > 0);

  const prompt = ctx ? buildSystemPrompt(ctx) : '';

  const downloadPrompt = () => {
    const blob = new Blob([prompt], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = 'hustorbit-prompt.txt';
    link.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-6">
      <PageHeader title="账号" description="画像、冰岩连接和 AI Key 都在这里管理" />

      <SectionCard title="账号信息" description="注册只要昵称和密码">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="text-sm">
            <span className="text-muted-foreground">昵称：</span>
            {account?.nickname}
          </div>
          <Button
            variant="outline"
            size="sm"
            onClick={() => {
              logout();
              navigate('/');
            }}
          >
            <LogOut className="size-3.5" />
            退出登录
          </Button>
        </div>
      </SectionCard>

      <SectionCard
        title="画像"
        description="修改后，比赛推荐、培养方案和建议课程随之更新"
        actions={
          <Button
            size="sm"
            onClick={() => {
              saveProfile(toProfile(draft));
              setSaved(true);
            }}
          >
            {saved ? '已保存' : '保存'}
          </Button>
        }
      >
        <ProfileFields
          value={draft}
          onChange={(next) => {
            setDraft(next);
            setSaved(false);
          }}
        />
      </SectionCard>

      <SectionCard title="目标加权" description="保研线暂无公开数据，目标由你自己设定">
        <div className="space-y-3">
          <div className="flex items-center gap-4">
            <Slider className="flex-1" min={60} max={100} step={0.5} value={[target]} onValueChange={([value]) => setTarget(value)} />
            <span className="w-14 text-right text-lg font-semibold tabular-nums">{target.toFixed(1)}</span>
          </div>
        </div>
      </SectionCard>

      <SectionCard title="冰岩连接" description="断开后，课表和成绩会清空，只保留手动添加的课程">
        <div className="space-y-3">
          <div className="flex flex-wrap items-center gap-2 text-sm">
            <Badge variant={status === 'connected' ? 'default' : status === 'disconnected' ? 'outline' : 'destructive'}>{STATUS_TEXT[status]}</Badge>
            {keyMasked ? <span className="text-muted-foreground">{keyMasked}</span> : null}
            {updatedAt ? <span className="text-muted-foreground">上次同步 {dateTime(updatedAt)}</span> : null}
          </div>
          {status === 'disconnected' ? (
            <div className="flex flex-wrap items-end gap-2">
              <div className="min-w-[240px] flex-1 space-y-1.5">
                <Label htmlFor="bingyan-key">冰岩 Key</Label>
                <Input
                  id="bingyan-key"
                  type="password"
                  value={key}
                  placeholder="在 open.bingyan.net/keys 申请"
                  onChange={(event) => setKey(event.target.value)}
                />
              </div>
              <Button
                onClick={() => {
                  const result = connect(key);
                  if (result) setKeyError(result);
                  else {
                    setKeyError(null);
                    setKey('');
                  }
                }}
              >
                连接
              </Button>
            </div>
          ) : (
            <Button variant="outline" size="sm" onClick={disconnect}>
              断开连接
            </Button>
          )}
          {keyError ? <p className="text-sm text-destructive">{keyError}</p> : null}
        </div>
      </SectionCard>

      <SectionCard title="AI Key" description="仅保存在当前标签页，在对话区配置">
        <div className="flex flex-wrap items-center gap-3">
          <Badge variant={aiConfigured ? 'default' : 'outline'}>{aiConfigured ? '已配置' : '未配置'}</Badge>
          {aiConfigured ? (
            <Button
              variant="outline"
              size="sm"
              onClick={() => {
                clearAiConfig();
                setAiConfigured(false);
              }}
            >
              清除
            </Button>
          ) : null}
        </div>
      </SectionCard>

      <SectionCard
        title="导出提示词"
        description="导出当前结论摘要，可直接贴给你自己的 AI"
        actions={
          <Button size="sm" variant="outline" onClick={downloadPrompt} disabled={!ctx}>
            下载 .txt
          </Button>
        }
      >
        <pre className="max-h-56 overflow-auto rounded-lg bg-muted/60 p-3 text-xs whitespace-pre-wrap">{prompt}</pre>
      </SectionCard>

      <SectionCard title="MCP" description="在 Claude Code 或 Cursor 中直接调用">
        <p className="text-sm text-muted-foreground">
          暂未开放
        </p>
      </SectionCard>
    </div>
  );
}
