import { FormModal } from "../../../_components/form-modal";
import NewSponsorPage from "../../new/page";

/** The create page, opened from the list: the same page, in the form modal. */
export default function NewSponsorModal() {
  return (
    <FormModal>
      <NewSponsorPage />
    </FormModal>
  );
}
