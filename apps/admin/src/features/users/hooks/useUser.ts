import { useQuery, useQueryClient, type QueryClient } from '@tanstack/react-query'
import { isAxiosError } from 'axios'
import { getUser } from '../api/users.api'

// Answers that reading again does not change: the id is not one (400), the person may not
// be read (403), the person is not there (404).
const FINAL_STATUSES = [400, 403, 404]

// What the query client would do with no `retry` here; with none set there either, the
// default of the library on the client, three times.
const LIBRARY_RETRIES = 3

function clientRetries(client: QueryClient, failureCount: number, error: Error) {
  const retry = client.getDefaultOptions().queries?.retry ?? LIBRARY_RETRIES
  if (typeof retry === 'function') return retry(failureCount, error)
  if (typeof retry === 'boolean') return retry
  return failureCount < retry
}

export function useUser(id: string) {
  const client = useQueryClient()
  return useQuery({
    queryKey: ['users', id],
    queryFn: () => getUser(id),
    // A `retry` here wins over the one of the client, so every other failure is handed
    // back to it: the number of retries is written in one place only.
    retry: (failureCount, error) => {
      if (isAxiosError(error) && FINAL_STATUSES.includes(error.response?.status ?? 0)) return false
      return clientRetries(client, failureCount, error)
    },
  })
}
