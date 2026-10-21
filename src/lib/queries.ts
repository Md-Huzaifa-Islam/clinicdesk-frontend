'use client';

import { useQuery } from '@tanstack/react-query';
import { api } from './api';
import type { Policies, Provider, Service } from './types';

export const useServices = () => useQuery({ queryKey: ['services'], queryFn: () => api<Service[]>('/services'), staleTime: 300_000 });
export const useProviders = () => useQuery({ queryKey: ['providers'], queryFn: () => api<Provider[]>('/providers'), staleTime: 300_000 });
export const usePolicies = () => useQuery({ queryKey: ['policies'], queryFn: () => api<Policies>('/settings/policies'), staleTime: 300_000 });
