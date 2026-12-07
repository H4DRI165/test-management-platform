import { useQuery } from '@tanstack/react-query';
import { apiGet } from '../../../lib/apiClient';

type HealthResponse = { status: string };

export function useLiveness() {
  return useQuery({
    queryKey: ['health', 'live'],
    queryFn: () => apiGet<HealthResponse>('/health'),
    retry: false,
  });
}

export function useReadiness() {
  return useQuery({
    queryKey: ['health', 'ready'],
    queryFn: () => apiGet<HealthResponse>('/health/ready'),
    retry: false,
  });
}
