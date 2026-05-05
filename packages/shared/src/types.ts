export interface TreeNode {
  id: string;
  name: string;
  type: 'file' | 'folder';
  parentId: string | null;
  children?: TreeNode[];
}

export interface CreateFileDto {
  name: string;
  folderId?: string | null;
}

export interface CreateFolderDto {
  name: string;
  parentId?: string | null;
}

export interface UpdateFileDto {
  content: string;
}

export interface RenameDto {
  name: string;
}

export interface FileResponse {
  id: string;
  name: string;
  content: string;
  folderId: string | null;
}
