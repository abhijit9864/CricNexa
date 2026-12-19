/**
 * CricNexa Standard API Response Wrapper
 * Outer keys MUST strictly be `success`, `message`, and optional `data`.
 * Hungarian notation is forbidden in the wrapper.
 */
export interface ApiResponse<T = null> {
  success: boolean;
  message: string;
  data?: T;
}

export interface PaginatedData<T> {
  items: T[];
  total: number;
  page: number;
  limit: number;
  totalPages: number;
}

export function createSuccessResponse<T>(message: string, data?: T): ApiResponse<T> {
  if (data === undefined) {
    return { success: true, message };
  }
  return { success: true, message, data };
}

export function createErrorResponse<T = null>(message: string, data?: T): ApiResponse<T> {
  if (data === undefined) {
    return { success: false, message };
  }
  return { success: false, message, data };
}
