import { KandinskyArt } from './KandinskyArt';
import { Logo } from './Logo';

export function BrandPanel({ caption }: { caption?: string }) {
  return (
    <aside className="brand-panel relative hidden flex-col justify-between overflow-hidden p-12 text-night-ink lg:flex">
      <KandinskyArt className="pointer-events-none absolute right-[-25%] bottom-[-16%] w-[125%] opacity-80" />
      <Logo inverse className="relative" />
      {caption ? <p className="relative w-fit bg-night-2/90 px-5 py-4 text-[30px] leading-tight font-medium">{caption}</p> : null}
    </aside>
  );
}
