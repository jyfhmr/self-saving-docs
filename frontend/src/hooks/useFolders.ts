import { useQuery } from '@tanstack/react-query';
import { api } from '../lib/api';
import type { Folder } from '../types';

export const foldersQueryKey = ['folders'] as const;

export function useFolders() {
  return useQuery({
    queryKey: foldersQueryKey,
    queryFn: async () => {
      const response = await api.get<{ items: Folder[] }>('/folders');
      return response.items;
    },
    staleTime: 60_000,
  });
}
