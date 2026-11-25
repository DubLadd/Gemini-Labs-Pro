import React, { useState, useEffect } from 'react';
import {
  FolderKanban,
  FileText,
  Cloud,
  LogIn,
  LogOut,
  Search,
  Plus,
  RefreshCw,
  ExternalLink,
  Trash2,
  CheckCircle2,
  ShieldAlert,
  HardDrive,
  FileEdit,
  PieChart as PieIcon,
  Bot,
  Save,
  Folder,
} from 'lucide-react';
import { initializeApp } from 'firebase/app';
import { getAuth, signInWithPopup, GoogleAuthProvider, onAuthStateChanged, User } from 'firebase/auth';
import firebaseConfig from '../../../firebase-applet-config.json';
import { soundEngine } from '../../utils/audio';
import { PieChart, Pie, Cell, Tooltip, ResponsiveContainer, Legend } from 'recharts';

const app = initializeApp(firebaseConfig);
const auth = getAuth(app);

const provider = new GoogleAuthProvider();
provider.addScope('https://www.googleapis.com/auth/drive');
provider.addScope('https://www.googleapis.com/auth/documents');

let isSigningIn = false;
let cachedAccessToken: string | null = null;

export const initAuth = (
  onAuthSuccess?: (user: User, token: string) => void,
  onAuthFailure?: () => void
) => {
  return onAuthStateChanged(auth, async (user: User | null) => {
    if (user) {
      if (cachedAccessToken) {
        if (onAuthSuccess) onAuthSuccess(user, cachedAccessToken);
      } else if (!isSigningIn) {
        cachedAccessToken = null;
        if (onAuthFailure) onAuthFailure();
      }
    } else {
      cachedAccessToken = null;
      if (onAuthFailure) onAuthFailure();
    }
  });
};

export const googleSignIn = async (): Promise<{ user: User; accessToken: string } | null> => {
  try {
    isSigningIn = true;
    const result = await signInWithPopup(auth, provider);
    const credential = GoogleAuthProvider.credentialFromResult(result);
    if (!credential?.accessToken) {
      throw new Error('Failed to get access token from Firebase Auth');
    }
    cachedAccessToken = credential.accessToken;
    return { user: result.user, accessToken: cachedAccessToken };
  } catch (error: any) {
    console.error('Sign in error:', error);
    throw error;
  } finally {
    isSigningIn = false;
  }
};

export const getAccessToken = async (): Promise<string | null> => {
  return cachedAccessToken;
};

export const logout = async () => {
  await auth.signOut();
  cachedAccessToken = null;
};

interface GoogleWorkspaceAppProps {
  onShowToast?: (title: string, msg: string, type?: 'info' | 'success' | 'warn') => void;
}

interface DriveFile {
  id: string;
  name: string;
  mimeType: string;
  size?: string;
  webViewLink?: string;
}

const COLORS = ['#3b82f6', '#10b981', '#f59e0b', '#ec4899', '#8b5cf6', '#06b6d4'];

export const GoogleWorkspaceApp: React.FC<GoogleWorkspaceAppProps> = ({ onShowToast }) => {
  const [needsAuth, setNeedsAuth] = useState<boolean>(true);
  const [user, setUser] = useState<User | null>(null);
  const [token, setToken] = useState<string | null>(null);
  const [isLoggingIn, setIsLoggingIn] = useState<boolean>(false);
  const [activeTab, setActiveTab] = useState<'editor' | 'agent'>('editor');

  const [files, setFiles] = useState<DriveFile[]>([]);
  const [selectedDocId, setSelectedDocId] = useState<string | null>(null);
  const [docContent, setDocContent] = useState<string>('');
  const [docTitle, setDocTitle] = useState<string>('');
  const [isLoadingFiles, setIsLoadingFiles] = useState<boolean>(false);
  const [isLoadingDoc, setIsLoadingDoc] = useState<boolean>(false);
  const [isSavingDoc, setIsSavingDoc] = useState<boolean>(false);
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [newDocTitle, setNewDocTitle] = useState<string>('');
  const [isCreating, setIsCreating] = useState<boolean>(false);

  useEffect(() => {
    const unsubscribe = initAuth(
      (u, t) => {
        setUser(u);
        setToken(t);
        setNeedsAuth(false);
        fetchDriveFiles(t);
      },
      () => {
        setNeedsAuth(true);
        setUser(null);
        setToken(null);
      }
    );
    return () => unsubscribe();
  }, []);

  const handleLogin = async () => {
    setIsLoggingIn(true);
    try {
      const result = await googleSignIn();
      if (result) {
        setUser(result.user);
        setToken(result.accessToken);
        setNeedsAuth(false);
        soundEngine.playSfx('success');
        onShowToast?.('Google Workspace', 'Successfully signed in with Google Drive & Docs access.', 'success');
        fetchDriveFiles(result.accessToken);
      }
    } catch (err: any) {
      console.error('Login failed:', err);
      onShowToast?.('Authentication Error', err.message || 'Failed to authenticate with Google.', 'warn');
    } finally {
      setIsLoggingIn(false);
    }
  };

  const handleLogout = async () => {
    await logout();
    setUser(null);
    setToken(null);
    setNeedsAuth(true);
    setFiles([]);
    setSelectedDocId(null);
    setDocContent('');
    soundEngine.playSfx('click');
    onShowToast?.('Google Workspace', 'Signed out successfully.', 'info');
  };

  const fetchDriveFiles = async (accessToken: string) => {
    setIsLoadingFiles(true);
    try {
      const res = await fetch('https://www.googleapis.com/drive/v3/files?pageSize=50&fields=files(id,name,mimeType,size,webViewLink)', {
        headers: { Authorization: `Bearer ${accessToken}` },
      });
      if (!res.ok) throw new Error('Failed to fetch Google Drive files');
      const data = await res.json();
      setFiles(data.files || []);
    } catch (err: any) {
      console.error('Error fetching files:', err);
      onShowToast?.('Drive Error', err.message, 'warn');
    } finally {
      setIsLoadingFiles(false);
    }
  };

  const fetchDocDetails = async (fileId: string, mimeType: string, name: string) => {
    if (!token) return;
    setDocTitle(name);
    if (mimeType !== 'application/vnd.google-apps.document') {
      onShowToast?.('Google Drive', 'Selected file is not a Google Doc. Opening web view link.', 'info');
      const target = files.find((f) => f.id === fileId);
      if (target?.webViewLink) {
        window.open(target.webViewLink, '_blank');
      }
      return;
    }

    setSelectedDocId(fileId);
    setIsLoadingDoc(true);
    try {
      const res = await fetch(`https://docs.googleapis.com/v1/documents/${fileId}`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (!res.ok) throw new Error('Failed to fetch Google Doc content');
      const doc = await res.json();
      
      let text = '';
      const content = doc.body?.content || [];
      for (const element of content) {
        if (element.paragraph?.elements) {
          for (const pe of element.paragraph.elements) {
            if (pe.textRun?.content) {
              text += pe.textRun.content;
            }
          }
        }
      }
      setDocContent(text || '');
      soundEngine.playSfx('click');
    } catch (err: any) {
      console.error('Error loading doc:', err);
      onShowToast?.('Docs Error', err.message, 'warn');
      setDocContent('Error loading document content.');
    } finally {
      setIsLoadingDoc(false);
    }
  };

  const handleSaveDoc = async () => {
    if (!token || !selectedDocId) return;

    // MANDATORY USER CONFIRMATION FOR MUTATING OPERATIONS
    const confirmed = window.confirm(`Sync and save changes back to Google Doc "${docTitle}"?`);
    if (!confirmed) return;

    setIsSavingDoc(true);
    try {
      // First get doc to find end index
      const getRes = await fetch(`https://docs.googleapis.com/v1/documents/${selectedDocId}`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      const docData = await getRes.json();
      const bodyContent = docData.body?.content || [];
      const lastElement = bodyContent[bodyContent.length - 1];
      const endIndex = lastElement?.endIndex ? lastElement.endIndex - 1 : 1;

      const requests = [];
      if (endIndex > 1) {
        requests.push({
          deleteContent: {
            range: {
              startIndex: 1,
              endIndex: endIndex,
            },
          },
        });
      }
      requests.push({
        insertText: {
          text: docContent,
          location: { index: 1 },
        },
      });

      const patchRes = await fetch(`https://docs.googleapis.com/v1/documents/${selectedDocId}:batchUpdate`, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${token}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ requests }),
      });

      if (!patchRes.ok) throw new Error('Failed to update Google Doc via batchUpdate');
      soundEngine.playSfx('success');
      onShowToast?.('Google Docs', `Successfully synced edits to "${docTitle}"`, 'success');
    } catch (err: any) {
      console.error('Error saving doc:', err);
      onShowToast?.('Save Error', err.message, 'warn');
    } finally {
      setIsSavingDoc(false);
    }
  };

  const handleCreateDoc = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!token || !newDocTitle.trim()) return;

    const confirmed = window.confirm(`Create new Google Doc titled "${newDocTitle}" in Google Drive?`);
    if (!confirmed) return;

    setIsCreating(true);
    try {
      const res = await fetch('https://www.googleapis.com/drive/v3/files', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${token}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          name: newDocTitle.trim(),
          mimeType: 'application/vnd.google-apps.document',
        }),
      });
      if (!res.ok) throw new Error('Failed to create Google Doc');
      const newFile = await res.json();
      setNewDocTitle('');
      soundEngine.playSfx('success');
      onShowToast?.('Google Docs', `Successfully created doc "${newFile.name}"`, 'success');
      fetchDriveFiles(token);
    } catch (err: any) {
      console.error('Error creating doc:', err);
      onShowToast?.('Creation Error', err.message, 'warn');
    } finally {
      setIsCreating(false);
    }
  };

  const handleDeleteFile = async (fileId: string, fileName: string) => {
    if (!token) return;

    const confirmed = window.confirm(
      `Are you sure you want to delete "${fileName}" from Google Drive? This action cannot be undone.`
    );
    if (!confirmed) return;

    try {
      const res = await fetch(`https://www.googleapis.com/drive/v3/files/${fileId}`, {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${token}` },
      });
      if (!res.ok && res.status !== 204) throw new Error('Failed to delete file');
      soundEngine.playSfx('click');
      onShowToast?.('Google Drive', `Deleted file "${fileName}"`, 'info');
      if (selectedDocId === fileId) {
        setSelectedDocId(null);
        setDocContent('');
      }
      fetchDriveFiles(token);
    } catch (err: any) {
      console.error('Error deleting file:', err);
      onShowToast?.('Deletion Error', err.message, 'warn');
    }
  };

  if (needsAuth) {
    return (
      <div className="flex-1 flex flex-col items-center justify-center h-full p-8 bg-slate-950 text-slate-100 font-sans select-none text-center">
        <div className="max-w-md p-8 rounded-3xl bg-slate-900/80 border border-blue-500/30 shadow-2xl space-y-6 backdrop-blur-xl">
          <div className="w-16 h-16 rounded-2xl bg-gradient-to-tr from-blue-600 via-indigo-600 to-cyan-500 mx-auto flex items-center justify-center shadow-lg shadow-blue-500/30">
            <FolderKanban className="w-8 h-8 text-white animate-pulse" />
          </div>
          <div className="space-y-2">
            <h2 className="text-xl font-bold text-white">Google Workspace Integration</h2>
            <p className="text-xs text-slate-400 leading-relaxed">
              Connect your Google account with permission to securely browse, read & edit Google Docs, and analyze Drive storage.
            </p>
          </div>

          <button
            onClick={handleLogin}
            disabled={isLoggingIn}
            className="w-full flex items-center justify-center space-x-3 py-3 px-4 rounded-xl bg-white hover:bg-slate-100 text-slate-900 font-semibold text-xs shadow-lg transition-all active:scale-95 cursor-pointer disabled:opacity-50"
          >
            <svg className="w-4 h-4" viewBox="0 0 24 24">
              <path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z" />
              <path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" />
              <path fill="#FBBC05" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.06H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.94l2.85-2.22.81-.63z" />
              <path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.06l3.66 2.84c.87-2.6 3.3-4.52 6.16-4.52z" />
            </svg>
            <span>{isLoggingIn ? 'Connecting to Google...' : 'Sign in with Google'}</span>
          </button>
        </div>
      </div>
    );
  }

  const filteredFiles = files.filter((f) => f.name.toLowerCase().includes(searchQuery.toLowerCase()));

  // Compute drive storage distribution for Recharts Pie Chart
  const typeCounts: Record<string, number> = {
    'Google Docs': 0,
    'Folders': 0,
    'Spreadsheets': 0,
    'Images & Media': 0,
    'Other Files': 0,
  };

  files.forEach((f) => {
    if (f.mimeType === 'application/vnd.google-apps.document') typeCounts['Google Docs']++;
    else if (f.mimeType === 'application/vnd.google-apps.folder') typeCounts['Folders']++;
    else if (f.mimeType?.includes('spreadsheet')) typeCounts['Spreadsheets']++;
    else if (f.mimeType?.includes('image') || f.mimeType?.includes('video')) typeCounts['Images & Media']++;
    else typeCounts['Other Files']++;
  });

  const chartData = Object.entries(typeCounts)
    .filter(([_, count]) => count > 0)
    .map(([name, value]) => ({ name, value }));

  return (
    <div className="flex-1 flex flex-col h-full bg-slate-950 text-slate-100 font-sans select-none overflow-hidden">
      {/* Header */}
      <header className="h-14 bg-slate-900/90 border-b border-blue-500/20 px-4 flex items-center justify-between shrink-0 backdrop-blur-xl">
        <div className="flex items-center space-x-3">
          <div className="p-2 rounded-xl bg-gradient-to-tr from-blue-600 via-indigo-600 to-cyan-500 text-white shadow-lg shadow-blue-500/30 border border-blue-400/35">
            <HardDrive className="w-5 h-5 animate-pulse" />
          </div>
          <div>
            <div className="flex items-center space-x-2">
              <h1 className="text-sm font-black tracking-wider text-white">Google Workspace Hub</h1>
              <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-blue-500/20 text-blue-300 border border-blue-500/30">
                Drive & Docs Connected
              </span>
            </div>
            <p className="text-[11px] text-slate-400 font-mono">
              {user?.displayName || user?.email || 'Authenticated User'}
            </p>
          </div>
        </div>

        {/* View Switcher Tabs */}
        <div className="flex items-center space-x-2 bg-black/40 p-1 rounded-xl border border-white/10">
          <button
            onClick={() => setActiveTab('editor')}
            className={`px-3 py-1 rounded-lg text-xs font-medium transition-all cursor-pointer flex items-center gap-1.5 ${
              activeTab === 'editor' ? 'bg-blue-600 text-white shadow' : 'text-slate-400 hover:text-white'
            }`}
          >
            <FileEdit className="w-3.5 h-3.5" />
            <span>Files & Docs Editor</span>
          </button>
          <button
            onClick={() => setActiveTab('agent')}
            className={`px-3 py-1 rounded-lg text-xs font-medium transition-all cursor-pointer flex items-center gap-1.5 ${
              activeTab === 'agent' ? 'bg-cyan-600 text-white shadow' : 'text-slate-400 hover:text-white'
            }`}
          >
            <Bot className="w-3.5 h-3.5" />
            <span>Drive Agent Analytics</span>
          </button>
        </div>

        <div className="flex items-center space-x-3">
          <button
            onClick={() => token && fetchDriveFiles(token)}
            className="p-2 rounded-xl bg-white/5 hover:bg-white/10 text-slate-300 hover:text-white transition-colors cursor-pointer"
            title="Refresh Files"
          >
            <RefreshCw className={`w-4 h-4 ${isLoadingFiles ? 'animate-spin' : ''}`} />
          </button>
          <button
            onClick={handleLogout}
            className="px-3 py-1.5 rounded-xl bg-white/10 hover:bg-rose-500/20 text-slate-300 hover:text-rose-300 text-xs font-medium transition-colors flex items-center gap-1.5 cursor-pointer"
          >
            <LogOut className="w-3.5 h-3.5" />
            <span>Sign Out</span>
          </button>
        </div>
      </header>

      {/* Main Content Area */}
      {activeTab === 'editor' ? (
        <div className="flex-1 flex overflow-hidden">
          {/* Left Sidebar: Drive Files */}
          <aside className="w-80 bg-slate-900/70 border-r border-white/10 flex flex-col shrink-0 p-4 space-y-4">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-slate-200 flex items-center gap-2">
                <FolderKanban className="w-4 h-4 text-blue-400" />
                <span>Google Drive Files</span>
              </span>
              <span className="text-[10px] text-slate-400 font-mono">{files.length} items</span>
            </div>

            {/* Search bar */}
            <div className="relative">
              <Search className="absolute left-3 top-2.5 w-3.5 h-3.5 text-slate-400" />
              <input
                type="text"
                placeholder="Search files..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="w-full bg-black/50 border border-white/10 rounded-xl pl-9 pr-3 py-2 text-xs text-white placeholder-slate-500 focus:border-blue-400 focus:outline-none"
              />
            </div>

            {/* Create new Google Doc form */}
            <form onSubmit={handleCreateDoc} className="space-y-2 pt-2 border-t border-white/10">
              <span className="text-[11px] font-semibold text-slate-300 flex items-center gap-1.5">
                <Plus className="w-3.5 h-3.5 text-emerald-400" />
                <span>Create New Google Doc</span>
              </span>
              <div className="flex space-x-2">
                <input
                  type="text"
                  placeholder="Document title..."
                  value={newDocTitle}
                  onChange={(e) => setNewDocTitle(e.target.value)}
                  className="flex-1 bg-black/50 border border-white/10 rounded-xl px-3 py-1.5 text-xs text-white placeholder-slate-500 focus:border-emerald-400 focus:outline-none"
                />
                <button
                  type="submit"
                  disabled={isCreating || !newDocTitle.trim()}
                  className="px-3 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 text-white text-xs font-bold transition-all cursor-pointer"
                >
                  {isCreating ? '...' : 'Create'}
                </button>
              </div>
            </form>

            {/* File List */}
            <div className="flex-1 overflow-y-auto space-y-1.5 pt-2">
              {isLoadingFiles ? (
                <div className="text-center py-8 text-xs text-slate-400">Loading drive files...</div>
              ) : filteredFiles.length === 0 ? (
                <div className="text-center py-8 text-xs text-slate-500">No files found.</div>
              ) : (
                filteredFiles.map((file) => {
                  const isSelected = selectedDocId === file.id;
                  const isDoc = file.mimeType === 'application/vnd.google-apps.document';
                  return (
                    <div
                      key={file.id}
                      onClick={() => fetchDocDetails(file.id, file.mimeType, file.name)}
                      className={`p-3 rounded-xl border transition-all flex items-center justify-between cursor-pointer group ${
                        isSelected
                          ? 'bg-blue-600/20 border-blue-400 text-white shadow'
                          : 'bg-black/30 border-white/5 hover:bg-white/5 text-slate-300 hover:text-white'
                      }`}
                    >
                      <div className="flex items-center space-x-2.5 truncate">
                        {isDoc ? <FileText className="w-4 h-4 text-blue-400 shrink-0" /> : <HardDrive className="w-4 h-4 text-slate-400 shrink-0" />}
                        <span className="text-xs truncate font-medium">{file.name}</span>
                      </div>
                      <div className="flex items-center space-x-1 opacity-0 group-hover:opacity-100 transition-opacity">
                        <button
                          onClick={(e) => {
                            e.stopPropagation();
                            handleDeleteFile(file.id, file.name);
                          }}
                          className="p-1 rounded hover:bg-rose-500/20 text-slate-400 hover:text-rose-300"
                          title="Delete File"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          </aside>

          {/* Right Pane: Enhanced Google Docs Text Editor */}
          <main className="flex-1 flex flex-col bg-slate-950 p-6 overflow-hidden space-y-4">
            <div className="flex items-center justify-between pb-3 border-b border-white/10">
              <div>
                <h2 className="text-sm font-bold text-white flex items-center gap-2">
                  <FileEdit className="w-4 h-4 text-blue-400" />
                  <span>Google Docs Editor & Live API Sync</span>
                </h2>
                <p className="text-xs text-slate-400">
                  {selectedDocId ? `Editing: ${docTitle}` : 'Select a Google Doc from the sidebar to edit.'}
                </p>
              </div>

              {selectedDocId && (
                <button
                  onClick={handleSaveDoc}
                  disabled={isSavingDoc}
                  className="px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-500 disabled:opacity-50 text-white text-xs font-bold shadow-lg shadow-blue-600/30 flex items-center gap-2 transition-all cursor-pointer"
                >
                  <Save className="w-3.5 h-3.5" />
                  <span>{isSavingDoc ? 'Syncing...' : 'Save to Google Docs'}</span>
                </button>
              )}
            </div>

            <div className="flex-1 bg-slate-900/60 border border-white/10 rounded-2xl p-4 flex flex-col overflow-hidden">
              {isLoadingDoc ? (
                <div className="flex-1 flex items-center justify-center text-slate-400 text-xs">Loading document content...</div>
              ) : selectedDocId ? (
                <textarea
                  value={docContent}
                  onChange={(e) => setDocContent(e.target.value)}
                  placeholder="Start typing your document contents here..."
                  className="flex-1 bg-black/40 border border-white/10 rounded-xl p-4 text-white font-mono text-xs leading-relaxed resize-none focus:border-blue-400 focus:outline-none"
                />
              ) : (
                <div className="flex-1 flex flex-col items-center justify-center text-slate-500 space-y-2">
                  <FileText className="w-12 h-12 stroke-1 text-slate-600 animate-pulse" />
                  <span className="text-xs font-semibold">No Google Doc open for editing</span>
                  <span className="text-[11px] text-slate-600">Choose a document from your Google Drive sidebar.</span>
                </div>
              )}
            </div>
          </main>
        </div>
      ) : (
        /* Drive Agent & Storage Analytics View */
        <div className="flex-1 flex flex-col p-6 overflow-y-auto space-y-6 bg-slate-950">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-lg font-bold text-white flex items-center gap-2">
                <Bot className="w-5 h-5 text-cyan-400" />
                <span>Drive Agent & Storage Analytics</span>
              </h2>
              <p className="text-xs text-slate-400">
                Autonomous drive intelligence analyzing file structure, recent uploads, and storage space distribution.
              </p>
            </div>
            <span className="px-3 py-1 rounded-xl bg-cyan-500/10 border border-cyan-500/30 text-cyan-300 text-xs font-mono">
              Agent Status: Active
            </span>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {/* Storage Pie Chart */}
            <div className="p-6 rounded-2xl bg-slate-900/70 border border-cyan-500/30 shadow-xl flex flex-col items-center justify-center min-h-[320px]">
              <h3 className="text-xs font-bold text-slate-200 mb-2 uppercase tracking-wider self-start">
                Drive Space Distribution by File Type
              </h3>
              {chartData.length === 0 ? (
                <div className="text-xs text-slate-500 my-auto">No file data available.</div>
              ) : (
                <div className="w-full h-64">
                  <ResponsiveContainer width="100%" height="100%">
                    <PieChart>
                      <Pie
                        data={chartData}
                        cx="50%"
                        cy="50%"
                        innerRadius={60}
                        outerRadius={90}
                        paddingAngle={5}
                        dataKey="value"
                        label={({ name, percent }) => `${name} (${(((percent as number) || 0) * 100).toFixed(0)}%)`}
                      >
                        {chartData.map((entry, index) => (
                          <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
                        ))}
                      </Pie>
                      <Tooltip contentStyle={{ backgroundColor: '#0f172a', borderColor: '#334155', borderRadius: '8px', fontSize: '12px' }} />
                    </PieChart>
                  </ResponsiveContainer>
                </div>
              )}
            </div>

            {/* Folder & Recent Files Insights */}
            <div className="p-6 rounded-2xl bg-slate-900/70 border-white/10 border space-y-4 shadow-xl flex flex-col">
              <h3 className="text-xs font-bold text-slate-200 uppercase tracking-wider flex items-center gap-2">
                <Folder className="w-4 h-4 text-cyan-400" />
                <span>Recent Files & Folder Telemetry ({files.length})</span>
              </h3>

              <div className="flex-1 overflow-y-auto space-y-2 pr-1 max-h-[260px]">
                {files.slice(0, 10).map((f) => (
                  <div key={f.id} className="p-2.5 rounded-xl bg-black/40 border border-white/5 flex items-center justify-between text-xs">
                    <div className="flex items-center space-x-2 truncate">
                      <FileText className="w-3.5 h-3.5 text-cyan-400 shrink-0" />
                      <span className="truncate text-slate-200">{f.name}</span>
                    </div>
                    <span className="text-[10px] font-mono text-slate-400 uppercase bg-white/5 px-2 py-0.5 rounded">
                      {f.mimeType?.split('.').pop() || 'file'}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
