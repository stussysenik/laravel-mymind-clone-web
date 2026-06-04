import axios, { type AxiosError, type AxiosRequestConfig } from 'axios'

export interface ApiError {
  message: string
  status: number
  errors?: Record<string, string[]>
}

export interface ApiResponse<T> {
  data: T
  message?: string
}

const csrfToken = document.head.querySelector('meta[name="csrf-token"]')?.getAttribute('content')

const client = axios.create({
  headers: {
    'X-Requested-With': 'XMLHttpRequest',
    Accept: 'application/json',
    ...(csrfToken ? { 'X-CSRF-TOKEN': csrfToken } : {}),
  },
})

client.interceptors.response.use(
  (res) => res,
  (error: AxiosError<{ message?: string; errors?: Record<string, string[]> }>) => {
    const apiError: ApiError = {
      message: error.response?.data?.message || error.message || 'An unexpected error occurred',
      status: error.response?.status || 500,
      errors: error.response?.data?.errors,
    }
    return Promise.reject(apiError)
  },
)

export async function apiGet<T>(
  url: string,
  config?: AxiosRequestConfig,
): Promise<ApiResponse<T>> {
  const res = await client.get<T>(url, config)
  return { data: res.data }
}

export async function apiPost<T>(
  url: string,
  data?: unknown,
  config?: AxiosRequestConfig,
): Promise<ApiResponse<T>> {
  const res = await client.post<T>(url, data, config)
  return { data: res.data }
}

export async function apiPut<T>(
  url: string,
  data?: unknown,
  config?: AxiosRequestConfig,
): Promise<ApiResponse<T>> {
  const res = await client.put<T>(url, data, config)
  return { data: res.data }
}

export async function apiPatch<T>(
  url: string,
  data?: unknown,
  config?: AxiosRequestConfig,
): Promise<ApiResponse<T>> {
  const res = await client.patch<T>(url, data, config)
  return { data: res.data }
}

export async function apiDelete<T>(
  url: string,
  config?: AxiosRequestConfig,
): Promise<ApiResponse<T>> {
  const res = await client.delete<T>(url, config)
  return { data: res.data }
}

export async function apiPostForm<T>(
  url: string,
  formData: FormData,
  config?: AxiosRequestConfig,
): Promise<ApiResponse<T>> {
  const res = await client.post<T>(url, formData, {
    headers: { 'Content-Type': 'multipart/form-data' },
    ...config,
  })
  return { data: res.data }
}
