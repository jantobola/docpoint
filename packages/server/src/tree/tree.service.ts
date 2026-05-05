import { Inject, Injectable } from '@nestjs/common';
import { eq, isNull } from 'drizzle-orm';
import { DRIZZLE, DrizzleDB } from '../database/database.module';
import { files, folders } from '../database/schema';
import { TreeNode, CreateFileDto, CreateFolderDto, UpdateFileDto, RenameDto } from '@docpoint/shared';

@Injectable()
export class TreeService {
  constructor(@Inject(DRIZZLE) private db: DrizzleDB) {}

  async getTree(): Promise<TreeNode[]> {
    const allFolders = await this.db.select().from(folders);
    const allFiles = await this.db.select({
      id: files.id,
      name: files.name,
      folderId: files.folderId,
    }).from(files);

    const folderMap = new Map<string, TreeNode>();
    for (const f of allFolders) {
      folderMap.set(f.id, {
        id: f.id,
        name: f.name,
        type: 'folder',
        parentId: f.parentId,
        children: [],
      });
    }

    const roots: TreeNode[] = [];

    // Attach folders to their parents
    for (const f of allFolders) {
      const node = folderMap.get(f.id)!;
      if (f.parentId && folderMap.has(f.parentId)) {
        folderMap.get(f.parentId)!.children!.push(node);
      } else if (!f.parentId) {
        roots.push(node);
      }
    }

    // Attach files to their folders or root
    for (const f of allFiles) {
      const fileNode: TreeNode = {
        id: f.id,
        name: f.name,
        type: 'file',
        parentId: f.folderId,
      };
      if (f.folderId && folderMap.has(f.folderId)) {
        folderMap.get(f.folderId)!.children!.push(fileNode);
      } else {
        roots.push(fileNode);
      }
    }

    // Sort: folders first, then by name
    const sortNodes = (nodes: TreeNode[]) => {
      nodes.sort((a, b) => {
        if (a.type !== b.type) return a.type === 'folder' ? -1 : 1;
        return a.name.localeCompare(b.name);
      });
      for (const node of nodes) {
        if (node.children) sortNodes(node.children);
      }
    };
    sortNodes(roots);
    return roots;
  }

  async createFile(dto: CreateFileDto) {
    const [file] = await this.db
      .insert(files)
      .values({ name: dto.name, folderId: dto.folderId ?? null })
      .returning();
    return file;
  }

  async getFile(id: string) {
    const [file] = await this.db.select().from(files).where(eq(files.id, id));
    return file ?? null;
  }

  async updateFileContent(id: string, dto: UpdateFileDto) {
    const [file] = await this.db
      .update(files)
      .set({ content: dto.content, updatedAt: new Date() })
      .where(eq(files.id, id))
      .returning();
    return file;
  }

  async deleteFile(id: string) {
    await this.db.delete(files).where(eq(files.id, id));
  }

  async renameFile(id: string, dto: RenameDto) {
    const [file] = await this.db
      .update(files)
      .set({ name: dto.name, updatedAt: new Date() })
      .where(eq(files.id, id))
      .returning();
    return file;
  }

  async createFolder(dto: CreateFolderDto) {
    const [folder] = await this.db
      .insert(folders)
      .values({ name: dto.name, parentId: dto.parentId ?? null })
      .returning();
    return folder;
  }

  async deleteFolder(id: string) {
    await this.db.delete(folders).where(eq(folders.id, id));
  }

  async renameFolder(id: string, dto: RenameDto) {
    const result = await this.db
      .update(folders)
      .set({ name: dto.name, updatedAt: new Date() })
      .where(eq(folders.id, id))
      .returning();
    return result[0];
  }
}
