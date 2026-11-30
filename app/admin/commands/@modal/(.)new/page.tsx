import { FormModal } from "../../../_components/form-modal";
import NewCommandPage from "../../new/page";

/** The create page, opened from the list: the same page, in the form modal. */
export default function NewCommandModal() {
  return (
    <FormModal>
      <NewCommandPage />
    </FormModal>
  );
}
