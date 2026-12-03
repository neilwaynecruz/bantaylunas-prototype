export interface PageSlice<T> {
  page: number;
  totalPages: number;
  pageItems: T[];
}

// The requested page is clamped, so a page number left over from a longer list (e.g.
// after filtering) still shows the last page instead of an empty one.
export function paginate<T>(items: T[], requestedPage: number, pageSize: number): PageSlice<T> {
  const totalPages = Math.max(1, Math.ceil(items.length / pageSize));
  const page = Math.min(Math.max(1, requestedPage), totalPages);

  return {
    page,
    totalPages,
    pageItems: items.slice((page - 1) * pageSize, page * pageSize),
  };
}
