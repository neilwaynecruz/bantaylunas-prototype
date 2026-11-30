import { AlertTriangle, Edit3 } from "lucide-react";
import {
  getStockStatus,
  getStockStatusTone,
  pluralizeUnit,
  STOCK_STATUS_LABELS,
} from "../../logic/inventory";
import type { AlertRecord, InventoryItem } from "../../types";
import { formatDateTime } from "../../utils/formatters";
import { Modal } from "../Modal";
import { StatusBadge } from "../StatusBadge";

interface InventoryDetailModalProps {
  item: InventoryItem;
  activeAlert: AlertRecord | null;
  onClose: () => void;
  onUpdateQuantity: () => void;
  onEdit: () => void;
  onViewAlert: () => void;
}

export function InventoryDetailModal({
  item,
  activeAlert,
  onClose,
  onUpdateQuantity,
  onEdit,
  onViewAlert,
}: InventoryDetailModalProps) {
  const status = getStockStatus(item);
  const statusTone = getStockStatusTone(status);

  return (
    <Modal
      eyebrow={`Supply detail · ${item.code}`}
      title={item.name}
      description="Fictional demonstration inventory record."
      onClose={onClose}
    >
      <div className="detail-body">
        <dl className="detail-grid">
          <div>
            <dt>Item identifier</dt>
            <dd>{item.code}</dd>
          </div>
          <div>
            <dt>Category</dt>
            <dd>{item.category}</dd>
          </div>
          <div>
            <dt>Available quantity</dt>
            <dd className="number">
              <strong>
                {item.quantity} {pluralizeUnit(item.quantity, item.unit)}
              </strong>
            </dd>
          </div>
          <div>
            <dt>Minimum stock level</dt>
            <dd className="number">
              {item.minimumStock} {pluralizeUnit(item.minimumStock, item.unit)}
            </dd>
          </div>
          <div>
            <dt>Unit of measurement</dt>
            <dd>{item.unit}</dd>
          </div>
          <div>
            <dt>Current stock condition</dt>
            <dd>
              <StatusBadge tone={statusTone}>{STOCK_STATUS_LABELS[status]}</StatusBadge>
            </dd>
          </div>
          <div className="detail-grid__full">
            <dt>Last updated (PHT)</dt>
            <dd>{formatDateTime(item.updatedAt)}</dd>
          </div>
        </dl>

        {activeAlert && (
          <div className="detail-alert" role="status">
            <AlertTriangle />
            <div>
              <strong>
                Related active warning ({activeAlert.id}): {activeAlert.title}
              </strong>
              <p>{activeAlert.message}</p>
              <button type="button" className="inline-jump" onClick={onViewAlert}>
                Open in Alerts →
              </button>
            </div>
          </div>
        )}

        <p className="detail-note">
          Category, unit, and item ID are proposed usability improvements pending confirmation for
          actual backend implementation. Listing does not define product storage requirements.
        </p>

        <div className="modal-actions">
          <button type="button" className="button button--secondary" onClick={onEdit}>
            <Edit3 /> Edit
          </button>
          <button type="button" className="button button--primary" onClick={onUpdateQuantity}>
            Update stock quantity
          </button>
        </div>
      </div>
    </Modal>
  );
}
