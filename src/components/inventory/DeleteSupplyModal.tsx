import { Trash2 } from "lucide-react";
import { pluralizeUnit } from "../../logic/inventory";
import type { InventoryItem } from "../../types";
import { Modal } from "../Modal";

interface DeleteSupplyModalProps {
  item: InventoryItem;
  onClose: () => void;
  onConfirmDelete: (id: string) => void;
}

export function DeleteSupplyModal({ item, onClose, onConfirmDelete }: DeleteSupplyModalProps) {
  return (
    <Modal
      eyebrow={`Remove record · ${item.code}`}
      title={`Delete ${item.name}?`}
      description="Remove this medical supply from the demonstration inventory list."
      onClose={onClose}
    >
      <div className="detail-body">
        <div className="delete-summary">
          <strong>
            {item.name} ({item.code})
          </strong>
          <p>
            Category: {item.category} · Current stock: {item.quantity}{" "}
            {pluralizeUnit(item.quantity, item.unit)}
          </p>
        </div>

        <p className="detail-note">
          Any active low-stock or out-of-stock alert linked to this item will resolve automatically.
          If you removed it by mistake, you can click <strong>Undo</strong> in the confirmation
          message right after deleting.
        </p>

        <div className="modal-actions">
          <button type="button" className="button button--secondary" onClick={onClose}>
            Cancel
          </button>
          <button
            type="button"
            className="button button--danger"
            onClick={() => onConfirmDelete(item.id)}
          >
            <Trash2 /> Delete supply
          </button>
        </div>
      </div>
    </Modal>
  );
}
