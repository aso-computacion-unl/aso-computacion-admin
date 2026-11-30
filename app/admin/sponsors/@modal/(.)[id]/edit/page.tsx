import { FormModal } from "../../../../_components/form-modal";
import EditSponsorPage from "../../../[id]/edit/page";

/** The edit page, opened from the list: the same page, in the form modal. */
export default async function EditSponsorModal(props: { params: Promise<{ id: string }> }) {
  return <FormModal>{await EditSponsorPage(props)}</FormModal>;
}
