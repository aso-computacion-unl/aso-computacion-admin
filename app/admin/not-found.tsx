import { NotFoundState } from "../_components/not-found-state";

export default function AdminNotFound() {
  return (
    <NotFoundState title="Esto ya no está" href="/admin" actionLabel="Volver al inicio">
      Puede que alguien lo haya movido o eliminado.
    </NotFoundState>
  );
}
