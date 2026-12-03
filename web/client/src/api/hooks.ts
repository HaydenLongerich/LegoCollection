import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type { AccessoryQuery, CollectionQuery } from '@brickledger/shared';
import { useToast } from '../components/Toast';
import { api } from './client';

export const useDashboard = () => useQuery({ queryKey: ['dashboard'], queryFn: api.dashboard });
export const useMyCollection = () => useQuery({ queryKey: ['my-collection'], queryFn: api.myCollection });
export const useSystem = () => useQuery({ queryKey: ['system'], queryFn: api.system });

export const useSets = (query: Partial<CollectionQuery>) =>
  useQuery({ queryKey: ['sets', query], queryFn: () => api.sets(query), placeholderData: keepPreviousData });
export const useSetsSummary = () => useQuery({ queryKey: ['sets-summary'], queryFn: api.setsSummary });
export const useAvailableToSell = () => useQuery({ queryKey: ['available-to-sell'], queryFn: api.availableToSell });
export const useSet = (id: number | null) =>
  useQuery({ queryKey: ['set', id], queryFn: () => api.set(id as number), enabled: id !== null });

export const useSales = () => useQuery({ queryKey: ['sales'], queryFn: api.sales });

export const useAccessories = (query: AccessoryQuery) =>
  useQuery({
    queryKey: ['accessories', query],
    queryFn: () => api.accessories(query),
    placeholderData: keepPreviousData,
  });

export const useCatalogSearch = (query: string, theme: string) =>
  useQuery({
    queryKey: ['catalog', query, theme],
    queryFn: () => api.catalogSearch(query, theme),
    placeholderData: keepPreviousData,
    staleTime: Infinity,
  });
export const useCatalogThemes = () =>
  useQuery({ queryKey: ['catalog-themes'], queryFn: api.catalogThemes, staleTime: Infinity });

/**
 * A mutation that refreshes every view afterwards (like the desktop app's
 * refresh_everything) and reports failures as a toast.
 */
export function useLedgerMutation<TVariables, TResult>(
  mutationFn: (variables: TVariables) => Promise<TResult>,
  options: { success?: (result: TResult, variables: TVariables) => string | undefined } = {},
) {
  const queryClient = useQueryClient();
  const toast = useToast();
  return useMutation({
    mutationFn,
    onSuccess: async (result, variables) => {
      await queryClient.invalidateQueries({ predicate: (query) => !String(query.queryKey[0]).startsWith('catalog') });
      const message = options.success?.(result, variables);
      if (message) toast.show(message);
    },
    onError: (error) => toast.show(error.message, 'error'),
  });
}
