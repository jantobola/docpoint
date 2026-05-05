import type {
  TreeNode,
  CreateFileDto,
  CreateFolderDto,
  UpdateFileDto,
  RenameDto,
  FileResponse,
} from '@docpoint/shared';

const BASE_URL = '/api';

async function request<T>(url: string, options?: RequestInit): Promise<T> {
  const res = await fetch(`${BASE_URL}${url}`, {
    headers: { 'Content-Type': 'application/json' },
    ...options,
  });
  if (!res.ok) {
    throw new Error(`HTTP ${res.status}: ${res.statusText}`);
  }
  return res.json();
}

export const api = {
  getTree: () => request<TreeNode[]>('/tree'),

  createFile: (dto: CreateFileDto) =>
    request<FileResponse>('/files', {
      method: 'POST',
      body: JSON.stringify(dto),
    }),

  getFile: (id: string) => request<FileResponse>(`/files/${id}`),

  updateFile: (id: string, dto: UpdateFileDto) =>
    request<FileResponse>(`/files/${id}`, {
      method: 'PUT',
      body: JSON.stringify(dto),
    }),

  deleteFile: (id: string) =>
    request<void>(`/files/${id}`, { method: 'DELETE' }),

  renameFile: (id: string, dto: RenameDto) =>
    request<FileResponse>(`/files/${id}/rename`, {
      method: 'PATCH',
      body: JSON.stringify(dto),
    }),

  createFolder: (dto: CreateFolderDto) =>
    request<any>('/folders', {
      method: 'POST',
      body: JSON.stringify(dto),
    }),

  deleteFolder: (id: string) =>
    request<void>(`/folders/${id}`, { method: 'DELETE' }),

  renameFolder: (id: string, dto: RenameDto) =>
    request<any>(`/folders/${id}/rename`, {
      method: 'PATCH',
      body: JSON.stringify(dto),
    }),
};
