import { FormModal } from "../../../_components/form-modal";
import NewPillarPage from "../../new/page";

/** The create page, opened from the list: the same page, in the form modal. */
export default function NewPillarModal() {
  return (
    <FormModal>
      <NewPillarPage />
    </FormModal>
  );
}
