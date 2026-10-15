import "@/app/admin/admin.css";

/** On the editor's own domain while their plan is paused: neutral, nothing of the platform's look. */
export function Paused({ name }: { name: string }) {
  return (
    <main className="pa-paused">
      <div>
        <i aria-hidden="true" />
        <h1>{name}</h1>
        <p>This site is taking a short break. Check back soon.</p>
      </div>
    </main>
  );
}
