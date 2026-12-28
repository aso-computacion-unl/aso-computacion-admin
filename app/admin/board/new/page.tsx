import { createBoardMember } from "@/interface/admin/board/actions";

import { FormLayout, Panel } from "../../_components/form-layout";
import { BoardMemberForm } from "../_components/board-member-form";

export default function NewBoardMemberPage() {
  return (
    <FormLayout
      backHref="/admin/board"
      backLabel="Directiva"
      title="Agregar a una persona"
      description="La foto se agrega al guardar, y hace falta para publicar."
    >
      <Panel>
        <BoardMemberForm action={createBoardMember} submitLabel="Guardar" />
      </Panel>
    </FormLayout>
  );
}
