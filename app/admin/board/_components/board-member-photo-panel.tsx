"use client";

import { removeBoardMemberPhoto, uploadBoardMemberPhoto } from "@/interface/admin/board/actions";

import { SingleImagePanel, type StoredImage } from "../../_components/single-image-panel";

interface BoardMemberPhotoPanelProps {
  memberId: string;
  photo: StoredImage | null;
}

export function BoardMemberPhotoPanel({ memberId, photo }: BoardMemberPhotoPanelProps) {
  return (
    <SingleImagePanel
      heading="Foto"
      subject="este integrante"
      image={photo}
      altField="photoAlt"
      upload={(formData) => uploadBoardMemberPhoto(memberId, null, formData)}
      remove={() => removeBoardMemberPhoto(memberId)}
      copy={{
        empty: "Sin foto todavía.",
        add: "Elegir foto",
        replace: "Elegir otra foto",
        altLabel: "Descripción de la foto nueva",
        removeTrigger: "Quitar foto",
        removeWarning: "¿Quitar la foto? Si se ve en la página, deja de verse.",
        removeNote: "Esto no se puede deshacer.",
        rules: "JPEG, PNG o WebP, hasta 5 MB, mínimo 577 px de ancho.",
        saved: "Foto guardada.",
        uploading: "Subiendo…",
        submitAdd: "Subir foto",
        submitReplace: "Reemplazar foto",
      }}
    />
  );
}
