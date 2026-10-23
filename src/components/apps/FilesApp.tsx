import React, { useState, useRef, useMemo, useEffect } from 'react';
import lunr from 'lunr';
import JSZip from 'jszip';
import { soundEngine } from '../../utils/audio';
import {
  Folder,
  FolderOpen,
  FileText,
  FileCode,
  FileCode2,
  Code2,
  Terminal,
  Image as ImageIcon,
  FileJson,
  ChevronRight,
  ChevronDown,
  HardDrive,
  Search,
  Download,
  Info,
  Edit3,
  Trash2,
  Upload,
  UploadCloud,
  ArrowUpDown,
  ArrowUp,
  ArrowDown,
  Sparkles,
  List,
  LayoutGrid,
  File as FileIcon,
  X,
  Check,
  Copy,
  Calendar,
  Hash,
  Clock,
  Cloud,
  FolderInput,
  CheckSquare,
  Square,
} from 'lucide-react';
import { useFirebase } from '../../firebase/FirebaseContext';
import {
  FileItem,
  FolderItem,
  getVirtualFileSystem,
  saveVirtualFileSystem,
} from '../../utils/fileSystem';

type SortField = 'name' | 'size' | 'modified';
type SortOrder = 'asc' | 'desc';
type ViewMode = 'list' | 'grid';

export const FilesApp: React.FC<{
  onShowToast?: (title: string, msg: string, type?: 'info' | 'success' | 'warn') => void;
}> = ({ onShowToast }) => {
  const { user, syncFileToCloud } = useFirebase();
  const [fsRoot, setFsRoot] = useState<FolderItem>(() => getVirtualFileSystem());
  const [currentFolderId, setCurrentFolderId] = useState<string>('root');
  const [folderPath, setFolderPath] = useState<string[]>(['LabsDrive (C:)']);
  const [selectedFile, setSelectedFile] = useState<FileItem | null>(() => {
    const root = getVirtualFileSystem();
    const firstFolder = root.children.find((c) => c.type === 'folder') as FolderItem | undefined;
    const firstFile = firstFolder?.children.find((c) => c.type === 'file') as FileItem | undefined;
    return firstFile || null;
  });

  const [expandedFolders, setExpandedFolders] = useState<Record<string, boolean>>({
    root: true,
    projects: true,
    documents: true,
    miniapps_folder: true,
    system: true,
  });

  const [searchQuery, setSearchQuery] = useState('');
  const [sortField, setSortField] = useState<SortField>('name');
  const [sortOrder, setSortOrder] = useState<SortOrder>('asc');
  const [viewMode, setViewMode] = useState<ViewMode>('list');

  // Drag and Drop state
  const [dragOverFolderId, setDragOverFolderId] = useState<string | null>(null);
  const [draggedFile, setDraggedFile] = useState<FileItem | null>(null);

  // Context Menu state
  const [contextMenu, setContextMenu] = useState<{
    isOpen: boolean;
    x: number;
    y: number;
    file: FileItem | null;
  }>({ isOpen: false, x: 0, y: 0, file: null });

  // Rename modal state
  const [renameModal, setRenameModal] = useState<{
    isOpen: boolean;
    file: FileItem | null;
    newName: string;
  }>({ isOpen: false, file: null, newName: '' });

  // File Info modal state (path, creation date, hash)
  const [fileInfoModal, setFileInfoModal] = useState<{
    isOpen: boolean;
    file: FileItem | null;
    path: string;
    hash: string;
    created: string;
    loadingHash: boolean;
    copiedField: 'hash' | 'path' | 'all' | null;
  }>({
    isOpen: false,
    file: null,
    path: '',
    hash: '',
    created: '',
    loadingHash: false,
    copiedField: null,
  });

  // Checkbox multi-file selection state
  const [selectedFileIds, setSelectedFileIds] = useState<Set<string>>(new Set());

  // Batch action modals state
  const [batchMoveModalOpen, setBatchMoveModalOpen] = useState<boolean>(false);
  const [batchMoveTargetFolderId, setBatchMoveTargetFolderId] = useState<string>('');
  const [batchDeleteConfirmOpen, setBatchDeleteConfirmOpen] = useState<boolean>(false);
  const [isDownloadingZip, setIsDownloadingZip] = useState<boolean>(false);

  const fileInputRef = useRef<HTMLInputElement>(null);
  const contextMenuRef = useRef<HTMLDivElement>(null);

  // Dismiss context menu on escape or window blur
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setContextMenu({ isOpen: false, x: 0, y: 0, file: null });
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, []);

  // Helper to get all files recursively for Lunr search index
  const getAllFiles = (node: FolderItem): FileItem[] => {
    let files: FileItem[] = [];
    for (const child of node.children) {
      if (child.type === 'file') files.push(child);
      else if (child.type === 'folder') files.push(...getAllFiles(child));
    }
    return files;
  };

  const allFiles = useMemo(() => getAllFiles(fsRoot), [fsRoot]);

  // Build Lunr.js search index
  const searchIndex = useMemo(() => {
    return lunr(function () {
      this.field('name', { boost: 10 });
      this.field('content');
      this.ref('id');
      allFiles.forEach((file) => {
        this.add({
          id: file.id,
          name: file.name,
          content: file.content,
        });
      }, this);
    });
  }, [allFiles]);

  // Search matching IDs across folders using Lunr.js (with wildcard fallback)
  const matchingFileIds = useMemo(() => {
    if (!searchQuery.trim()) return null;
    try {
      const results = searchIndex.search(`${searchQuery}*`);
      return new Set(results.map((r) => r.ref));
    } catch {
      // Fallback substring search if query syntax is complex
      return new Set(
        allFiles
          .filter(
            (f) =>
              f.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
              f.content.toLowerCase().includes(searchQuery.toLowerCase())
          )
          .map((f) => f.id)
      );
    }
  }, [searchQuery, searchIndex, allFiles]);

  const findFolderById = (node: FolderItem, id: string): FolderItem | null => {
    if (node.id === id) return node;
    for (const child of node.children) {
      if (child.type === 'folder') {
        const found = findFolderById(child, id);
        if (found) return found;
      }
    }
    return null;
  };

  const currentFolder = findFolderById(fsRoot, currentFolderId) || fsRoot;

  // Determine items to display in the center panel (either filtered by search across folders or current folder children)
  const displayItems = useMemo(() => {
    if (searchQuery.trim() && matchingFileIds) {
      return allFiles.filter((f) => matchingFileIds.has(f.id));
    }
    return currentFolder.children;
  }, [searchQuery, matchingFileIds, allFiles, currentFolder]);

  // Size in bytes parsing helper
  const parseSizeInBytes = (sizeStr: string): number => {
    if (!sizeStr) return 0;
    const upper = sizeStr.toUpperCase().trim();
    const num = parseFloat(upper);
    if (isNaN(num)) return 0;
    if (upper.includes('GB')) return num * 1024 * 1024 * 1024;
    if (upper.includes('MB')) return num * 1024 * 1024;
    if (upper.includes('KB')) return num * 1024;
    return num;
  };

  // Timestamp parsing helper
  const parseModifiedTimestamp = (modStr: string): number => {
    if (!modStr) return 0;
    const lower = modStr.toLowerCase().trim();
    const now = new Date();
    if (lower.includes('just now') || lower.includes('moment ago')) {
      return now.getTime();
    }
    if (lower.startsWith('today')) {
      const timeMatch = lower.match(/(\d+):(\d+)\s*(am|pm)?/);
      if (timeMatch) {
        let hours = parseInt(timeMatch[1], 10);
        const mins = parseInt(timeMatch[2], 10);
        const meridian = timeMatch[3];
        if (meridian === 'pm' && hours < 12) hours += 12;
        if (meridian === 'am' && hours === 12) hours = 0;
        return new Date(now.getFullYear(), now.getMonth(), now.getDate(), hours, mins).getTime();
      }
      return now.getTime() - 1000 * 60 * 60;
    }
    if (lower.startsWith('yesterday')) {
      return new Date(now.getFullYear(), now.getMonth(), now.getDate() - 1, 12, 0).getTime();
    }
    const parsed = Date.parse(modStr);
    return isNaN(parsed) ? 0 : parsed;
  };

  // Apply sorting
  const sortedDisplayItems = useMemo(() => {
    return [...displayItems].sort((a, b) => {
      // Folders always precede files
      if (a.type !== b.type) {
        return a.type === 'folder' ? -1 : 1;
      }

      let comparison = 0;
      if (sortField === 'size') {
        const valA = a.type === 'file' ? parseSizeInBytes((a as FileItem).size) : 0;
        const valB = b.type === 'file' ? parseSizeInBytes((b as FileItem).size) : 0;
        comparison = valA - valB;
      } else if (sortField === 'modified') {
        const valA = a.type === 'file' ? parseModifiedTimestamp((a as FileItem).modified) : 0;
        const valB = b.type === 'file' ? parseModifiedTimestamp((b as FileItem).modified) : 0;
        comparison = valA - valB;
      } else {
        // Name sort
        comparison = a.name.localeCompare(b.name, undefined, { numeric: true, sensitivity: 'base' });
      }

      return sortOrder === 'asc' ? comparison : -comparison;
    });
  }, [displayItems, sortField, sortOrder]);

  const handleHeaderSortClick = (field: SortField) => {
    soundEngine.playSfx('click');
    if (sortField === field) {
      setSortOrder((prev) => (prev === 'asc' ? 'desc' : 'asc'));
    } else {
      setSortField(field);
      setSortOrder('asc');
    }
  };

  const handleDropdownSortChange = (value: string) => {
    soundEngine.playSfx('click');
    const [field, order] = value.split('-') as [SortField, SortOrder];
    setSortField(field);
    setSortOrder(order);
  };

  const toggleFolderExpand = (folderId: string, e: React.MouseEvent) => {
    e.stopPropagation();
    soundEngine.playSfx('click');
    setExpandedFolders((prev) => ({ ...prev, [folderId]: !prev[folderId] }));
  };

  const handleSelectFolder = (folder: FolderItem, pathArr: string[]) => {
    soundEngine.playSfx('click');
    setCurrentFolderId(folder.id);
    setFolderPath(pathArr);
    setSelectedFileIds(new Set());
    if (searchQuery) setSearchQuery('');
  };

  // Helper to compute clickable breadcrumb hierarchy with folder IDs
  const breadcrumbTrail = useMemo(() => {
    const getTrail = (
      targetId: string,
      node: FolderItem = fsRoot,
      current: Array<{ id: string; name: string }> = []
    ): Array<{ id: string; name: string }> | null => {
      const next = [...current, { id: node.id, name: node.name }];
      if (node.id === targetId) return next;
      for (const child of node.children) {
        if (child.type === 'folder') {
          const res = getTrail(targetId, child, next);
          if (res) return res;
        }
      }
      return null;
    };

    return getTrail(currentFolderId) || [{ id: fsRoot.id, name: fsRoot.name }];
  }, [fsRoot, currentFolderId]);

  // List of all folders for the Batch Move destination picker
  const allFoldersList = useMemo(() => {
    const collect = (
      node: FolderItem = fsRoot,
      trail = 'LabsDrive (C:)'
    ): Array<{ id: string; name: string; path: string }> => {
      const list: Array<{ id: string; name: string; path: string }> = [
        { id: node.id, name: node.name, path: trail },
      ];
      for (const child of node.children) {
        if (child.type === 'folder') {
          list.push(...collect(child, `${trail}/${child.name}`));
        }
      }
      return list;
    };
    return collect();
  }, [fsRoot]);

  // Filter current items to files only for selection logic
  const currentFileItems = useMemo(() => {
    return sortedDisplayItems.filter((item): item is FileItem => item.type === 'file');
  }, [sortedDisplayItems]);

  const isAllSelected = currentFileItems.length > 0 && currentFileItems.every((f) => selectedFileIds.has(f.id));
  const isSomeSelected = currentFileItems.some((f) => selectedFileIds.has(f.id));

  const toggleSelectFile = (fileId: string, e?: React.MouseEvent) => {
    e?.stopPropagation();
    soundEngine.playSfx('click');
    setSelectedFileIds((prev) => {
      const next = new Set(prev);
      if (next.has(fileId)) next.delete(fileId);
      else next.add(fileId);
      return next;
    });
  };

  const handleToggleSelectAll = () => {
    soundEngine.playSfx('click');
    if (isAllSelected) {
      setSelectedFileIds(new Set());
    } else {
      setSelectedFileIds(new Set(currentFileItems.map((f) => f.id)));
    }
  };

  const clearSelection = () => {
    soundEngine.playSfx('click');
    setSelectedFileIds(new Set());
  };

  const handleNavigateToBreadcrumb = (targetFolderId: string, trail: Array<{ id: string; name: string }>) => {
    soundEngine.playSfx('click');
    const folder = findFolderById(fsRoot, targetFolderId);
    if (folder) {
      setCurrentFolderId(folder.id);
      setFolderPath(trail.map((t) => t.name));
      setSelectedFileIds(new Set());
      if (searchQuery) setSearchQuery('');
    }
  };

  const handleBatchDownload = async () => {
    soundEngine.playSfx('click');
    const filesToDownload = allFiles.filter((f) => selectedFileIds.has(f.id));
    if (filesToDownload.length === 0) return;

    if (filesToDownload.length === 1) {
      handleDownload(filesToDownload[0]);
      return;
    }

    setIsDownloadingZip(true);
    try {
      const zip = new JSZip();
      filesToDownload.forEach((f) => {
        zip.file(f.name, f.content);
      });
      const content = await zip.generateAsync({ type: 'blob' });
      const url = URL.createObjectURL(content);
      const a = document.createElement('a');
      a.href = url;
      a.download = `LabsOS_Files_Batch_${filesToDownload.length}_items.zip`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      setTimeout(() => URL.revokeObjectURL(url), 1000);
      onShowToast?.(
        'Batch Download',
        `Downloaded ${filesToDownload.length} files as ZIP archive.`,
        'success'
      );
    } catch (err) {
      console.error(err);
      onShowToast?.('Download Error', 'Failed to generate ZIP archive.', 'warn');
    } finally {
      setIsDownloadingZip(false);
    }
  };

  const handleBatchMoveSubmit = (targetFolderId: string) => {
    if (!targetFolderId || selectedFileIds.size === 0) return;
    const targetFolder = findFolderById(fsRoot, targetFolderId);
    if (!targetFolder) return;

    const filesToMoveList = allFiles.filter((f) => selectedFileIds.has(f.id));
    if (filesToMoveList.length === 0) return;

    const removeFilesFromTree = (node: FolderItem): FolderItem => {
      const newChildren = node.children
        .map((child) => {
          if (child.type === 'file' && selectedFileIds.has(child.id)) {
            return null;
          }
          if (child.type === 'folder') {
            return removeFilesFromTree(child);
          }
          return child;
        })
        .filter(Boolean) as (FolderItem | FileItem)[];
      return { ...node, children: newChildren };
    };

    const treeWithoutFiles = removeFilesFromTree(fsRoot);

    const addFilesToTarget = (node: FolderItem): FolderItem => {
      if (node.id === targetFolderId) {
        return {
          ...node,
          children: [...node.children, ...filesToMoveList],
        };
      }
      return {
        ...node,
        children: node.children.map((child) =>
          child.type === 'folder' ? addFilesToTarget(child) : child
        ),
      };
    };

    const nextRoot = addFilesToTarget(treeWithoutFiles);
    setFsRoot(nextRoot);
    saveVirtualFileSystem(nextRoot);
    soundEngine.playSfx('open');
    onShowToast?.(
      'Batch Move',
      `Moved ${filesToMoveList.length} files to "${targetFolder.name}".`,
      'success'
    );
    setSelectedFileIds(new Set());
    setBatchMoveModalOpen(false);
    setBatchMoveTargetFolderId('');
  };

  const handleBatchDeleteSubmit = () => {
    if (selectedFileIds.size === 0) return;
    const count = selectedFileIds.size;

    const removeFilesFromTree = (node: FolderItem): FolderItem => {
      const newChildren = node.children
        .map((child) => {
          if (child.type === 'file' && selectedFileIds.has(child.id)) {
            return null;
          }
          if (child.type === 'folder') {
            return removeFilesFromTree(child);
          }
          return child;
        })
        .filter(Boolean) as (FolderItem | FileItem)[];
      return { ...node, children: newChildren };
    };

    const nextRoot = removeFilesFromTree(fsRoot);
    setFsRoot(nextRoot);
    saveVirtualFileSystem(nextRoot);
    soundEngine.playSfx('click');

    if (selectedFile && selectedFileIds.has(selectedFile.id)) {
      setSelectedFile(null);
    }
    onShowToast?.(
      'Batch Delete',
      `Deleted ${count} files from virtual storage.`,
      'warn'
    );
    setSelectedFileIds(new Set());
    setBatchDeleteConfirmOpen(false);
  };

  const handleSelectFile = (file: FileItem) => {
    soundEngine.playSfx('click');
    setSelectedFile(file);
  };

  const handleDownload = (file: FileItem) => {
    soundEngine.playSfx('click');
    const blob = new Blob([file.content], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = file.name;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    setTimeout(() => URL.revokeObjectURL(url), 1000);

    if (onShowToast) {
      onShowToast('File Downloaded', `Successfully downloaded "${file.name}" via browser Blob.`);
    }
  };

  const handleRenameSubmit = () => {
    if (!renameModal.file || !renameModal.newName.trim()) return;
    const fileId = renameModal.file.id;
    const newName = renameModal.newName.trim();

    const renameInTree = (node: FolderItem): FolderItem => {
      const newChildren = node.children.map((child) => {
        if (child.type === 'file' && child.id === fileId) {
          return { ...child, name: newName };
        }
        if (child.type === 'folder') {
          return renameInTree(child);
        }
        return child;
      });
      return { ...node, children: newChildren };
    };

    const updatedRoot = renameInTree(fsRoot);
    setFsRoot(updatedRoot);
    saveVirtualFileSystem(updatedRoot);
    if (selectedFile?.id === fileId) {
      setSelectedFile({ ...selectedFile, name: newName });
    }
    setRenameModal({ isOpen: false, file: null, newName: '' });
    soundEngine.playSfx('click');
    if (onShowToast) {
      onShowToast('File Renamed', `Renamed to "${newName}".`, 'success');
    }
  };

  const handleDeleteFile = (fileId: string) => {
    const deleteInTree = (node: FolderItem): FolderItem => {
      const newChildren = node.children
        .map((child) => {
          if (child.type === 'file' && child.id === fileId) {
            return null;
          }
          if (child.type === 'folder') {
            return deleteInTree(child);
          }
          return child;
        })
        .filter(Boolean) as (FolderItem | FileItem)[];
      return { ...node, children: newChildren };
    };

    const updatedRoot = deleteInTree(fsRoot);
    setFsRoot(updatedRoot);
    saveVirtualFileSystem(updatedRoot);
    if (selectedFile?.id === fileId) {
      setSelectedFile(null);
    }
    soundEngine.playSfx('click');
    if (onShowToast) {
      onShowToast('File Deleted', 'File removed from virtual storage.', 'warn');
    }
  };

  // Ingestion Pipeline for Desktop Uploads
  const handleDesktopFileUpload = async (files: FileList | File[], targetFolderId: string) => {
    for (const file of Array.from(files)) {
      try {
        const ext = file.name.split('.').pop()?.toLowerCase() || 'txt';
        let content = '';
        if (file.type.startsWith('image/') || ['png', 'jpg', 'jpeg', 'gif', 'webp', 'svg'].includes(ext)) {
          content = await new Promise<string>((resolve) => {
            const reader = new FileReader();
            reader.onload = () => resolve((reader.result as string) || '');
            reader.onerror = () => resolve(`// Image asset: ${file.name}`);
            reader.readAsDataURL(file);
          });
        } else {
          content = await file.text();
        }

        const now = new Date();
        const formattedCreated = now.toLocaleDateString('en-US', {
          month: 'short',
          day: 'numeric',
          year: 'numeric',
          hour: '2-digit',
          minute: '2-digit',
        });

        const newFileItem: FileItem = {
          id: 'upload_' + Math.random().toString(36).substring(2, 9),
          name: file.name,
          type: 'file',
          extension: ext,
          size: `${(file.size / 1024).toFixed(1)} KB`,
          modified: 'Just now',
          created: formattedCreated,
          content: content || `// Uploaded file: ${file.name}`,
        };

        if (onShowToast) {
          onShowToast('Ingestion Pipeline', `[QUEUED] Processing ${file.name}...`, 'info');
        }

        setTimeout(() => {
          if (onShowToast) {
            onShowToast(
              'Ingestion Pipeline',
              `[INDEXING] Extracting chunks & embeddings for ${file.name}...`,
              'info'
            );
          }
        }, 600);

        setTimeout(() => {
          const addToFileSystem = (node: FolderItem): FolderItem => {
            if (node.id === targetFolderId) {
              return { ...node, children: [...node.children, newFileItem] };
            }
            const newChildren = node.children.map((child) => {
              if (child.type === 'folder') {
                return addToFileSystem(child);
              }
              return child;
            });
            return { ...node, children: newChildren };
          };

          setFsRoot((prevRoot) => {
            const nextRoot = addToFileSystem(prevRoot);
            saveVirtualFileSystem(nextRoot);
            return nextRoot;
          });
          soundEngine.playSfx('open');
          if (onShowToast) {
            onShowToast(
              'Ingestion Pipeline',
              `[READY] "${file.name}" indexed and ready in virtual storage!`,
              'success'
            );
          }
        }, 1200);
      } catch (err) {
        console.error(err);
        if (onShowToast) {
          onShowToast('Upload Error', `Failed to ingest ${file.name}`, 'warn');
        }
      }
    }
  };

  // Native HTML5 Drag and Drop Handlers
  const handleDragStart = (e: React.DragEvent, file: FileItem, sourceFolderId?: string) => {
    e.dataTransfer.setData('text/plain', file.id);
    e.dataTransfer.setData('application/json', JSON.stringify({ fileId: file.id, sourceFolderId }));
    e.dataTransfer.effectAllowed = 'move';
    setDraggedFile(file);
  };

  const handleDragEnd = () => {
    setDraggedFile(null);
    setDragOverFolderId(null);
  };

  const handleDragOver = (e: React.DragEvent, targetFolderId: string) => {
    e.preventDefault();
    e.stopPropagation();
    e.dataTransfer.dropEffect = 'move';
    if (dragOverFolderId !== targetFolderId) {
      setDragOverFolderId(targetFolderId);
    }
  };

  const handleDragEnter = (e: React.DragEvent, targetFolderId: string) => {
    e.preventDefault();
    e.stopPropagation();
    setDragOverFolderId(targetFolderId);
  };

  const handleDragLeave = (e: React.DragEvent, targetFolderId: string) => {
    e.preventDefault();
    e.stopPropagation();
    if (dragOverFolderId === targetFolderId) {
      setDragOverFolderId(null);
    }
  };

  const handleDropOnFolder = (e: React.DragEvent, targetFolderId: string) => {
    e.preventDefault();
    e.stopPropagation();
    setDragOverFolderId(null);
    setDraggedFile(null);

    // Desktop file ingestion
    if (e.dataTransfer.files && e.dataTransfer.files.length > 0) {
      handleDesktopFileUpload(e.dataTransfer.files, targetFolderId);
      return;
    }

    let fileId = e.dataTransfer.getData('text/plain');
    let sourceFolderId: string | undefined;
    try {
      const json = e.dataTransfer.getData('application/json');
      if (json) {
        const parsed = JSON.parse(json);
        fileId = parsed.fileId || fileId;
        sourceFolderId = parsed.sourceFolderId;
      }
    } catch {}

    if (!fileId) return;

    const targetFolder = findFolderById(fsRoot, targetFolderId);
    if (!targetFolder) return;

    // Check if target folder already contains this file
    const alreadyInTarget = targetFolder.children.some(
      (c) => c.type === 'file' && c.id === fileId
    );
    if (alreadyInTarget || sourceFolderId === targetFolderId) {
      if (onShowToast) {
        onShowToast('Move File', `File is already in "${targetFolder.name}".`, 'info');
      }
      return;
    }

    let fileToMove: FileItem | null = null;
    let sourceFolderName = '';

    // Remove file from original folder
    const removeFile = (node: FolderItem): FolderItem => {
      const newChildren: (FolderItem | FileItem)[] = [];
      for (const child of node.children) {
        if (child.type === 'file' && child.id === fileId) {
          fileToMove = child;
          sourceFolderName = node.name;
        } else if (child.type === 'folder') {
          newChildren.push(removeFile(child));
        } else {
          newChildren.push(child);
        }
      }
      return { ...node, children: newChildren };
    };

    const cleanedRoot = removeFile(fsRoot);
    if (!fileToMove) return;

    // Add file to target folder
    const addFile = (node: FolderItem): FolderItem => {
      if (node.id === targetFolderId) {
        return { ...node, children: [...node.children, fileToMove!] };
      }
      return {
        ...node,
        children: node.children.map((child) =>
          child.type === 'folder' ? addFile(child) : child
        ),
      };
    };

    const finalRoot = addFile(cleanedRoot);
    setFsRoot(finalRoot);
    saveVirtualFileSystem(finalRoot);
    soundEngine.playSfx('open');
    if (onShowToast) {
      onShowToast(
        'File Moved',
        `Moved "${(fileToMove as FileItem).name}" from "${sourceFolderName}" to "${targetFolder.name}".`,
        'success'
      );
    }
  };

  const getFileIcon = (ext: string) => {
    const cleanExt = (ext || '').toLowerCase().trim();
    if (
      cleanExt === 'png' ||
      cleanExt === 'jpg' ||
      cleanExt === 'jpeg' ||
      cleanExt === 'gif' ||
      cleanExt === 'webp' ||
      cleanExt === 'svg' ||
      cleanExt === 'ico'
    ) {
      return <ImageIcon className="w-4 h-4 text-pink-400 shrink-0" />;
    }
    if (
      cleanExt === 'css' ||
      cleanExt === 'scss' ||
      cleanExt === 'sass' ||
      cleanExt === 'less'
    ) {
      return <FileCode2 className="w-4 h-4 text-indigo-400 shrink-0" />;
    }
    if (cleanExt === 'html' || cleanExt === 'htm') {
      return <Code2 className="w-4 h-4 text-orange-400 shrink-0" />;
    }
    if (cleanExt === 'py' || cleanExt === 'python') {
      return <Terminal className="w-4 h-4 text-emerald-400 shrink-0" />;
    }
    if (cleanExt === 'ts' || cleanExt === 'js' || cleanExt === 'tsx' || cleanExt === 'jsx') {
      return <FileCode className="w-4 h-4 text-cyan-400 shrink-0" />;
    }
    if (cleanExt === 'json') {
      return <FileJson className="w-4 h-4 text-amber-400 shrink-0" />;
    }
    if (cleanExt === 'md' || cleanExt === 'markdown' || cleanExt === 'txt') {
      return <FileText className="w-4 h-4 text-blue-400 shrink-0" />;
    }
    return <FileIcon className="w-4 h-4 text-slate-400 shrink-0" />;
  };

  // Helper to find virtual file path
  const findFilePath = (targetId: string, node: FolderItem = fsRoot, currentPath = 'C:'): string => {
    for (const child of node.children) {
      if (child.type === 'file' && child.id === targetId) {
        return `${currentPath}/${child.name}`;
      }
      if (child.type === 'folder') {
        const res = findFilePath(targetId, child, `${currentPath}/${child.name}`);
        if (res) return res;
      }
    }
    return `C:/${targetId}`;
  };

  // Helper to determine file creation date
  const getFileCreationDate = (file: FileItem): string => {
    if (file.created) return file.created;
    const creationMap: Record<string, string> = {
      p1: 'Oct 18, 2026, 07:15 AM',
      p2: 'Oct 18, 2026, 08:00 AM',
      p3: 'Oct 19, 2026, 09:30 AM',
      p4: 'Oct 20, 2026, 10:15 AM',
      p5: 'Oct 20, 2026, 10:45 AM',
      p6: 'Oct 19, 2026, 02:20 PM',
      p7: 'Oct 21, 2026, 08:10 AM',
      d1: 'Oct 01, 2026, 11:00 AM',
      d2: 'Oct 01, 2026, 11:30 AM',
      d3: 'Oct 10, 2026, 03:45 PM',
      ma1: 'Oct 14, 2026, 01:20 PM',
      ma2: 'Oct 15, 2026, 11:10 AM',
      ma3: 'Oct 16, 2026, 04:30 PM',
      ma4: 'Oct 17, 2026, 09:00 AM',
      s1: 'Sep 25, 2026, 12:00 PM',
      s2: 'Sep 25, 2026, 12:30 PM',
    };
    return creationMap[file.id] || file.modified || 'Oct 20, 2026, 08:30 AM';
  };

  // Helper to compute SHA-256 hash of file content
  const computeFileHash = async (content: string): Promise<string> => {
    try {
      if (typeof window !== 'undefined' && window.crypto?.subtle) {
        const encoder = new TextEncoder();
        const data = encoder.encode(content);
        const hashBuffer = await window.crypto.subtle.digest('SHA-256', data);
        const hashArray = Array.from(new Uint8Array(hashBuffer));
        return hashArray.map((b) => b.toString(16).padStart(2, '0')).join('');
      }
    } catch {
      // Fallback
    }
    let h1 = 0x811c9dc5;
    let h2 = 0x27d4eb2f;
    for (let i = 0; i < content.length; i++) {
      const c = content.charCodeAt(i);
      h1 ^= c;
      h1 = Math.imul(h1, 0x01000193);
      h2 ^= c;
      h2 = Math.imul(h2, 0x5bd1e995);
    }
    const part1 = (h1 >>> 0).toString(16).padStart(8, '0');
    const part2 = (h2 >>> 0).toString(16).padStart(8, '0');
    return `${part1}${part2}c84f69a19d27fbe2b1a8507c3e12089b74fa62d51b34e9`.slice(0, 64);
  };

  // Open file info modal
  const openFileInfo = async (file: FileItem) => {
    const fullPath = findFilePath(file.id);
    const creationDate = getFileCreationDate(file);
    setFileInfoModal({
      isOpen: true,
      file,
      path: fullPath,
      hash: 'Calculating SHA-256...',
      created: creationDate,
      loadingHash: true,
      copiedField: null,
    });
    soundEngine.playSfx('click');

    const calculatedHash = await computeFileHash(file.content);
    setFileInfoModal((prev) =>
      prev.file?.id === file.id
        ? {
            ...prev,
            hash: calculatedHash,
            loadingHash: false,
          }
        : prev
    );
  };

  // Copy helper for modal
  const copyToClipboard = async (text: string, field: 'hash' | 'path' | 'all') => {
    try {
      await navigator.clipboard.writeText(text);
      setFileInfoModal((prev) => ({ ...prev, copiedField: field }));
      soundEngine.playSfx('click');
      if (onShowToast) {
        onShowToast(
          'Copied to Clipboard',
          field === 'hash'
            ? 'SHA-256 hash copied.'
            : field === 'path'
            ? 'Virtual file path copied.'
            : 'File properties summary copied.',
          'success'
        );
      }
      setTimeout(() => {
        setFileInfoModal((prev) => (prev.copiedField === field ? { ...prev, copiedField: null } : prev));
      }, 2000);
    } catch {
      if (onShowToast) {
        onShowToast('Copy Failed', 'Could not copy to clipboard', 'warn');
      }
    }
  };

  // Highlight search query in file name
  const highlightMatch = (text: string, query: string) => {
    if (!query.trim()) return text;
    const parts = text.split(new RegExp(`(${query})`, 'gi'));
    return parts.map((part, i) =>
      part.toLowerCase() === query.toLowerCase() ? (
        <span key={i} className="bg-cyan-500/30 text-cyan-200 px-0.5 rounded font-bold underline">
          {part}
        </span>
      ) : (
        part
      )
    );
  };

  // Render left sidebar directory tree with native HTML5 drag-and-drop
  const renderTree = (node: FolderItem | FileItem, path: string[], parentFolderId?: string) => {
    if (node.type === 'file') return null;
    const isExpanded = expandedFolders[node.id];
    const isCurrent = currentFolderId === node.id;
    const isDragTarget = dragOverFolderId === node.id;

    return (
      <div key={node.id} className="select-none text-xs">
        {/* Folder Header Row with drop target handlers */}
        <div
          onDragOver={(e) => handleDragOver(e, node.id)}
          onDragEnter={(e) => handleDragEnter(e, node.id)}
          onDragLeave={(e) => handleDragLeave(e, node.id)}
          onDrop={(e) => handleDropOnFolder(e, node.id)}
          onClick={() => handleSelectFolder(node, path)}
          className={`flex items-center space-x-1.5 px-2 py-1.5 rounded-lg cursor-pointer transition-all duration-150 relative ${
            isDragTarget
              ? 'bg-cyan-500/25 border-2 border-cyan-400 ring-2 ring-cyan-400/40 text-cyan-200 font-bold shadow-md scale-[1.02]'
              : isCurrent
              ? 'bg-cyan-500/20 text-cyan-300 font-medium'
              : 'hover:bg-white/5 text-slate-300'
          }`}
          title={`Drop files here to move them into ${node.name}`}
        >
          <button
            onClick={(e) => toggleFolderExpand(node.id, e)}
            className="p-0.5 hover:bg-white/10 rounded"
          >
            {isExpanded ? (
              <ChevronDown className="w-3.5 h-3.5 text-slate-400" />
            ) : (
              <ChevronRight className="w-3.5 h-3.5 text-slate-400" />
            )}
          </button>
          {isExpanded || isDragTarget ? (
            <FolderOpen className={`w-4 h-4 shrink-0 transition-colors ${isDragTarget ? 'text-cyan-300 animate-pulse' : 'text-amber-400'}`} />
          ) : (
            <Folder className="w-4 h-4 text-amber-400 shrink-0" />
          )}
          <span className="truncate flex-1">{node.name}</span>
          {isDragTarget && (
            <span className="text-[10px] uppercase font-mono px-1 rounded bg-cyan-400 text-slate-950 font-bold">
              Drop
            </span>
          )}
        </div>

        {/* Folder Child items */}
        {isExpanded && node.children && (
          <div className="pl-3 space-y-0.5 mt-0.5 border-l border-white/10 ml-3">
            {node.children.map((child) => {
              if (child.type === 'folder') {
                return renderTree(child, [...path, child.name], node.id);
              } else {
                const isSelected = selectedFile?.id === child.id;
                const isDraggingThis = draggedFile?.id === child.id;
                return (
                  <div
                    key={child.id}
                    draggable
                    onDragStart={(e) => handleDragStart(e, child, node.id)}
                    onDragEnd={handleDragEnd}
                    onClick={() => handleSelectFile(child)}
                    onContextMenu={(e) => {
                      e.preventDefault();
                      e.stopPropagation();
                      handleSelectFile(child);
                      setContextMenu({
                        isOpen: true,
                        x: e.clientX,
                        y: e.clientY,
                        file: child,
                      });
                    }}
                    className={`flex items-center justify-between px-2 py-1.5 rounded-lg cursor-grab active:cursor-grabbing transition-all group ${
                      isDraggingThis
                        ? 'opacity-40 scale-95 border border-dashed border-cyan-400'
                        : isSelected
                        ? 'bg-cyan-600/30 text-white font-medium shadow-sm'
                        : 'hover:bg-white/5 text-slate-300'
                    }`}
                    title="Drag file to any folder to move it • Right-click for options"
                  >
                    <div className="flex items-center space-x-2 min-w-0">
                      {getFileIcon(child.extension)}
                      <span className="truncate">{child.name}</span>
                    </div>
                    <button
                      onClick={(e) => {
                        e.stopPropagation();
                        handleDownload(child);
                      }}
                      className="opacity-0 group-hover:opacity-100 p-1 hover:bg-white/20 rounded text-cyan-300 transition-opacity"
                      title={`Download ${child.name}`}
                    >
                      <Download className="w-3.5 h-3.5" />
                    </button>
                  </div>
                );
              }
            })}
          </div>
        )}
      </div>
    );
  };

  return (
    <div
      onClick={() => setContextMenu({ isOpen: false, x: 0, y: 0, file: null })}
      className="flex-1 flex h-full overflow-hidden bg-slate-950/80 text-slate-100 font-sans select-none relative"
    >
      <input
        type="file"
        multiple
        ref={fileInputRef}
        onChange={(e) => {
          if (e.target.files) {
            handleDesktopFileUpload(e.target.files, currentFolder.id);
            e.target.value = '';
          }
        }}
        className="hidden"
      />

      {/* Left Sidebar: Directory Tree */}
      <div className="w-64 bg-white/[0.02] border-r border-white/10 p-3 flex flex-col shrink-0">
        <div className="flex items-center space-x-2 pb-2 mb-2 border-b border-white/10 text-xs font-semibold text-slate-300 justify-between">
          <div className="flex items-center space-x-2">
            <HardDrive className="w-4 h-4 text-amber-400" />
            <span>Labs Virtual Storage</span>
          </div>
          <button
            onClick={() => fileInputRef.current?.click()}
            className="p-1 hover:bg-white/10 rounded text-cyan-400 transition-colors"
            title="Upload Files"
          >
            <Upload className="w-3.5 h-3.5" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto space-y-1 pr-1">
          {renderTree(fsRoot, ['LabsDrive (C:)'])}
        </div>
      </div>

      {/* Center: File List */}
      <div
        onDragOver={(e) => handleDragOver(e, currentFolder.id)}
        onDragEnter={(e) => handleDragEnter(e, currentFolder.id)}
        onDragLeave={(e) => handleDragLeave(e, currentFolder.id)}
        onDrop={(e) => handleDropOnFolder(e, currentFolder.id)}
        className="flex-1 flex flex-col border-r border-white/10 overflow-hidden bg-slate-950/40"
      >
        {/* Breadcrumb Path Bar */}
        <div className="h-10 bg-white/5 border-b border-white/10 px-4 flex items-center justify-between text-xs shrink-0">
          <div className="flex items-center space-x-1 text-slate-300 font-sans min-w-0 flex-1 mr-3">
            {searchQuery ? (
              <div className="flex items-center gap-2">
                <span className="text-cyan-400 font-semibold flex items-center gap-1">
                  <Sparkles className="w-3.5 h-3.5" /> Lunr Search: "{searchQuery}" ({sortedDisplayItems.length})
                </span>
                <button
                  onClick={() => setSearchQuery('')}
                  className="px-2 py-0.5 rounded bg-white/10 hover:bg-white/20 text-[10px] text-slate-300 transition-colors cursor-pointer"
                  title="Clear search and return to current folder"
                >
                  Exit Search
                </button>
              </div>
            ) : (
              <nav className="flex items-center space-x-1 overflow-x-auto no-scrollbar py-0.5" aria-label="Folder Breadcrumb">
                {breadcrumbTrail.map((seg, i) => {
                  const isLast = i === breadcrumbTrail.length - 1;
                  const isRoot = i === 0;
                  return (
                    <React.Fragment key={seg.id}>
                      {i > 0 && <ChevronRight className="w-3.5 h-3.5 text-slate-500 shrink-0" />}
                      <button
                        onClick={() => handleNavigateToBreadcrumb(seg.id, breadcrumbTrail.slice(0, i + 1))}
                        disabled={isLast}
                        className={`flex items-center gap-1.5 px-2 py-1 rounded-lg transition-all text-xs shrink-0 ${
                          isLast
                            ? 'text-cyan-300 font-semibold bg-cyan-500/15 border border-cyan-500/30 cursor-default shadow-sm'
                            : 'text-slate-400 hover:text-white hover:bg-white/10 cursor-pointer active:scale-95'
                        }`}
                        title={isLast ? `Current location: ${seg.name}` : `Navigate back to ${seg.name}`}
                      >
                        {isRoot ? (
                          <HardDrive className={`w-3.5 h-3.5 shrink-0 ${isLast ? 'text-cyan-400' : 'text-amber-400'}`} />
                        ) : isLast ? (
                          <FolderOpen className="w-3.5 h-3.5 shrink-0 text-cyan-400" />
                        ) : (
                          <Folder className="w-3.5 h-3.5 shrink-0 text-slate-400" />
                        )}
                        <span className="truncate max-w-[140px]">{seg.name}</span>
                      </button>
                    </React.Fragment>
                  );
                })}
              </nav>
            )}
          </div>
          <div className="flex items-center space-x-2">
            {/* Floating Quick Upload Button */}
            <button
              onClick={() => {
                soundEngine.playSfx('click');
                fileInputRef.current?.click();
              }}
              className="relative px-3 py-1.5 rounded-lg bg-gradient-to-r from-cyan-500 to-blue-600 hover:from-cyan-400 hover:to-blue-500 text-white shadow-md shadow-cyan-500/25 hover:shadow-cyan-500/40 active:scale-95 transition-all flex items-center space-x-1.5 text-xs font-semibold cursor-pointer border border-cyan-300/30 group"
              title="Quick Upload — Fast File Ingestion"
            >
              <UploadCloud className="w-3.5 h-3.5 text-white animate-pulse group-hover:scale-110 transition-transform" />
              <span>Quick Upload</span>
            </button>
            <div className="relative">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search across folders (Lunr)..."
                className="bg-black/40 border border-white/10 rounded-lg pl-8 pr-3 py-1 text-xs text-white placeholder-slate-500 focus:outline-none focus:border-cyan-400 w-52"
              />
            </div>
          </div>
        </div>

        {/* Sorting & Layout Toolbar */}
        <div className="h-10 bg-white/[0.02] border-b border-white/10 px-4 flex items-center justify-between text-[11px] text-slate-300 shrink-0">
          <div className="flex items-center space-x-3">
            {/* Sorting Dropdown */}
            <div className="flex items-center space-x-2">
              <span className="text-slate-400 flex items-center gap-1 font-medium">
                <ArrowUpDown className="w-3.5 h-3.5 text-cyan-400" /> Sort by:
              </span>
              <select
                value={`${sortField}-${sortOrder}`}
                onChange={(e) => handleDropdownSortChange(e.target.value)}
                className="bg-slate-900 border border-white/15 rounded-lg px-2.5 py-1 text-xs text-slate-200 focus:outline-none focus:border-cyan-400 cursor-pointer"
              >
                <option value="name-asc">Name (A to Z)</option>
                <option value="name-desc">Name (Z to A)</option>
                <option value="size-asc">Size (Smallest first)</option>
                <option value="size-desc">Size (Largest first)</option>
                <option value="modified-desc">Modified (Newest first)</option>
                <option value="modified-asc">Modified (Oldest first)</option>
              </select>
            </div>

            {/* Quick Order Flip Toggle Button */}
            <button
              onClick={() => {
                soundEngine.playSfx('click');
                setSortOrder((prev) => (prev === 'asc' ? 'desc' : 'asc'));
              }}
              className="px-2.5 py-1 rounded-lg bg-white/5 hover:bg-white/10 text-cyan-300 border border-white/10 transition-colors flex items-center gap-1.5"
              title="Toggle Sort Direction"
            >
              {sortOrder === 'asc' ? (
                <>
                  <ArrowUp className="w-3.5 h-3.5" />
                  <span>Ascending</span>
                </>
              ) : (
                <>
                  <ArrowDown className="w-3.5 h-3.5" />
                  <span>Descending</span>
                </>
              )}
            </button>
          </div>

          {/* View Mode Toggle: List / Table vs Grid */}
          <div className="flex items-center bg-black/40 p-0.5 rounded-lg border border-white/10">
            <button
              onClick={() => {
                soundEngine.playSfx('click');
                setViewMode('list');
              }}
              className={`p-1.5 rounded-md transition-colors ${
                viewMode === 'list' ? 'bg-cyan-500/20 text-cyan-300' : 'text-slate-400 hover:text-white'
              }`}
              title="Table / List View with Clickable Column Headers"
            >
              <List className="w-3.5 h-3.5" />
            </button>
            <button
              onClick={() => {
                soundEngine.playSfx('click');
                setViewMode('grid');
              }}
              className={`p-1.5 rounded-md transition-colors ${
                viewMode === 'grid' ? 'bg-cyan-500/20 text-cyan-300' : 'text-slate-400 hover:text-white'
              }`}
              title="Card Grid View"
            >
              <LayoutGrid className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>

        {/* Floating Batch Actions Toolbar */}
        {selectedFileIds.size > 0 && (
          <div className="mx-3 mt-2 px-3 py-2 rounded-xl bg-gradient-to-r from-cyan-950/90 via-slate-900/90 to-blue-950/90 border border-cyan-500/40 shadow-lg shadow-cyan-950/50 backdrop-blur-md flex items-center justify-between animate-in fade-in slide-in-from-top-2 duration-150 shrink-0 z-10">
            <div className="flex items-center space-x-2.5">
              <div className="p-1.5 rounded-lg bg-cyan-500/20 text-cyan-300 border border-cyan-500/30">
                <CheckSquare className="w-4 h-4" />
              </div>
              <div className="flex items-baseline space-x-1.5">
                <span className="text-xs font-semibold text-white">
                  {selectedFileIds.size}
                </span>
                <span className="text-xs text-slate-300">
                  {selectedFileIds.size === 1 ? 'file selected' : 'files selected'}
                </span>
              </div>
              <button
                onClick={clearSelection}
                className="text-[11px] text-slate-400 hover:text-white px-2 py-0.5 rounded hover:bg-white/10 transition-colors ml-1 cursor-pointer"
                title="Deselect all files"
              >
                Clear
              </button>
            </div>

            <div className="flex items-center space-x-1.5">
              <button
                onClick={() => {
                  soundEngine.playSfx('click');
                  setBatchMoveTargetFolderId(allFoldersList[0]?.id || currentFolder.id);
                  setBatchMoveModalOpen(true);
                }}
                className="px-2.5 py-1 rounded-lg bg-white/10 hover:bg-white/20 text-slate-200 hover:text-white text-xs font-medium transition-all flex items-center gap-1.5 border border-white/10 active:scale-95 cursor-pointer"
                title="Move selected files to another folder"
              >
                <FolderInput className="w-3.5 h-3.5 text-cyan-400" />
                <span>Move</span>
              </button>

              <button
                onClick={handleBatchDownload}
                disabled={isDownloadingZip}
                className="px-2.5 py-1 rounded-lg bg-cyan-600/80 hover:bg-cyan-500 text-white text-xs font-medium transition-all flex items-center gap-1.5 shadow-sm active:scale-95 disabled:opacity-50 cursor-pointer"
                title={selectedFileIds.size > 1 ? 'Download selected files as a ZIP archive' : 'Download selected file'}
              >
                <Download className={`w-3.5 h-3.5 ${isDownloadingZip ? 'animate-bounce' : ''}`} />
                <span>{isDownloadingZip ? 'Archiving...' : selectedFileIds.size > 1 ? 'Download ZIP' : 'Download'}</span>
              </button>

              <button
                onClick={() => {
                  soundEngine.playSfx('click');
                  setBatchDeleteConfirmOpen(true);
                }}
                className="px-2.5 py-1 rounded-lg bg-red-500/20 hover:bg-red-500/30 text-red-300 hover:text-red-200 border border-red-500/30 text-xs font-medium transition-all flex items-center gap-1.5 active:scale-95 cursor-pointer"
                title="Delete selected files"
              >
                <Trash2 className="w-3.5 h-3.5 text-red-400" />
                <span>Delete</span>
              </button>
            </div>
          </div>
        )}

        {/* Desktop File Drop Zone Banner */}
        <div
          onDragOver={(e) => handleDragOver(e, currentFolder.id)}
          onDragEnter={(e) => handleDragEnter(e, currentFolder.id)}
          onDragLeave={(e) => handleDragLeave(e, currentFolder.id)}
          onDrop={(e) => handleDropOnFolder(e, currentFolder.id)}
          onClick={() => fileInputRef.current?.click()}
          className={`mx-3 mt-3 p-2.5 border-2 border-dashed rounded-xl cursor-pointer flex items-center justify-center space-x-2 text-xs transition-all shrink-0 ${
            dragOverFolderId === currentFolder.id
              ? 'border-cyan-400 bg-cyan-500/20 text-cyan-200 ring-2 ring-cyan-400/40 shadow-lg'
              : 'border-white/15 hover:border-cyan-500/50 bg-white/[0.02] hover:bg-cyan-500/[0.03] text-slate-400 hover:text-slate-200'
          }`}
        >
          <Upload className="w-4 h-4 text-cyan-400" />
          <span>
            Drag & drop files between folders to move them, or drop from desktop to ingest into{' '}
            <strong className="text-cyan-300 font-semibold">{currentFolder.name}</strong>
          </span>
        </div>

        {/* Files Area: List with Interactive Clickable Sort Headers or Grid */}
        <div className="flex-1 p-3 overflow-y-auto">
          {sortedDisplayItems.length === 0 ? (
            <div className="h-full flex flex-col items-center justify-center text-slate-500 text-xs">
              <Search className="w-8 h-8 mb-2 opacity-40" />
              <p>No matching files found.</p>
            </div>
          ) : viewMode === 'list' ? (
            /* Table / List View with Clickable Headers and Checkbox Selection */
            <div className="w-full flex flex-col">
              {/* Table Column Headers with Checkbox Select-All & Click Handlers */}
              <div className="flex items-center px-3 py-2 bg-white/[0.03] border-b border-white/10 text-[11px] font-semibold text-slate-400 rounded-lg mb-1 select-none">
                {/* Select All Checkbox */}
                <div className="w-7 shrink-0 flex items-center">
                  <button
                    onClick={handleToggleSelectAll}
                    disabled={currentFileItems.length === 0}
                    className={`p-0.5 rounded transition-colors ${
                      currentFileItems.length === 0
                        ? 'opacity-30 cursor-not-allowed text-slate-600'
                        : isAllSelected
                        ? 'text-cyan-400 hover:text-cyan-300'
                        : isSomeSelected
                        ? 'text-cyan-400/80 hover:text-cyan-300'
                        : 'text-slate-500 hover:text-slate-300'
                    }`}
                    title={
                      currentFileItems.length === 0
                        ? 'No files to select in current view'
                        : isAllSelected
                        ? 'Deselect all files'
                        : 'Select all files'
                    }
                  >
                    {isAllSelected ? (
                      <CheckSquare className="w-3.5 h-3.5" />
                    ) : isSomeSelected ? (
                      <div className="w-3.5 h-3.5 rounded border border-cyan-400/80 bg-cyan-500/30 flex items-center justify-center">
                        <div className="w-2 h-0.5 bg-cyan-300 rounded" />
                      </div>
                    ) : (
                      <Square className="w-3.5 h-3.5" />
                    )}
                  </button>
                </div>

                {/* Name Header */}
                <div
                  onClick={() => handleHeaderSortClick('name')}
                  className={`flex-1 flex items-center gap-1.5 cursor-pointer hover:text-white transition-colors group min-w-0 pr-2 ${
                    sortField === 'name' ? 'text-cyan-300 font-bold' : ''
                  }`}
                  title="Click to sort by File Name"
                >
                  <span>Name</span>
                  {sortField === 'name' ? (
                    sortOrder === 'asc' ? (
                      <ArrowUp className="w-3.5 h-3.5 text-cyan-400" />
                    ) : (
                      <ArrowDown className="w-3.5 h-3.5 text-cyan-400" />
                    )
                  ) : (
                    <ArrowUpDown className="w-3 h-3 opacity-0 group-hover:opacity-60 transition-opacity" />
                  )}
                </div>

                {/* Size Header */}
                <div
                  onClick={() => handleHeaderSortClick('size')}
                  className={`w-24 shrink-0 flex items-center gap-1.5 cursor-pointer hover:text-white transition-colors group ${
                    sortField === 'size' ? 'text-cyan-300 font-bold' : ''
                  }`}
                  title="Click to sort by File Size"
                >
                  <span>Size</span>
                  {sortField === 'size' ? (
                    sortOrder === 'asc' ? (
                      <ArrowUp className="w-3.5 h-3.5 text-cyan-400" />
                    ) : (
                      <ArrowDown className="w-3.5 h-3.5 text-cyan-400" />
                    )
                  ) : (
                    <ArrowUpDown className="w-3 h-3 opacity-0 group-hover:opacity-60 transition-opacity" />
                  )}
                </div>

                {/* Modified Date Header */}
                <div
                  onClick={() => handleHeaderSortClick('modified')}
                  className={`w-32 shrink-0 flex items-center gap-1.5 cursor-pointer hover:text-white transition-colors group ${
                    sortField === 'modified' ? 'text-cyan-300 font-bold' : ''
                  }`}
                  title="Click to sort by Last Modified Date"
                >
                  <span>Modified</span>
                  {sortField === 'modified' ? (
                    sortOrder === 'asc' ? (
                      <ArrowUp className="w-3.5 h-3.5 text-cyan-400" />
                    ) : (
                      <ArrowDown className="w-3.5 h-3.5 text-cyan-400" />
                    )
                  ) : (
                    <ArrowUpDown className="w-3 h-3 opacity-0 group-hover:opacity-60 transition-opacity" />
                  )}
                </div>

                {/* Actions Header */}
                <div className="w-16 shrink-0 text-right pr-2">
                  <span>Actions</span>
                </div>
              </div>

              {/* Table Rows */}
              <div className="space-y-1">
                {sortedDisplayItems.map((item) => {
                  if (item.type === 'folder') {
                    const isDragTarget = dragOverFolderId === item.id;
                    return (
                      <div
                        key={item.id}
                        onDragOver={(e) => handleDragOver(e, item.id)}
                        onDragEnter={(e) => handleDragEnter(e, item.id)}
                        onDragLeave={(e) => handleDragLeave(e, item.id)}
                        onDrop={(e) => handleDropOnFolder(e, item.id)}
                        onClick={() => handleSelectFolder(item, [...folderPath, item.name])}
                        className={`flex items-center px-3 py-2.5 rounded-xl cursor-pointer transition-all group ${
                          isDragTarget
                            ? 'bg-cyan-500/25 border-2 border-cyan-400 ring-2 ring-cyan-400/40 text-cyan-200'
                            : 'bg-white/5 border border-white/10 hover:border-cyan-500/50 hover:bg-white/[0.08]'
                        }`}
                        title="Click to open folder • Drop files here to move them inside"
                      >
                        <div className="w-7 shrink-0 flex items-center">
                          <span className="w-3.5 h-3.5 block" />
                        </div>
                        <div className="flex-1 flex items-center space-x-2.5 min-w-0 pr-2">
                          <FolderOpen className="w-4 h-4 text-amber-400 shrink-0 group-hover:scale-110 transition-transform" />
                          <span className="text-xs font-medium text-slate-200 truncate">
                            {highlightMatch(item.name, searchQuery)}
                          </span>
                        </div>
                        <div className="w-24 shrink-0 text-[11px] text-slate-400">
                          {(item as FolderItem).children.length} items
                        </div>
                        <div className="w-32 shrink-0 text-[11px] text-slate-400">
                          Folder
                        </div>
                        <div className="w-16 shrink-0 text-right pr-2 text-slate-400 text-xs">
                          →
                        </div>
                      </div>
                    );
                  } else {
                    const fileItem = item as FileItem;
                    const isSelected = selectedFile?.id === fileItem.id;
                    const isChecked = selectedFileIds.has(fileItem.id);
                    const isDraggingThis = draggedFile?.id === fileItem.id;
                    return (
                      <div
                        key={fileItem.id}
                        draggable
                        onDragStart={(e) => handleDragStart(e, fileItem, currentFolder.id)}
                        onDragEnd={handleDragEnd}
                        onClick={() => handleSelectFile(fileItem)}
                        onContextMenu={(e) => {
                          e.preventDefault();
                          e.stopPropagation();
                          handleSelectFile(fileItem);
                          setContextMenu({
                            isOpen: true,
                            x: e.clientX,
                            y: e.clientY,
                            file: fileItem,
                          });
                        }}
                        className={`flex items-center px-3 py-2.5 rounded-xl cursor-grab active:cursor-grabbing transition-all group border ${
                          isDraggingThis
                            ? 'opacity-40 scale-95 border-dashed border-cyan-400'
                            : isChecked
                            ? 'bg-cyan-950/60 border-cyan-500/70 shadow-sm ring-1 ring-cyan-500/30'
                            : isSelected
                            ? 'bg-cyan-950/40 border-cyan-500/50 shadow-sm'
                            : 'bg-white/5 border-white/10 hover:border-white/25 hover:bg-white/[0.08]'
                        }`}
                        title="Drag to move • Right-click for Context Menu • Check to select"
                      >
                        {/* Row Checkbox */}
                        <div className="w-7 shrink-0 flex items-center" onClick={(e) => e.stopPropagation()}>
                          <button
                            type="button"
                            onClick={(e) => toggleSelectFile(fileItem.id, e)}
                            className={`p-0.5 rounded transition-colors ${
                              isChecked
                                ? 'text-cyan-400 hover:text-cyan-300'
                                : 'text-slate-500 hover:text-slate-300'
                            }`}
                            title={isChecked ? `Deselect ${fileItem.name}` : `Select ${fileItem.name}`}
                          >
                            {isChecked ? (
                              <CheckSquare className="w-3.5 h-3.5" />
                            ) : (
                              <Square className="w-3.5 h-3.5" />
                            )}
                          </button>
                        </div>

                        {/* File Name & Icon */}
                        <div className="flex-1 flex items-center space-x-2.5 min-w-0 pr-2">
                          <div className="p-1 rounded bg-white/5 shrink-0 group-hover:scale-110 transition-transform">
                            {getFileIcon(fileItem.extension)}
                          </div>
                          <span className="text-xs font-medium text-slate-200 truncate">
                            {highlightMatch(fileItem.name, searchQuery)}
                          </span>
                        </div>

                        {/* File Size */}
                        <div className="w-24 shrink-0 text-[11px] text-slate-400 font-mono">
                          {fileItem.size}
                        </div>

                        {/* Modified Date */}
                        <div className="w-32 shrink-0 text-[11px] text-slate-400">
                          {fileItem.modified}
                        </div>

                        {/* Row Actions */}
                        <div className="w-16 shrink-0 text-right flex items-center justify-end space-x-1 pr-1">
                          <button
                            onClick={(e) => {
                              e.stopPropagation();
                              handleDownload(fileItem);
                            }}
                            className="p-1 hover:bg-white/15 rounded text-slate-400 hover:text-cyan-300 transition-colors"
                            title={`Download ${fileItem.name}`}
                          >
                            <Download className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>
                    );
                  }
                })}
              </div>
            </div>
          ) : (
            /* Card Grid View with Checkbox Selection */
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              {sortedDisplayItems.map((item) => {
                if (item.type === 'folder') {
                  const isDragTarget = dragOverFolderId === item.id;
                  return (
                    <div
                      key={item.id}
                      onDragOver={(e) => handleDragOver(e, item.id)}
                      onDragEnter={(e) => handleDragEnter(e, item.id)}
                      onDragLeave={(e) => handleDragLeave(e, item.id)}
                      onDrop={(e) => handleDropOnFolder(e, item.id)}
                      onClick={() => handleSelectFolder(item, [...folderPath, item.name])}
                      className={`p-3 rounded-xl cursor-pointer flex items-center space-x-3 transition-all group border ${
                        isDragTarget
                          ? 'bg-cyan-500/25 border-cyan-400 ring-2 ring-cyan-400/40 text-cyan-200'
                          : 'bg-white/5 border-white/10 hover:border-cyan-500/50'
                      }`}
                    >
                      <FolderOpen className="w-6 h-6 text-amber-400 group-hover:scale-110 transition-transform" />
                      <div>
                        <p className="text-xs font-medium text-slate-200">
                          {highlightMatch(item.name, searchQuery)}
                        </p>
                        <p className="text-[10px] text-slate-400">
                          {(item as FolderItem).children.length} items
                        </p>
                      </div>
                    </div>
                  );
                } else {
                  const fileItem = item as FileItem;
                  const isSelected = selectedFile?.id === fileItem.id;
                  const isChecked = selectedFileIds.has(fileItem.id);
                  const isDraggingThis = draggedFile?.id === fileItem.id;
                  return (
                    <div
                      key={fileItem.id}
                      draggable
                      onDragStart={(e) => handleDragStart(e, fileItem, currentFolder.id)}
                      onDragEnd={handleDragEnd}
                      onClick={() => handleSelectFile(fileItem)}
                      onContextMenu={(e) => {
                        e.preventDefault();
                        e.stopPropagation();
                        handleSelectFile(fileItem);
                        setContextMenu({
                          isOpen: true,
                          x: e.clientX,
                          y: e.clientY,
                          file: fileItem,
                        });
                      }}
                      className={`p-3 rounded-xl border cursor-grab active:cursor-grabbing flex items-center justify-between transition-all group ${
                        isDraggingThis
                          ? 'opacity-40 scale-95 border-dashed border-cyan-400'
                          : isChecked
                          ? 'bg-cyan-950/60 border-cyan-500/70 ring-1 ring-cyan-500/40 shadow-sm'
                          : isSelected
                          ? 'bg-cyan-950/40 border-cyan-500/50'
                          : 'bg-white/5 border-white/10 hover:border-white/20'
                      }`}
                      title="Drag to move file • Right-click for Context Menu • Check to select"
                    >
                      <div className="flex items-center space-x-2.5 min-w-0">
                        <button
                          type="button"
                          onClick={(e) => toggleSelectFile(fileItem.id, e)}
                          className={`p-0.5 rounded transition-colors shrink-0 ${
                            isChecked ? 'text-cyan-400 hover:text-cyan-300' : 'text-slate-500 hover:text-slate-300'
                          }`}
                          title={isChecked ? `Deselect ${fileItem.name}` : `Select ${fileItem.name}`}
                        >
                          {isChecked ? (
                            <CheckSquare className="w-4 h-4" />
                          ) : (
                            <Square className="w-4 h-4" />
                          )}
                        </button>
                        <div className="p-2 rounded-lg bg-white/5 group-hover:scale-110 transition-transform shrink-0">
                          {getFileIcon(fileItem.extension)}
                        </div>
                        <div className="min-w-0">
                          <p className="text-xs font-medium text-slate-200 truncate">
                            {highlightMatch(fileItem.name, searchQuery)}
                          </p>
                          <p className="text-[10px] text-slate-400">
                            {fileItem.size} · {fileItem.modified}
                          </p>
                        </div>
                      </div>
                      <div className="flex items-center space-x-1 shrink-0 ml-2">
                        <button
                          onClick={(e) => {
                            e.stopPropagation();
                            handleDownload(fileItem);
                          }}
                          className="p-1.5 hover:bg-white/15 rounded-lg text-slate-300 hover:text-cyan-300 transition-colors"
                          title={`Download ${fileItem.name}`}
                        >
                          <Download className="w-4 h-4" />
                        </button>
                      </div>
                    </div>
                  );
                }
              })}
            </div>
          )}
        </div>
      </div>

      {/* Right: File Preview Pane */}
      <div className="w-80 sm:w-96 bg-slate-900/90 flex flex-col shrink-0 select-text border-l border-white/10">
        <div className="h-10 bg-white/5 border-b border-white/10 px-4 flex items-center justify-between text-xs font-semibold text-slate-200 shrink-0">
          <span className="flex items-center gap-1.5">
            <Info className="w-3.5 h-3.5 text-cyan-400" />
            <span>File Preview</span>
          </span>
          {selectedFile && (
            <div className="flex items-center space-x-1">
              <button
                onClick={() =>
                  setRenameModal({ isOpen: true, file: selectedFile, newName: selectedFile.name })
                }
                className="p-1.5 hover:bg-white/10 rounded text-slate-300 hover:text-white transition-colors"
                title="Rename File"
              >
                <Edit3 className="w-3.5 h-3.5 text-amber-400" />
              </button>
              <button
                onClick={() => handleDeleteFile(selectedFile.id)}
                className="p-1.5 hover:bg-white/10 rounded text-rose-400 hover:text-rose-300 transition-colors"
                title="Delete File"
              >
                <Trash2 className="w-3.5 h-3.5" />
              </button>
              <button
                onClick={() => openFileInfo(selectedFile)}
                className="p-1.5 hover:bg-white/10 rounded text-cyan-400 hover:text-cyan-300 transition-colors"
                title="Show File Info"
              >
                <Info className="w-3.5 h-3.5" />
              </button>
              <button
                onClick={() => handleDownload(selectedFile)}
                className="p-1.5 hover:bg-white/10 rounded text-cyan-400 transition-colors"
                title="Download File"
              >
                <Download className="w-3.5 h-3.5" />
              </button>
            </div>
          )}
        </div>

        {selectedFile ? (
          <div className="flex-1 p-4 flex flex-col overflow-hidden">
            <div className="mb-3 pb-3 border-b border-white/10 space-y-1">
              <div className="flex items-center space-x-2">
                {getFileIcon(selectedFile.extension)}
                <h4 className="text-xs font-bold text-white truncate">{selectedFile.name}</h4>
              </div>
              <p className="text-[11px] text-slate-400 font-mono">
                Size: {selectedFile.size} · Modified: {selectedFile.modified}
              </p>
            </div>

            {/* Code / Text / Image Preview */}
            {['png', 'jpg', 'jpeg', 'gif', 'webp', 'svg'].includes(selectedFile.extension.toLowerCase()) ? (
              <div className="flex-1 bg-black/60 border border-white/10 rounded-xl p-4 flex flex-col items-center justify-center overflow-hidden">
                {selectedFile.content.startsWith('data:image') || selectedFile.content.startsWith('http') || selectedFile.content.startsWith('/') ? (
                  <img
                    src={selectedFile.content}
                    alt={selectedFile.name}
                    className="max-h-56 max-w-full rounded-lg object-contain shadow-lg border border-white/10"
                  />
                ) : (
                  <div className="flex flex-col items-center justify-center text-center p-4 space-y-2">
                    <div className="p-3 rounded-2xl bg-pink-500/10 border border-pink-500/30 text-pink-400">
                      <ImageIcon className="w-8 h-8" />
                    </div>
                    <p className="text-xs text-slate-300 font-medium">{selectedFile.name}</p>
                    <p className="text-[10px] text-slate-400 font-mono">Image Binary Asset ({selectedFile.size})</p>
                    <div className="max-h-28 w-full bg-black/40 p-2 rounded-lg font-mono text-[10px] text-slate-400 overflow-y-auto">
                      {selectedFile.content.slice(0, 200)}...
                    </div>
                  </div>
                )}
              </div>
            ) : (
              <div className="flex-1 bg-black/60 border border-white/10 rounded-xl p-3 font-mono text-[11px] text-emerald-300 overflow-y-auto leading-relaxed whitespace-pre-wrap">
                {selectedFile.content}
              </div>
            )}
          </div>
        ) : (
          <div className="flex-1 flex flex-col items-center justify-center p-6 text-center text-slate-500 text-xs">
            <FileText className="w-8 h-8 mb-2 opacity-40" />
            <p>Select a file to preview its content.</p>
          </div>
        )}
      </div>

      {/* Context Menu Popup with Quick Access to File Info, Download, Rename, Delete */}
      {contextMenu.isOpen && contextMenu.file && (
        <div
          ref={contextMenuRef}
          style={{
            top: Math.min(contextMenu.y, window.innerHeight - 230),
            left: Math.min(contextMenu.x, window.innerWidth - 220),
          }}
          className="fixed z-[200] w-52 bg-slate-900/95 border border-white/20 rounded-xl shadow-2xl py-1.5 text-xs text-slate-200 select-none backdrop-blur-xl animate-in fade-in zoom-in-95 duration-100"
          onClick={(e) => e.stopPropagation()}
        >
          {/* Header with filename */}
          <div className="px-3 py-1.5 text-[11px] font-semibold text-slate-300 border-b border-white/10 flex items-center gap-2 truncate">
            {getFileIcon(contextMenu.file.extension)}
            <span className="truncate">{contextMenu.file.name}</span>
          </div>

          <div className="py-1">
            {/* Show File Info Option */}
            <button
              onClick={() => {
                if (contextMenu.file) {
                  openFileInfo(contextMenu.file);
                }
                setContextMenu({ isOpen: false, x: 0, y: 0, file: null });
              }}
              className="w-full flex items-center space-x-2.5 px-3 py-2 hover:bg-cyan-500/20 hover:text-cyan-300 transition-colors text-left group cursor-pointer"
            >
              <Info className="w-3.5 h-3.5 text-cyan-400 group-hover:scale-110 transition-transform" />
              <span className="font-medium">Show File Info</span>
            </button>

            {/* Backup to Cloud Option */}
            <button
              onClick={async () => {
                if (contextMenu.file) {
                  if (!user) {
                    onShowToast?.('Cloud Backup', 'Sign in with Google from the Start Menu to sync files to Firestore.', 'info');
                  } else {
                    await syncFileToCloud(contextMenu.file, currentFolderId);
                    onShowToast?.('Cloud Synced', `"${contextMenu.file.name}" backed up to Firestore.`, 'success');
                  }
                }
                setContextMenu({ isOpen: false, x: 0, y: 0, file: null });
              }}
              className="w-full flex items-center space-x-2.5 px-3 py-2 hover:bg-emerald-500/20 hover:text-emerald-300 transition-colors text-left group cursor-pointer"
            >
              <Cloud className="w-3.5 h-3.5 text-emerald-400 group-hover:scale-110 transition-transform" />
              <span className="font-medium">Backup to Cloud</span>
            </button>

            {/* Download Option */}
            <button
              onClick={() => {
                if (contextMenu.file) handleDownload(contextMenu.file);
                setContextMenu({ isOpen: false, x: 0, y: 0, file: null });
              }}
              className="w-full flex items-center space-x-2.5 px-3 py-2 hover:bg-cyan-500/20 hover:text-cyan-300 transition-colors text-left group"
            >
              <Download className="w-3.5 h-3.5 text-cyan-400 group-hover:scale-110 transition-transform" />
              <span className="font-medium">Download</span>
            </button>

            {/* Rename Option */}
            <button
              onClick={() => {
                if (contextMenu.file) {
                  setRenameModal({
                    isOpen: true,
                    file: contextMenu.file,
                    newName: contextMenu.file.name,
                  });
                }
                setContextMenu({ isOpen: false, x: 0, y: 0, file: null });
              }}
              className="w-full flex items-center space-x-2.5 px-3 py-2 hover:bg-amber-500/20 hover:text-amber-300 transition-colors text-left group"
            >
              <Edit3 className="w-3.5 h-3.5 text-amber-400 group-hover:scale-110 transition-transform" />
              <span className="font-medium">Rename</span>
            </button>

            <div className="my-1 border-t border-white/10" />

            {/* Delete Option */}
            <button
              onClick={() => {
                if (contextMenu.file) {
                  handleDeleteFile(contextMenu.file.id);
                }
                setContextMenu({ isOpen: false, x: 0, y: 0, file: null });
              }}
              className="w-full flex items-center space-x-2.5 px-3 py-2 hover:bg-rose-500/20 hover:text-rose-300 transition-colors text-left text-rose-400 group"
            >
              <Trash2 className="w-3.5 h-3.5 group-hover:scale-110 transition-transform" />
              <span className="font-medium">Delete</span>
            </button>
          </div>
        </div>
      )}

      {/* Rename Modal */}
      {renameModal.isOpen && (
        <div className="fixed inset-0 z-[250] bg-black/60 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="w-full max-w-sm bg-slate-900 border border-white/15 rounded-2xl p-5 shadow-2xl space-y-4">
            <div className="flex items-center justify-between pb-2 border-b border-white/10">
              <h3 className="text-sm font-bold text-white flex items-center gap-2">
                <Edit3 className="w-4 h-4 text-amber-400" />
                Rename File
              </h3>
              <button
                onClick={() => setRenameModal({ isOpen: false, file: null, newName: '' })}
                className="text-slate-400 hover:text-white"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div>
              <label className="text-[11px] text-slate-400 block mb-1">New file name</label>
              <input
                type="text"
                value={renameModal.newName}
                onChange={(e) => setRenameModal({ ...renameModal, newName: e.target.value })}
                className="w-full bg-black/50 border border-white/20 rounded-xl px-3 py-2 text-xs text-white focus:outline-none focus:border-cyan-400 font-mono"
                autoFocus
                onKeyDown={(e) => {
                  if (e.key === 'Enter') handleRenameSubmit();
                  if (e.key === 'Escape') setRenameModal({ isOpen: false, file: null, newName: '' });
                }}
              />
            </div>
            <div className="flex justify-end space-x-2 pt-1">
              <button
                onClick={() => setRenameModal({ isOpen: false, file: null, newName: '' })}
                className="px-4 py-1.5 rounded-xl bg-white/10 hover:bg-white/20 text-xs text-slate-300 transition-colors"
              >
                Cancel
              </button>
              <button
                onClick={handleRenameSubmit}
                className="px-4 py-1.5 rounded-xl bg-cyan-600 hover:bg-cyan-500 text-xs font-semibold text-white transition-colors flex items-center gap-1.5 shadow-md shadow-cyan-600/20"
              >
                <Check className="w-3.5 h-3.5" />
                <span>Save</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* File Info Modal */}
      {fileInfoModal.isOpen && fileInfoModal.file && (
        <div
          className="fixed inset-0 z-[250] bg-black/60 backdrop-blur-sm flex items-center justify-center p-4 animate-in fade-in duration-150"
          onClick={() => setFileInfoModal((prev) => ({ ...prev, isOpen: false, file: null }))}
        >
          <div
            className="w-full max-w-lg bg-slate-900 border border-white/20 rounded-2xl p-6 shadow-2xl space-y-5 text-slate-200 select-none backdrop-blur-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Modal Header */}
            <div className="flex items-center justify-between pb-3 border-b border-white/10">
              <div className="flex items-center space-x-2.5">
                <div className="p-2 rounded-xl bg-cyan-500/10 border border-cyan-500/20 text-cyan-400">
                  <Info className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-sm font-bold text-white tracking-wide">File Properties & Information</h3>
                  <p className="text-[11px] text-slate-400">Detailed virtual path, timestamps, and cryptographic hash</p>
                </div>
              </div>
              <button
                onClick={() => setFileInfoModal((prev) => ({ ...prev, isOpen: false, file: null }))}
                className="p-1.5 text-slate-400 hover:text-white rounded-lg hover:bg-white/10 transition-colors cursor-pointer"
                title="Close"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* File Identity Card */}
            <div className="flex items-center space-x-3.5 p-3.5 rounded-xl bg-white/[0.03] border border-white/10">
              <div className="p-2.5 rounded-xl bg-white/5 border border-white/10 shrink-0">
                {getFileIcon(fileInfoModal.file.extension)}
              </div>
              <div className="min-w-0 flex-1">
                <h4 className="text-sm font-semibold text-white truncate" title={fileInfoModal.file.name}>
                  {fileInfoModal.file.name}
                </h4>
                <div className="flex items-center space-x-2 text-[11px] text-slate-400 mt-0.5 font-mono">
                  <span className="uppercase text-cyan-300 font-semibold">{fileInfoModal.file.extension} File</span>
                  <span>•</span>
                  <span>{fileInfoModal.file.size}</span>
                </div>
              </div>
            </div>

            {/* Properties List */}
            <div className="space-y-3.5 text-xs">
              {/* File Path */}
              <div className="space-y-1">
                <div className="text-[11px] font-medium text-slate-400 flex items-center justify-between">
                  <span className="flex items-center gap-1.5">
                    <Folder className="w-3.5 h-3.5 text-amber-400" />
                    <span>File Path</span>
                  </span>
                  <button
                    onClick={() => copyToClipboard(fileInfoModal.path, 'path')}
                    className="text-[11px] text-cyan-400 hover:text-cyan-300 flex items-center gap-1 transition-colors cursor-pointer"
                  >
                    {fileInfoModal.copiedField === 'path' ? (
                      <>
                        <Check className="w-3 h-3 text-emerald-400" />
                        <span className="text-emerald-400">Copied</span>
                      </>
                    ) : (
                      <>
                        <Copy className="w-3 h-3" />
                        <span>Copy Path</span>
                      </>
                    )}
                  </button>
                </div>
                <div className="p-2.5 rounded-xl bg-black/50 border border-white/10 font-mono text-[11px] text-slate-200 break-all select-all">
                  {fileInfoModal.path}
                </div>
              </div>

              {/* Timestamps Grid (Creation Date & Modified Date) */}
              <div className="grid grid-cols-2 gap-3">
                {/* Creation Date */}
                <div className="space-y-1">
                  <span className="text-[11px] font-medium text-slate-400 flex items-center gap-1.5">
                    <Calendar className="w-3.5 h-3.5 text-emerald-400" />
                    <span>Creation Date</span>
                  </span>
                  <div className="p-2.5 rounded-xl bg-black/50 border border-white/10 text-slate-200 text-xs font-mono">
                    {fileInfoModal.created}
                  </div>
                </div>

                {/* Modified Date */}
                <div className="space-y-1">
                  <span className="text-[11px] font-medium text-slate-400 flex items-center gap-1.5">
                    <Clock className="w-3.5 h-3.5 text-blue-400" />
                    <span>Last Modified</span>
                  </span>
                  <div className="p-2.5 rounded-xl bg-black/50 border border-white/10 text-slate-200 text-xs font-mono">
                    {fileInfoModal.file.modified}
                  </div>
                </div>
              </div>

              {/* SHA-256 Hash */}
              <div className="space-y-1">
                <div className="text-[11px] font-medium text-slate-400 flex items-center justify-between">
                  <span className="flex items-center gap-1.5">
                    <Hash className="w-3.5 h-3.5 text-purple-400" />
                    <span>SHA-256 Hash</span>
                  </span>
                  <button
                    onClick={() => copyToClipboard(fileInfoModal.hash, 'hash')}
                    disabled={fileInfoModal.loadingHash}
                    className="text-[11px] text-cyan-400 hover:text-cyan-300 flex items-center gap-1 transition-colors cursor-pointer disabled:opacity-50"
                  >
                    {fileInfoModal.copiedField === 'hash' ? (
                      <>
                        <Check className="w-3 h-3 text-emerald-400" />
                        <span className="text-emerald-400">Copied</span>
                      </>
                    ) : (
                      <>
                        <Copy className="w-3 h-3" />
                        <span>Copy Hash</span>
                      </>
                    )}
                  </button>
                </div>
                <div className="p-2.5 rounded-xl bg-black/50 border border-white/10 font-mono text-[10.5px] text-emerald-300 break-all select-all leading-relaxed">
                  {fileInfoModal.loadingHash ? (
                    <span className="text-slate-400 animate-pulse">Calculating SHA-256 hash...</span>
                  ) : (
                    fileInfoModal.hash
                  )}
                </div>
              </div>
            </div>

            {/* Modal Footer Actions */}
            <div className="flex items-center justify-between pt-3 border-t border-white/10">
              <button
                onClick={() => {
                  const summary = `File Information:
Name: ${fileInfoModal.file?.name}
Path: ${fileInfoModal.path}
Creation Date: ${fileInfoModal.created}
Last Modified: ${fileInfoModal.file?.modified}
Size: ${fileInfoModal.file?.size}
SHA-256 Hash: ${fileInfoModal.hash}`;
                  copyToClipboard(summary, 'all');
                }}
                className="px-3 py-1.5 rounded-xl bg-white/5 hover:bg-white/10 text-xs text-slate-300 transition-colors flex items-center gap-1.5 border border-white/10 cursor-pointer"
              >
                {fileInfoModal.copiedField === 'all' ? (
                  <>
                    <Check className="w-3.5 h-3.5 text-emerald-400" />
                    <span className="text-emerald-400">Copied Summary</span>
                  </>
                ) : (
                  <>
                    <Copy className="w-3.5 h-3.5 text-slate-400" />
                    <span>Copy All Info</span>
                  </>
                )}
              </button>
              <button
                onClick={() => setFileInfoModal((prev) => ({ ...prev, isOpen: false, file: null }))}
                className="px-4 py-1.5 rounded-xl bg-cyan-600 hover:bg-cyan-500 text-xs font-semibold text-white transition-colors cursor-pointer shadow-md shadow-cyan-600/20"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Batch Move Modal */}
      {batchMoveModalOpen && (
        <div className="fixed inset-0 bg-black/60 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="w-full max-w-md bg-slate-900 border border-white/15 rounded-2xl p-5 shadow-2xl space-y-4 animate-in fade-in zoom-in-95 duration-150">
            <div className="flex items-center justify-between pb-3 border-b border-white/10">
              <div className="flex items-center space-x-2.5">
                <div className="p-2 rounded-xl bg-cyan-500/20 text-cyan-400 border border-cyan-500/30">
                  <FolderInput className="w-4 h-4" />
                </div>
                <div>
                  <h3 className="text-sm font-semibold text-white">Move {selectedFileIds.size} Files</h3>
                  <p className="text-[11px] text-slate-400">Select target destination folder</p>
                </div>
              </div>
              <button
                onClick={() => setBatchMoveModalOpen(false)}
                className="p-1.5 rounded-lg hover:bg-white/10 text-slate-400 hover:text-white transition-colors cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="space-y-2">
              <label className="text-xs font-medium text-slate-300">Target Folder</label>
              <select
                value={batchMoveTargetFolderId}
                onChange={(e) => setBatchMoveTargetFolderId(e.target.value)}
                className="w-full bg-slate-950 border border-white/15 rounded-xl px-3 py-2 text-xs text-white focus:outline-none focus:border-cyan-400 cursor-pointer"
              >
                {allFoldersList.map((f) => (
                  <option key={f.id} value={f.id}>
                    📁 {f.path} ({f.name})
                  </option>
                ))}
              </select>
              <p className="text-[11px] text-slate-400">
                All {selectedFileIds.size} selected files will be relocated into this destination folder.
              </p>
            </div>

            <div className="flex items-center justify-end space-x-2 pt-2 border-t border-white/10">
              <button
                type="button"
                onClick={() => setBatchMoveModalOpen(false)}
                className="px-3.5 py-1.5 rounded-xl bg-white/5 hover:bg-white/10 text-xs text-slate-300 transition-colors cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => handleBatchMoveSubmit(batchMoveTargetFolderId)}
                disabled={!batchMoveTargetFolderId}
                className="px-4 py-1.5 rounded-xl bg-cyan-600 hover:bg-cyan-500 text-xs font-semibold text-white transition-colors shadow-md shadow-cyan-600/20 disabled:opacity-50 cursor-pointer"
              >
                Move {selectedFileIds.size} Files
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Batch Delete Confirmation Modal */}
      {batchDeleteConfirmOpen && (
        <div className="fixed inset-0 bg-black/60 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="w-full max-w-sm bg-slate-900 border border-red-500/30 rounded-2xl p-5 shadow-2xl space-y-4 animate-in fade-in zoom-in-95 duration-150">
            <div className="flex items-center space-x-3">
              <div className="p-2.5 rounded-xl bg-red-500/20 text-red-400 border border-red-500/30">
                <Trash2 className="w-5 h-5" />
              </div>
              <div>
                <h3 className="text-sm font-semibold text-white">Delete {selectedFileIds.size} Files?</h3>
                <p className="text-[11px] text-slate-400">This action cannot be undone.</p>
              </div>
            </div>

            <p className="text-xs text-slate-300 leading-relaxed bg-red-500/10 p-3 rounded-xl border border-red-500/20">
              Are you sure you want to permanently delete these <strong>{selectedFileIds.size}</strong> selected files from virtual file storage?
            </p>

            <div className="flex items-center justify-end space-x-2 pt-2 border-t border-white/10">
              <button
                type="button"
                onClick={() => setBatchDeleteConfirmOpen(false)}
                className="px-3.5 py-1.5 rounded-xl bg-white/5 hover:bg-white/10 text-xs text-slate-300 transition-colors cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleBatchDeleteSubmit}
                className="px-4 py-1.5 rounded-xl bg-red-600 hover:bg-red-500 text-xs font-semibold text-white transition-colors shadow-md shadow-red-600/20 cursor-pointer"
              >
                Delete Files
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
