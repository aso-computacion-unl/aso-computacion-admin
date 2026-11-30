import { FormModal } from "../../../../_components/form-modal";
import EditCommandPage from "../../../[id]/edit/page";

/** The edit page, opened from the list: the same page, in the form modal. */
export default async function EditCommandModal(props: { params: Promise<{ id: string }> }) {
  return <FormModal>{await EditCommandPage(props)}</FormModal>;
}
