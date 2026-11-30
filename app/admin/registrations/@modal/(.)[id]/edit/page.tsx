import { FormModal } from "../../../../_components/form-modal";
import EditRegistrationPage from "../../../[id]/edit/page";

/** The edit page, opened from the list: the same page, in the form modal. */
export default async function EditRegistrationModal(props: { params: Promise<{ id: string }> }) {
  return <FormModal>{await EditRegistrationPage(props)}</FormModal>;
}
