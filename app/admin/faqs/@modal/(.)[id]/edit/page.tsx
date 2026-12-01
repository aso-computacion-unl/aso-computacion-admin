import { FormModal } from "../../../../_components/form-modal";
import EditFaqPage from "../../../[id]/edit/page";

/** The edit page, opened from the list: the same page, in the form modal. */
export default async function EditFaqModal(props: { params: Promise<{ id: string }> }) {
  return <FormModal>{await EditFaqPage(props)}</FormModal>;
}
