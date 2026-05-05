import { useState, useCallback, useEffect } from 'react';
import { FileTree } from './components/FileTree';
import { Editor } from './components/Editor';
import { api } from './lib/api';
import type { TreeNode } from '@docpoint/shared';

// Generate random client ID for this browser tab
const clientId = `User-${Math.random().toString(36).slice(2, 6)}`;

const COLORS = [
  '#ff6b6b', '#4ecdc4', '#45b7d1', '#96ceb4',
  '#feca57', '#ff9ff3', '#54a0ff', '#5f27cd',
];
const clientColor = COLORS[Math.floor(Math.random() * COLORS.length)];

export default function App() {
  const [tree, setTree] = useState<TreeNode[]>([]);
  const [selectedFileId, setSelectedFileId] = useState<string | null>(null);

  const refreshTree = useCallback(async () => {
    try {
      const data = await api.getTree();
      setTree(data);
    } catch (err) {
      console.error('Failed to fetch tree:', err);
    }
  }, []);

  useEffect(() => {
    refreshTree();
  }, [refreshTree]);

  const handleSelectFile = useCallback((id: string) => {
    setSelectedFileId(id);
  }, []);

  const handleFileDeleted = useCallback(
    (id: string) => {
      if (selectedFileId === id) setSelectedFileId(null);
      refreshTree();
    },
    [selectedFileId, refreshTree],
  );

  return (
    <div className="flex h-screen">
      {/* Left panel: File tree */}
      <div className="w-72 border-r border-border bg-muted/30 flex flex-col">
        <div className="p-3 border-b border-border font-semibold text-sm text-muted-foreground uppercase tracking-wider">
          DocPoint
        </div>
        <div className="flex-1 overflow-auto">
          <FileTree
            tree={tree}
            selectedFileId={selectedFileId}
            onSelectFile={handleSelectFile}
            onTreeChange={refreshTree}
            onFileDeleted={handleFileDeleted}
          />
        </div>
      </div>

      {/* Right panel: Editor */}
      <div className="flex-1 flex flex-col min-w-0">
        {selectedFileId ? (
          <Editor
            key={selectedFileId}
            fileId={selectedFileId}
            clientId={clientId}
            clientColor={clientColor}
          />
        ) : (
          <div className="flex-1 flex items-center justify-center text-muted-foreground">
            <div className="text-center">
              <p className="text-lg">No file selected</p>
              <p className="text-sm mt-1">
                Right-click in the sidebar to create a file or folder
              </p>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
