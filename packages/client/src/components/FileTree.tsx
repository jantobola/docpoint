import { useCallback, useState, useRef, useEffect } from 'react';
import type { TreeNode } from '@docpoint/shared';
import {
  ContextMenu,
  ContextMenuTrigger,
  ContextMenuContent,
  ContextMenuItem,
  ContextMenuSeparator,
} from './ui/context-menu';
import { api } from '@/lib/api';
import { cn } from '@/lib/utils';
import {
  ChevronRight,
  FolderOpen,
  Folder,
  FileText,
  FilePlus,
  FolderPlus,
  Pencil,
  Trash2,
} from 'lucide-react';

interface FileTreeProps {
  tree: TreeNode[];
  selectedFileId: string | null;
  onSelectFile: (id: string) => void;
  onTreeChange: () => void;
  onFileDeleted: (id: string) => void;
}

export function FileTree({
  tree: treeData,
  selectedFileId,
  onSelectFile,
  onTreeChange,
  onFileDeleted,
}: FileTreeProps) {
  const [expanded, setExpanded] = useState<Set<string>>(new Set());
  const [renamingId, setRenamingId] = useState<string | null>(null);
  const [renameValue, setRenameValue] = useState('');
  const renameInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (renamingId && renameInputRef.current) {
      renameInputRef.current.focus();
      renameInputRef.current.select();
    }
  }, [renamingId]);

  const toggleExpand = useCallback((id: string) => {
    setExpanded((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }, []);

  const handleCreateFile = useCallback(
    async (folderId: string | null) => {
      const name = prompt('File name:', 'untitled.md');
      if (!name) return;
      await api.createFile({ name, folderId });
      onTreeChange();
    },
    [onTreeChange],
  );

  const handleCreateFolder = useCallback(
    async (parentId: string | null) => {
      const name = prompt('Folder name:', 'New Folder');
      if (!name) return;
      await api.createFolder({ name, parentId });
      onTreeChange();
    },
    [onTreeChange],
  );

  const handleDelete = useCallback(
    async (node: TreeNode) => {
      if (!confirm(`Delete "${node.name}"?`)) return;
      if (node.type === 'file') {
        await api.deleteFile(node.id);
        onFileDeleted(node.id);
      } else {
        await api.deleteFolder(node.id);
        onTreeChange();
      }
    },
    [onTreeChange, onFileDeleted],
  );

  const handleStartRename = useCallback((node: TreeNode) => {
    setRenamingId(node.id);
    setRenameValue(node.name);
  }, []);

  const handleFinishRename = useCallback(
    async (node: TreeNode) => {
      if (!renameValue.trim()) {
        setRenamingId(null);
        return;
      }
      if (node.type === 'file') {
        await api.renameFile(node.id, { name: renameValue });
      } else {
        await api.renameFolder(node.id, { name: renameValue });
      }
      setRenamingId(null);
      onTreeChange();
    },
    [renameValue, onTreeChange],
  );

  const renderNode = (node: TreeNode, level: number) => {
    const isFolder = node.type === 'folder';
    const isExpanded = expanded.has(node.id);
    const isSelected = node.type === 'file' && node.id === selectedFileId;
    const isRenaming = renamingId === node.id;

    return (
      <div key={node.id}>
        <ContextMenu>
          <ContextMenuTrigger asChild>
            <button
              className={cn(
                'flex items-center gap-1 w-full text-left px-2 py-1 text-sm rounded-sm hover:bg-accent transition-colors',
                isSelected && 'bg-accent text-accent-foreground',
              )}
              style={{ paddingLeft: `${8 + level * 16}px` }}
              onClick={() => {
                if (isFolder) toggleExpand(node.id);
                else onSelectFile(node.id);
              }}
            >
              {isFolder && (
                <ChevronRight
                  className={cn(
                    'size-3.5 shrink-0 text-muted-foreground transition-transform duration-150',
                    isExpanded && 'rotate-90',
                  )}
                />
              )}
              {!isFolder && <span className="w-3.5" />}
              {isFolder ? (
                isExpanded ? (
                  <FolderOpen className="size-4 shrink-0 text-amber-500" />
                ) : (
                  <Folder className="size-4 shrink-0 text-amber-500" />
                )
              ) : (
                <FileText className="size-4 shrink-0 text-muted-foreground" />
              )}
              {isRenaming ? (
                <input
                  ref={renameInputRef}
                  className="flex-1 bg-background border border-input rounded px-1 py-0 text-sm outline-none min-w-0"
                  value={renameValue}
                  onChange={(e) => setRenameValue(e.target.value)}
                  onKeyDown={(e) => {
                    e.stopPropagation();
                    if (e.key === 'Enter') handleFinishRename(node);
                    if (e.key === 'Escape') setRenamingId(null);
                  }}
                  onBlur={() => handleFinishRename(node)}
                  onClick={(e) => e.stopPropagation()}
                />
              ) : (
                <span className="truncate">{node.name}</span>
              )}
            </button>
          </ContextMenuTrigger>
          <ContextMenuContent>
            {isFolder && (
              <>
                <ContextMenuItem onClick={() => handleCreateFile(node.id)}>
                  <FilePlus className="size-4 mr-2" />
                  New File
                </ContextMenuItem>
                <ContextMenuItem onClick={() => handleCreateFolder(node.id)}>
                  <FolderPlus className="size-4 mr-2" />
                  New Folder
                </ContextMenuItem>
                <ContextMenuSeparator />
              </>
            )}
            <ContextMenuItem onClick={() => handleStartRename(node)}>
              <Pencil className="size-4 mr-2" />
              Rename
            </ContextMenuItem>
            <ContextMenuItem
              className="text-destructive focus:text-destructive"
              onClick={() => handleDelete(node)}
            >
              <Trash2 className="size-4 mr-2" />
              Delete
            </ContextMenuItem>
          </ContextMenuContent>
        </ContextMenu>
        {isFolder && isExpanded && node.children && (
          <div>{node.children.map((child) => renderNode(child, level + 1))}</div>
        )}
      </div>
    );
  };

  return (
    <ContextMenu>
      <ContextMenuTrigger asChild>
        <div className="py-1 min-h-full">
          {treeData.length === 0 ? (
            <div className="px-3 py-4 text-xs text-muted-foreground text-center">
              Right-click to create files
            </div>
          ) : (
            treeData.map((node) => renderNode(node, 0))
          )}
        </div>
      </ContextMenuTrigger>
      <ContextMenuContent>
        <ContextMenuItem onClick={() => handleCreateFile(null)}>
          <FilePlus className="size-4 mr-2" />
          New File
        </ContextMenuItem>
        <ContextMenuItem onClick={() => handleCreateFolder(null)}>
          <FolderPlus className="size-4 mr-2" />
          New Folder
        </ContextMenuItem>
      </ContextMenuContent>
    </ContextMenu>
  );
}
