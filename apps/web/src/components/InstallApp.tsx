import { useState, useSyncExternalStore } from 'react';
import { ChevronRight, Download } from 'lucide-react';
import { Button } from './ui/button';
import { Dialog, DialogContent, DialogDescription, DialogTitle } from './ui/dialog';

interface InstallPrompt extends Event {
  prompt(): Promise<unknown>;
}

const standalone = window.matchMedia('(display-mode: standalone)');
let installed = Boolean((navigator as Navigator & { standalone?: boolean }).standalone);
let pending: InstallPrompt | undefined;
const changes = new EventTarget();

window.addEventListener('beforeinstallprompt', (event) => {
  event.preventDefault();
  pending = event as InstallPrompt;
});
window.addEventListener('appinstalled', () => {
  pending = undefined;
  installed = true;
  changes.dispatchEvent(new Event('change'));
});

function subscribe(update: () => void) {
  changes.addEventListener('change', update);
  standalone.addEventListener('change', update);
  return () => {
    changes.removeEventListener('change', update);
    standalone.removeEventListener('change', update);
  };
}

function installationGuide() {
  const ua = navigator.userAgent;
  if (/MicroMessenger/i.test(ua)) return '请点击微信右上角的「…」，选择在浏览器中打开，再点「添加到桌面」。';
  if (/iPhone|iPad|iPod/.test(ua) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1)) {
    return '用 Safari 打开此页，轻点「共享」→「添加到主屏幕」。如果看到「作为网页 App 打开」，请打开它，再轻点「添加」。';
  }
  if (/Android/i.test(ua)) return '打开浏览器菜单，选择「安装应用」或「添加到主屏幕」。如果没有这些选项，请用 Chrome 打开此页。';
  return '在 Chrome 或 Edge 的地址栏或菜单中选择安装应用。使用 Mac 上的 Safari 时，选择「文件」→「添加到程序坞」。';
}

export function InstallApp({ settingsRow = false }: { settingsRow?: boolean }) {
  const [guide, setGuide] = useState(false);
  const hidden = useSyncExternalStore(subscribe, () => installed || standalone.matches);
  if (hidden || !window.isSecureContext) return null;

  async function install() {
    const prompt = pending;
    pending = undefined;
    if (prompt) {
      try {
        await prompt.prompt();
        return;
      } catch {
        // Some browsers invalidate the prompt when the tab loses focus.
      }
    }
    setGuide(true);
  }

  return (
    <>
      {settingsRow ? (
        <button type="button" className="settings-row control-focus" onClick={install}>
          <Download aria-hidden="true" className="settings-row-icon" />
          <span className="settings-row-label">添加到桌面</span>
          <ChevronRight aria-hidden="true" className="settings-row-arrow" />
        </button>
      ) : <Button variant="outline" size="sm" onClick={install}><Download />添加到桌面</Button>}
      <Dialog open={guide} onOpenChange={setGuide}>
        <DialogContent className="sm:max-w-sm">
          <img src={import.meta.env.BASE_URL + "apple-touch-icon.png"} width="56" height="56" alt="" />
          <DialogTitle>将 Hustorbit 添加到桌面</DialogTitle>
          <DialogDescription className="leading-6">{installationGuide()}</DialogDescription>
        </DialogContent>
      </Dialog>
    </>
  );
}
