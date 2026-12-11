import { KandinskyArt } from './KandinskyArt';
import { Logo } from './Logo';

export function BrandPanel() {
  return (
    <aside className="brand-panel relative hidden flex-col justify-between overflow-hidden p-12 text-night-ink lg:flex">
      <KandinskyArt className="pointer-events-none absolute right-[-25%] bottom-[-16%] w-[125%] opacity-80" />
      <Logo inverse className="relative" />
      <div className="relative w-fit bg-night-2/90 px-5 py-4">
        <p className="text-[30px] leading-tight font-medium">华科学业规划</p>
      </div>
    </aside>
  );
}
