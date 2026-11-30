import { ChevronLeft, ChevronRight } from "lucide-react";

export function Pagination({
  page,
  totalPages,
  totalItems,
  pageSize,
  itemLabel = "records",
  onPageChange,
}: {
  page: number;
  totalPages: number;
  totalItems: number;
  pageSize: number;
  itemLabel?: string;
  onPageChange: (page: number) => void;
}) {
  if (totalItems === 0) return null;

  const start = (page - 1) * pageSize + 1;
  const end = Math.min(totalItems, page * pageSize);

  const pages: Array<number | "ellipsis"> = [];
  if (totalPages <= 7) {
    for (let i = 1; i <= totalPages; i++) pages.push(i);
  } else {
    pages.push(1);
    if (page > 3) pages.push("ellipsis");
    const lo = Math.max(2, page - 1);
    const hi = Math.min(totalPages - 1, page + 1);
    for (let i = lo; i <= hi; i++) pages.push(i);
    if (page < totalPages - 2) pages.push("ellipsis");
    pages.push(totalPages);
  }

  return (
    <nav className="pagination" aria-label="Pagination">
      <span className="pagination__info">
        Showing <strong>{start.toLocaleString()}</strong>–<strong>{end.toLocaleString()}</strong> of{" "}
        <strong>{totalItems.toLocaleString()}</strong> {itemLabel}
      </span>
      {totalPages > 1 && (
        <div className="pagination__controls">
          <button
            type="button"
            className="pagination__btn"
            disabled={page <= 1}
            onClick={() => onPageChange(page - 1)}
            aria-label="Previous page"
          >
            <ChevronLeft /> Prev
          </button>
          <div className="pagination__pages">
            {pages.map((p, idx) =>
              p === "ellipsis" ? (
                <span key={`e-${idx}`} className="pagination__ellipsis" aria-hidden="true">
                  …
                </span>
              ) : (
                <button
                  key={p}
                  type="button"
                  className={`pagination__page ${p === page ? "is-active" : ""}`}
                  onClick={() => onPageChange(p)}
                  aria-current={p === page ? "page" : undefined}
                >
                  {p}
                </button>
              ),
            )}
          </div>
          <button
            type="button"
            className="pagination__btn"
            disabled={page >= totalPages}
            onClick={() => onPageChange(page + 1)}
            aria-label="Next page"
          >
            Next <ChevronRight />
          </button>
        </div>
      )}
    </nav>
  );
}
