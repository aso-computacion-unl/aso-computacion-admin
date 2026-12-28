import { FormModal } from "../../../../_components/form-modal";
import NewForumCategoryPage from "../../new/page";

/** The create page, opened from the list: the same page, in the form modal. */
export default async function NewForumCategoryModal() {
  return <FormModal>{await NewForumCategoryPage()}</FormModal>;
}
