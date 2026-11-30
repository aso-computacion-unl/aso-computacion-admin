import { FormModal } from "../../../../_components/form-modal";
import EditPillarPage from "../../../[id]/edit/page";

/** The edit page, opened from the list: the same page, in the form modal. */
export default async function EditPillarModal(props: { params: Promise<{ id: string }> }) {
  return <FormModal>{await EditPillarPage(props)}</FormModal>;
}
