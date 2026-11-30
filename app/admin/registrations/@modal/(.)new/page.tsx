import { FormModal } from "../../../_components/form-modal";
import NewRegistrationPage from "../../new/page";

/** The create page, opened from the list: the same page, in the form modal. */
export default function NewRegistrationModal() {
  return (
    <FormModal>
      <NewRegistrationPage />
    </FormModal>
  );
}
