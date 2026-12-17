import api from './api';

export function studentList(userId: string | undefined, page = 1, search = '', status = '') {
  return {
    queryKey: ['students', userId, page, search, status],
    queryFn: async ({ signal }: { signal: AbortSignal }) => {
      const { data } = await api.get('/students', {
        signal,
        params: { view: 'summary', page, limit: 15, search: search || undefined, status: status || undefined },
      });
      return data;
    },
  };
}
