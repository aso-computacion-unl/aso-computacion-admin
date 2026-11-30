import { FormModal } from "../../../_components/form-modal";
import NewBoardMemberPage from "../../new/page";

/** The create page, opened from the list: the same page, in the form modal. */
export default function NewBoardMemberModal() {
  return (
    <FormModal>
      <NewBoardMemberPage />
    </FormModal>
  );
}
