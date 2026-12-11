import { VFSNode, VFSNodeType } from '../types/simulation';

export const ROOT_IDS = {
  THIS_PC: 'folder_this_pc',
  DESKTOP: 'folder_desktop',
  DOCUMENTS: 'folder_documents',
  PICTURES: 'folder_pictures',
  DOWNLOADS: 'folder_downloads',
  USB: 'folder_usb',
  RECYCLE: 'folder_recycle',
} as const;

const IMG_MOUNTAINS = '/src/assets/images/sample_photo_mountains_1796063255971.jpg';
const IMG_WORKSPACE = '/src/assets/images/sample_photo_workspace_1796063257286.jpg';

export function createInitialVFS(): Record<string, VFSNode> {
  const now = Date.now();
  const nodes: VFSNode[] = [
    {
      id: ROOT_IDS.THIS_PC,
      name: 'الكمبيوتر الشخصي (This PC)',
      parentId: null,
      type: 'folder',
      sizeLabel: '16.0 GB',
      createdAt: now,
      updatedAt: now,
      isSystem: true,
    },
    {
      id: ROOT_IDS.DESKTOP,
      name: 'Desktop',
      parentId: null,
      type: 'folder',
      sizeLabel: '—',
      createdAt: now,
      updatedAt: now,
      isSystem: true,
    },
    {
      id: ROOT_IDS.DOCUMENTS,
      name: 'Documents',
      parentId: null,
      type: 'folder',
      sizeLabel: '—',
      createdAt: now,
      updatedAt: now,
      isSystem: true,
    },
    {
      id: ROOT_IDS.PICTURES,
      name: 'Pictures',
      parentId: null,
      type: 'folder',
      sizeLabel: '—',
      createdAt: now,
      updatedAt: now,
      isSystem: true,
    },
    {
      id: ROOT_IDS.DOWNLOADS,
      name: 'Downloads',
      parentId: null,
      type: 'folder',
      sizeLabel: '—',
      createdAt: now,
      updatedAt: now,
      isSystem: true,
    },
    {
      id: ROOT_IDS.USB,
      name: 'USB Drive (E:)',
      parentId: null,
      type: 'folder',
      sizeLabel: '16 GB',
      createdAt: now,
      updatedAt: now,
      isSystem: true,
    },
    {
      id: ROOT_IDS.RECYCLE,
      name: 'Recycle Bin',
      parentId: null,
      type: 'folder',
      sizeLabel: '—',
      createdAt: now,
      updatedAt: now,
      isSystem: true,
    },
    // Documents
    {
      id: 'file_welcome_doc',
      name: 'دليل_البدء_السريع.doc',
      parentId: ROOT_IDS.DOCUMENTS,
      type: 'document',
      content: 'مرحباً بك في PC MASTER!\nهذا مستند تدريبي يمكنك تعديله أو حفظ مستنداتك الجديدة بجانبه في مجلد المستندات.',
      richHtml: '<p><strong>مرحباً بك في PC MASTER!</strong></p><p>هذا مستند تدريبي يمكنك تعديله أو حفظ مستنداتك الجديدة بجانبه في مجلد المستندات.</p>',
      sizeLabel: '14 KB',
      createdAt: now,
      updatedAt: now,
    },
    {
      id: 'file_notes_txt',
      name: 'Study_Notes.txt',
      parentId: ROOT_IDS.DOCUMENTS,
      type: 'text',
      content: 'Shortcuts:\nCtrl+C = Copy\nCtrl+V = Paste\nCtrl+Z = Undo',
      sizeLabel: '2 KB',
      createdAt: now,
      updatedAt: now,
    },
    // Pictures
    {
      id: 'img_alpine',
      name: 'Alpine_Lake.jpg',
      parentId: ROOT_IDS.PICTURES,
      type: 'image',
      imageSrc: IMG_MOUNTAINS,
      sizeLabel: '1.8 MB',
      createdAt: now,
      updatedAt: now,
    },
    {
      id: 'img_desk',
      name: 'Study_Desk.jpg',
      parentId: ROOT_IDS.PICTURES,
      type: 'image',
      imageSrc: IMG_WORKSPACE,
      sizeLabel: '1.4 MB',
      createdAt: now,
      updatedAt: now,
    },
    // Downloads
    {
      id: 'media_intro_video',
      name: 'Computer_Basics_Intro.mp4',
      parentId: ROOT_IDS.DOWNLOADS,
      type: 'video',
      mediaTrackId: 'video_intro',
      sizeLabel: '8.4 MB',
      createdAt: now,
      updatedAt: now,
    },
    {
      id: 'media_focus_audio',
      name: 'Focus_Chime_Audio.mp3',
      parentId: ROOT_IDS.DOWNLOADS,
      type: 'audio',
      mediaTrackId: 'audio_chime',
      sizeLabel: '3.1 MB',
      createdAt: now,
      updatedAt: now,
    },
    // Desktop user sample file
    {
      id: 'desktop_readme',
      name: 'مهام_اليوم.txt',
      parentId: ROOT_IDS.DESKTOP,
      type: 'text',
      content: '1. استكشاف سطح المكتب\n2. تجربة مستكشف الملفات\n3. كتابة مستند وحفظه',
      sizeLabel: '1 KB',
      createdAt: now,
      updatedAt: now,
    },
    // USB sample file
    {
      id: 'usb_backup_note',
      name: 'USB_Backup_Guide.txt',
      parentId: ROOT_IDS.USB,
      type: 'text',
      content: 'هذه وحدة التخزين الخارجية USB (E:). يمكنك نسخ الملفات من اللابتوب إليها أو استيراد الملفات منها.',
      sizeLabel: '3 KB',
      createdAt: now,
      updatedAt: now,
    },
  ];

  return Object.fromEntries(nodes.map((n) => [n.id, n]));
}

export function getChildren(
  vfs: Record<string, VFSNode>,
  parentId: string,
): VFSNode[] {
  return Object.values(vfs)
    .filter((n) => n.parentId === parentId)
    .sort((a, b) => {
      if (a.type === 'folder' && b.type !== 'folder') return -1;
      if (a.type !== 'folder' && b.type === 'folder') return 1;
      return a.name.localeCompare(b.name);
    });
}

export function createNode(
  vfs: Record<string, VFSNode>,
  params: {
    name: string;
    parentId: string;
    type: VFSNodeType;
    content?: string;
    richHtml?: string;
    tableData?: string[][];
    embeddedImages?: string[];
    imageSrc?: string;
    zipEntries?: Array<{ name: string; content: string; type: VFSNodeType }>;
    shortcutTargetId?: string;
  },
): { vfs: Record<string, VFSNode>; node: VFSNode } {
  const siblings = getChildren(vfs, params.parentId);
  let finalName = params.name.trim() || 'New Item';
  let counter = 1;
  while (siblings.some((s) => s.name.toLowerCase() === finalName.toLowerCase())) {
    const dotIndex = params.name.lastIndexOf('.');
    if (dotIndex > 0 && params.type !== 'folder') {
      finalName = `${params.name.slice(0, dotIndex)} (${counter})${params.name.slice(dotIndex)}`;
    } else {
      finalName = `${params.name} (${counter})`;
    }
    counter += 1;
  }

  const now = Date.now();
  const id = `node_${now}_${Math.random().toString(36).slice(2, 7)}`;
  const sizeKb = Math.max(1, Math.ceil(((params.content || '').length + 128) / 128));
  const node: VFSNode = {
    id,
    name: finalName,
    parentId: params.parentId,
    type: params.type,
    content: params.content,
    richHtml: params.richHtml,
    tableData: params.tableData,
    embeddedImages: params.embeddedImages,
    imageSrc: params.imageSrc,
    zipEntries: params.zipEntries,
    shortcutTargetId: params.shortcutTargetId,
    sizeLabel: params.type === 'folder' ? '—' : `${sizeKb} KB`,
    createdAt: now,
    updatedAt: now,
  };

  return {
    vfs: { ...vfs, [id]: node },
    node,
  };
}

export function renameNode(
  vfs: Record<string, VFSNode>,
  nodeId: string,
  newName: string,
): Record<string, VFSNode> {
  const existing = vfs[nodeId];
  if (!existing || existing.isSystem) return vfs;
  const trimmed = newName.trim();
  if (!trimmed) return vfs;
  return {
    ...vfs,
    [nodeId]: {
      ...existing,
      name: trimmed,
      updatedAt: Date.now(),
    },
  };
}

export function copyNodesToFolder(
  vfs: Record<string, VFSNode>,
  nodeIds: string[],
  targetFolderId: string,
): Record<string, VFSNode> {
  let nextVfs = { ...vfs };
  const cloneRecursive = (sourceId: string, destParentId: string) => {
    const source = nextVfs[sourceId];
    if (!source || source.isSystem) return;
    const { vfs: updated, node: created } = createNode(nextVfs, {
      name: source.name,
      parentId: destParentId,
      type: source.type,
      content: source.content,
      richHtml: source.richHtml,
      tableData: source.tableData,
      embeddedImages: source.embeddedImages,
      imageSrc: source.imageSrc,
      zipEntries: source.zipEntries,
    });
    nextVfs = updated;
    if (source.type === 'folder') {
      const children = getChildren(vfs, source.id);
      for (const child of children) {
        cloneRecursive(child.id, created.id);
      }
    }
  };

  for (const id of nodeIds) {
    cloneRecursive(id, targetFolderId);
  }
  return nextVfs;
}

export function moveNodesToFolder(
  vfs: Record<string, VFSNode>,
  nodeIds: string[],
  targetFolderId: string,
): Record<string, VFSNode> {
  const nextVfs = { ...vfs };
  const now = Date.now();
  for (const id of nodeIds) {
    const node = nextVfs[id];
    if (!node || node.isSystem || id === targetFolderId) continue;
    nextVfs[id] = {
      ...node,
      parentId: targetFolderId,
      updatedAt: now,
    };
  }
  return nextVfs;
}

export function deleteNodesToRecycleBin(
  vfs: Record<string, VFSNode>,
  nodeIds: string[],
): Record<string, VFSNode> {
  const nextVfs = { ...vfs };
  const now = Date.now();
  for (const id of nodeIds) {
    const node = nextVfs[id];
    if (!node || node.isSystem) continue;
    if (node.parentId === ROOT_IDS.RECYCLE) {
      delete nextVfs[id];
    } else {
      nextVfs[id] = {
        ...node,
        deletedFromParentId: node.parentId,
        parentId: ROOT_IDS.RECYCLE,
        updatedAt: now,
      };
    }
  }
  return nextVfs;
}

export function restoreNodesFromRecycleBin(
  vfs: Record<string, VFSNode>,
  nodeIds: string[],
): Record<string, VFSNode> {
  const nextVfs = { ...vfs };
  const now = Date.now();
  for (const id of nodeIds) {
    const node = nextVfs[id];
    if (!node || node.parentId !== ROOT_IDS.RECYCLE) continue;
    const restoreParent =
      node.deletedFromParentId && nextVfs[node.deletedFromParentId]
        ? node.deletedFromParentId
        : ROOT_IDS.DESKTOP;
    nextVfs[id] = {
      ...node,
      parentId: restoreParent,
      deletedFromParentId: null,
      updatedAt: now,
    };
  }
  return nextVfs;
}

export function emptyRecycleBin(vfs: Record<string, VFSNode>): Record<string, VFSNode> {
  const nextVfs = { ...vfs };
  for (const node of Object.values(nextVfs)) {
    if (node.parentId === ROOT_IDS.RECYCLE && !node.isSystem) {
      delete nextVfs[node.id];
    }
  }
  return nextVfs;
}

export function compressNodesToZip(
  vfs: Record<string, VFSNode>,
  nodeIds: string[],
  targetFolderId: string,
): { vfs: Record<string, VFSNode>; zipNode: VFSNode | null } {
  const targets = nodeIds.map((id) => vfs[id]).filter((n): n is VFSNode => Boolean(n && !n.isSystem));
  if (targets.length === 0) return { vfs, zipNode: null };
  const baseName = targets.length === 1 ? targets[0].name.replace(/\.[^.]+$/, '') : 'Archive';
  const entries = targets.map((t) => ({
    name: t.name,
    content: t.content || `Compressed item (${t.type})`,
    type: t.type,
  }));
  const { vfs: nextVfs, node } = createNode(vfs, {
    name: `${baseName}.zip`,
    parentId: targetFolderId,
    type: 'zip',
    content: `ZIP Archive containing ${entries.length} item(s).`,
    zipEntries: entries,
  });
  return { vfs: nextVfs, zipNode: node };
}

export function extractZipNode(
  vfs: Record<string, VFSNode>,
  zipNodeId: string,
): Record<string, VFSNode> {
  const zipNode = vfs[zipNodeId];
  if (!zipNode || zipNode.type !== 'zip' || !zipNode.parentId) return vfs;
  const folderName = zipNode.name.replace(/\.zip$/i, '') + '_Extracted';
  const { vfs: withFolder, node: folder } = createNode(vfs, {
    name: folderName,
    parentId: zipNode.parentId,
    type: 'folder',
  });
  let nextVfs = withFolder;
  const entries = zipNode.zipEntries || [
    { name: 'extracted_file.txt', content: 'Extracted content', type: 'text' as VFSNodeType },
  ];
  for (const entry of entries) {
    const res = createNode(nextVfs, {
      name: entry.name,
      parentId: folder.id,
      type: entry.type === 'folder' ? 'folder' : entry.type,
      content: entry.content,
    });
    nextVfs = res.vfs;
  }
  return nextVfs;
}
