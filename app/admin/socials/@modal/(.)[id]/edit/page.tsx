import { FormModal } from "../../../../_components/form-modal";
import EditSocialLinkPage from "../../../[id]/edit/page";

/** The edit page, opened from the list: the same page, in the form modal. */
export default async function EditSocialLinkModal(props: { params: Promise<{ id: string }> }) {
  return <FormModal>{await EditSocialLinkPage(props)}</FormModal>;
}
