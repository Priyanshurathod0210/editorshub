export function Paused({ name }: { name: string }) {
  return (
    <div className="grid min-h-screen place-items-center bg-canvas-soft px-4 text-center">
      <div>
        <p className="display-sm">{name}</p>
        <p className="mt-2 text-[15px] text-body">This site is taking a short break. Check back soon.</p>
      </div>
    </div>
  );
}
