import { FormModal } from "../../../_components/form-modal";
import NewSocialLinkPage from "../../new/page";

/** The create page, opened from the list: the same page, in the form modal. */
export default function NewSocialLinkModal() {
  return (
    <FormModal>
      <NewSocialLinkPage />
    </FormModal>
  );
}
