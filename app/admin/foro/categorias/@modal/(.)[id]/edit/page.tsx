import { FormModal } from "../../../../../_components/form-modal";
import EditForumCategoryPage from "../../../[id]/edit/page";

/** The edit page, opened from the list: the same page, in the form modal. */
export default async function EditForumCategoryModal(props: { params: Promise<{ id: string }> }) {
  return <FormModal>{await EditForumCategoryPage(props)}</FormModal>;
}
