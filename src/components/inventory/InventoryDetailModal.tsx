import { AlertTriangle, Edit3, History, Trash2 } from "lucide-react";
import {
  getStockStatus,
  getStockStatusTone,
  pluralizeUnit,
  STOCK_STATUS_LABELS,
} from "../../logic/inventory";
import type { AlertRecord, InventoryItem, StockMovementRecord } from "../../types";
import { formatDateTime } from "../../utils/formatters";
import { Modal } from "../Modal";
import { StatusBadge } from "../StatusBadge";

interface InventoryDetailModalProps {
  item: InventoryItem;
  activeAlert: AlertRecord | null;
  movements: StockMovementRecord[];
  onClose: () => void;
  onUpdateQuantity: () => void;
  onEdit: () => void;
  onDelete: () => void;
  onViewAlert: () => void;
}

function formatMovementChange(change: number, unit: string): string {
  const unitLabel = pluralizeUnit(Math.abs(change), unit);
  if (change > 0) return `+${change} ${unitLabel}`;
  if (change < 0) return `${change} ${unitLabel}`;

  return `0 ${unitLabel}`;
}

export function InventoryDetailModal({
  item,
  activeAlert,
  movements,
  onClose,
  onUpdateQuantity,
  onEdit,
  onDelete,
  onViewAlert,
}: InventoryDetailModalProps) {
  const status = getStockStatus(item);
  const statusTone = getStockStatusTone(status);
  const recentMovements = movements.slice(0, 6);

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

        <section className="movement-log" aria-labelledby="movement-log-heading">
          <div className="movement-log__head">
            <h3 id="movement-log-heading">
              <History aria-hidden="true" /> Recent stock movements
            </h3>
            <span>{movements.length} recorded</span>
          </div>

          {recentMovements.length > 0 ? (
            <ul className="movement-list">
              {recentMovements.map((entry) => (
                <li key={entry.id} className="movement-item">
                  <div className="movement-item__top">
                    <span
                      className={`movement-delta ${
                        entry.change > 0
                          ? "movement-delta--in"
                          : entry.change < 0
                            ? "movement-delta--out"
                            : ""
                      }`}
                    >
                      {formatMovementChange(entry.change, entry.unit)}
                    </span>
                    <strong>{entry.reason}</strong>
                    <span className="movement-item__time">{formatDateTime(entry.recordedAt)}</span>
                  </div>
                  <p className="movement-item__detail">
                    {entry.previousQuantity} → {entry.newQuantity}{" "}
                    {pluralizeUnit(entry.newQuantity, entry.unit)}
                    {entry.note ? ` · ${entry.note}` : ""}
                  </p>
                </li>
              ))}
            </ul>
          ) : (
            <p className="movement-log__empty">
              No stock movements logged yet. Updates made through "Update stock" will appear here.
            </p>
          )}
        </section>

        <p className="detail-note">
          Category, unit, and item ID are proposed usability improvements pending confirmation for
          actual backend implementation. Listing does not define product storage requirements.
        </p>

        <div className="modal-actions modal-actions--split">
          <button type="button" className="button button--danger-ghost" onClick={onDelete}>
            <Trash2 /> Delete
          </button>
          <div className="modal-actions__group">
            <button type="button" className="button button--secondary" onClick={onEdit}>
              <Edit3 /> Edit
            </button>
            <button type="button" className="button button--primary" onClick={onUpdateQuantity}>
              Update stock quantity
            </button>
          </div>
        </div>
      </div>
    </Modal>
  );
}
