/**
 * Tela provisória: só o título. Cada uma é substituída pela tela real
 * nas próximas tarefas do plano (Tasks 8 a 11).
 */
export function Provisoria({ titulo }: { titulo: string }) {
  return (
    <section className="mx-auto max-w-7xl px-4 py-16 sm:px-6">
      <h1 className="text-3xl font-medium tracking-tight">{titulo}</h1>
    </section>
  );
}
