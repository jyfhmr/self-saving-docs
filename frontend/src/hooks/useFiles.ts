import { useInfiniteQuery } from '@tanstack/react-query';
import { api } from '../lib/api';
import type { FilePage, SortOrder } from '../types';

export interface FileQueryParams {
  folderId: number | null;
  search: string;
  dateFrom: string;
  dateTo: string;
  sort: SortOrder;
}

export function useFiles(params: FileQueryParams) {
  return useInfiniteQuery({
    queryKey: ['files', params.folderId, params.search, params.dateFrom, params.dateTo, params.sort],
    queryFn: async ({ pageParam }) => {
      const query = new URLSearchParams();

      if (params.folderId !== null) query.set('folder_id', String(params.folderId));
      if (params.search.trim() !== '') query.set('search', params.search.trim());
      if (params.dateFrom) query.set('date_from', params.dateFrom);
      if (params.dateTo) query.set('date_to', params.dateTo);
      query.set('sort', params.sort);
      query.set('page', String(pageParam));
      query.set('per_page', '30');

      return api.get<FilePage>(`/files?${query.toString()}`);
    },
    initialPageParam: 1,
    getNextPageParam: (lastPage) => (lastPage.has_more ? lastPage.page + 1 : undefined),
    staleTime: 30_000,
  });
}
