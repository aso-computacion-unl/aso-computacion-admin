import { FormModal } from "../../../_components/form-modal";
import NewFaqPage from "../../new/page";

/** The create page, opened from the list: the same page, in the form modal. */
export default function NewFaqModal() {
  return (
    <FormModal>
      <NewFaqPage />
    </FormModal>
  );
}
