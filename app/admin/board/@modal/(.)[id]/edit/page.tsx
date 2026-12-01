import { FormModal } from "../../../../_components/form-modal";
import EditBoardMemberPage from "../../../[id]/edit/page";

/** The edit page, opened from the list: the same page, in the form modal. */
export default async function EditBoardMemberModal(props: { params: Promise<{ id: string }> }) {
  return <FormModal>{await EditBoardMemberPage(props)}</FormModal>;
}
