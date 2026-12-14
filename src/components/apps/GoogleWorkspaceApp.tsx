import React, { useState, useEffect, useCallback } from 'react';
import {
  FolderKanban,
  FileText,
  LogOut,
  Search,
  Plus,
  RefreshCw,
  Trash2,
  HardDrive,
  FileEdit,
  Bot,
  Save,
  Folder,
  Mail,
  Calendar as CalendarIcon,
  StickyNote,
  Send,
  Pin,
  Clock,
  MapPin,
  AlertTriangle,
  X,
  ExternalLink,
  Inbox,
  Check,
  Info,
} from 'lucide-react';
import { signInWithPopup, onAuthStateChanged, User } from 'firebase/auth';
import { auth, GoogleAuthProvider } from '../../firebase/config';
import { useFirebase, KeepNoteItem } from '../../firebase/FirebaseContext';
import { soundEngine } from '../../utils/audio';
import { PieChart, Pie, Cell, Tooltip, ResponsiveContainer } from 'recharts';

const workspaceProvider = new GoogleAuthProvider();
workspaceProvider.setCustomParameters({ prompt: 'select_account' });
workspaceProvider.addScope('https://www.googleapis.com/auth/drive');
workspaceProvider.addScope('https://www.googleapis.com/auth/documents');
workspaceProvider.addScope('https://mail.google.com/');
workspaceProvider.addScope('https://www.googleapis.com/auth/gmail.readonly');
workspaceProvider.addScope('https://www.googleapis.com/auth/gmail.send');
workspaceProvider.addScope('https://www.googleapis.com/auth/gmail.modify');
workspaceProvider.addScope('https://www.googleapis.com/auth/calendar');
workspaceProvider.addScope('https://www.googleapis.com/auth/calendar.events');

let isSigningIn = false;
// In-memory cache ONLY (never persisted to localStorage or sessionStorage)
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
    const result = await signInWithPopup(auth, workspaceProvider);
    const credential = GoogleAuthProvider.credentialFromResult(result);
    if (!credential?.accessToken) {
      throw new Error('Failed to obtain Google Workspace access token.');
    }
    cachedAccessToken = credential.accessToken;
    return { user: result.user, accessToken: cachedAccessToken };
  } catch (error) {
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

interface GmailMessage {
  id: string;
  threadId: string;
  snippet: string;
  subject: string;
  from: string;
  to: string;
  date: string;
  body: string;
  unread: boolean;
}

interface CalendarEvent {
  id: string;
  summary: string;
  description?: string;
  location?: string;
  htmlLink?: string;
  start: { dateTime?: string; date?: string };
  end: { dateTime?: string; date?: string };
}

interface ConfirmDialogState {
  title: string;
  description: string;
  confirmLabel: string;
  destructive?: boolean;
  onConfirm: () => Promise<void> | void;
}

const COLORS = ['#3b82f6', '#10b981', '#f59e0b', '#ec4899', '#8b5cf6', '#06b6d4'];

const NOTE_COLOR_CLASSES: Record<string, string> = {
  slate: 'bg-slate-900/80 border-white/10',
  amber: 'bg-amber-950/50 border-amber-500/30',
  emerald: 'bg-emerald-950/50 border-emerald-500/30',
  blue: 'bg-blue-950/50 border-blue-500/30',
  rose: 'bg-rose-950/50 border-rose-500/30',
};

function decodeBase64Url(data: string): string {
  try {
    const normalized = data.replace(/-/g, '+').replace(/_/g, '/');
    const binary = atob(normalized);
    const bytes = Uint8Array.from(binary, (c) => c.charCodeAt(0));
    return new TextDecoder().decode(bytes);
  } catch {
    return '';
  }
}

function encodeBase64Url(str: string): string {
  const bytes = new TextEncoder().encode(str);
  let binary = '';
  bytes.forEach((b) => {
    binary += String.fromCharCode(b);
  });
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function extractEmailBody(payload: any): string {
  if (!payload) return '';
  if (payload.body?.data) {
    return decodeBase64Url(payload.body.data);
  }
  if (Array.isArray(payload.parts)) {
    const plain = payload.parts.find((p: any) => p.mimeType === 'text/plain' && p.body?.data);
    if (plain) return decodeBase64Url(plain.body.data);
    for (const part of payload.parts) {
      const nested = extractEmailBody(part);
      if (nested) return nested;
    }
  }
  return '';
}

export const GoogleWorkspaceApp: React.FC<GoogleWorkspaceAppProps> = ({ onShowToast }) => {
  const { user: firebaseUser, fetchNotes, saveNote, deleteNote } = useFirebase();

  const [needsAuth, setNeedsAuth] = useState<boolean>(true);
  const [user, setUser] = useState<User | null>(null);
  const [token, setToken] = useState<string | null>(null);
  const [isLoggingIn, setIsLoggingIn] = useState<boolean>(false);
  const [activeTab, setActiveTab] = useState<'editor' | 'agent' | 'gmail' | 'calendar' | 'keep'>('editor');
  const [confirmDialog, setConfirmDialog] = useState<ConfirmDialogState | null>(null);
  const [isConfirmExecuting, setIsConfirmExecuting] = useState<boolean>(false);

  // Drive & Docs state
  const [files, setFiles] = useState<DriveFile[]>([]);
  const [selectedDocId, setSelectedDocId] = useState<string | null>(null);
  const [selectedNonDocFile, setSelectedNonDocFile] = useState<DriveFile | null>(null);
  const [docContent, setDocContent] = useState<string>('');
  const [docTitle, setDocTitle] = useState<string>('');
  const [isLoadingFiles, setIsLoadingFiles] = useState<boolean>(false);
  const [isLoadingDoc, setIsLoadingDoc] = useState<boolean>(false);
  const [isSavingDoc, setIsSavingDoc] = useState<boolean>(false);
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [newDocTitle, setNewDocTitle] = useState<string>('');
  const [isCreatingDoc, setIsCreatingDoc] = useState<boolean>(false);

  // Gmail state
  const [messages, setMessages] = useState<GmailMessage[]>([]);
  const [selectedMessage, setSelectedMessage] = useState<GmailMessage | null>(null);
  const [gmailQuery, setGmailQuery] = useState<string>('');
  const [isLoadingGmail, setIsLoadingGmail] = useState<boolean>(false);
  const [showCompose, setShowCompose] = useState<boolean>(false);
  const [composeTo, setComposeTo] = useState<string>('');
  const [composeSubject, setComposeSubject] = useState<string>('');
  const [composeBody, setComposeBody] = useState<string>('');

  // Calendar state
  const [events, setEvents] = useState<CalendarEvent[]>([]);
  const [isLoadingCalendar, setIsLoadingCalendar] = useState<boolean>(false);
  const [showEventModal, setShowEventModal] = useState<boolean>(false);
  const [editingEventId, setEditingEventId] = useState<string | null>(null);
  const [eventSummary, setEventSummary] = useState<string>('');
  const [eventStart, setEventStart] = useState<string>('');
  const [eventEnd, setEventEnd] = useState<string>('');
  const [eventLocation, setEventLocation] = useState<string>('');
  const [eventDescription, setEventDescription] = useState<string>('');

  // Keep / Notes state (Firestore backed)
  const [notes, setNotes] = useState<KeepNoteItem[]>([]);
  const [isLoadingNotes, setIsLoadingNotes] = useState<boolean>(false);
  const [noteTitle, setNoteTitle] = useState<string>('');
  const [noteBody, setNoteBody] = useState<string>('');
  const [noteColor, setNoteColor] = useState<string>('slate');
  const [editingNoteId, setEditingNoteId] = useState<string | null>(null);

  const fetchDriveFiles = useCallback(
    async (accessToken: string) => {
      setIsLoadingFiles(true);
      try {
        const res = await fetch(
          'https://www.googleapis.com/drive/v3/files?pageSize=50&fields=files(id,name,mimeType,size,webViewLink)',
          { headers: { Authorization: `Bearer ${accessToken}` } }
        );
        if (!res.ok) throw new Error('Failed to fetch Google Drive files');
        const data = await res.json();
        setFiles(data.files || []);
      } catch (err: any) {
        console.error('Error fetching files:', err);
        onShowToast?.('Drive Error', err.message || 'Could not load Drive files.', 'warn');
      } finally {
        setIsLoadingFiles(false);
      }
    },
    [onShowToast]
  );

  const fetchGmailMessages = useCallback(
    async (accessToken: string, queryText = '') => {
      setIsLoadingGmail(true);
      try {
        const params = new URLSearchParams({ maxResults: '15' });
        if (queryText.trim()) params.set('q', queryText.trim());
        const listRes = await fetch(
          `https://gmail.googleapis.com/gmail/v1/users/me/messages?${params.toString()}`,
          { headers: { Authorization: `Bearer ${accessToken}` } }
        );
        if (!listRes.ok) throw new Error('Failed to list Gmail messages');
        const listData = await listRes.json();
        const refs: { id: string }[] = listData.messages || [];
        const details = await Promise.all(
          refs.slice(0, 12).map(async (ref) => {
            const msgRes = await fetch(
              `https://gmail.googleapis.com/gmail/v1/users/me/messages/${ref.id}?format=full`,
              { headers: { Authorization: `Bearer ${accessToken}` } }
            );
            if (!msgRes.ok) return null;
            const m = await msgRes.json();
            const headers: { name: string; value: string }[] = m.payload?.headers || [];
            const getHeader = (name: string) =>
              headers.find((h) => h.name.toLowerCase() === name.toLowerCase())?.value || '';
            return {
              id: m.id,
              threadId: m.threadId,
              snippet: m.snippet || '',
              subject: getHeader('Subject') || '(No Subject)',
              from: getHeader('From') || 'Unknown Sender',
              to: getHeader('To') || '',
              date: getHeader('Date') || '',
              body: extractEmailBody(m.payload) || m.snippet || '',
              unread: Array.isArray(m.labelIds) && m.labelIds.includes('UNREAD'),
            } as GmailMessage;
          })
        );
        setMessages(details.filter((x): x is GmailMessage => x !== null));
      } catch (err: any) {
        console.error('Gmail error:', err);
        onShowToast?.('Gmail Error', err.message || 'Could not load Gmail messages.', 'warn');
      } finally {
        setIsLoadingGmail(false);
      }
    },
    [onShowToast]
  );

  const fetchCalendarEvents = useCallback(
    async (accessToken: string) => {
      setIsLoadingCalendar(true);
      try {
        const nowIso = new Date().toISOString();
        const res = await fetch(
          `https://calendar.googleapis.com/calendar/v3/calendars/primary/events?timeMin=${encodeURIComponent(
            nowIso
          )}&maxResults=25&singleEvents=true&orderBy=startTime`,
          { headers: { Authorization: `Bearer ${accessToken}` } }
        );
        if (!res.ok) throw new Error('Failed to fetch Google Calendar events');
        const data = await res.json();
        setEvents(data.items || []);
      } catch (err: any) {
        console.error('Calendar error:', err);
        onShowToast?.('Calendar Error', err.message || 'Could not load Calendar events.', 'warn');
      } finally {
        setIsLoadingCalendar(false);
      }
    },
    [onShowToast]
  );

  const loadFirestoreNotes = useCallback(async () => {
    if (!firebaseUser) return;
    setIsLoadingNotes(true);
    try {
      const list = await fetchNotes();
      setNotes(
        list.sort((a, b) => Number(b.pinned) - Number(a.pinned))
      );
    } catch (err: any) {
      console.error('Notes fetch error:', err);
    } finally {
      setIsLoadingNotes(false);
    }
  }, [firebaseUser, fetchNotes]);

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
  }, [fetchDriveFiles]);

  useEffect(() => {
    if (firebaseUser) {
      loadFirestoreNotes();
    } else {
      setNotes([]);
    }
  }, [firebaseUser, loadFirestoreNotes]);

  useEffect(() => {
    if (!token) return;
    if (activeTab === 'gmail' && messages.length === 0) {
      fetchGmailMessages(token, gmailQuery);
    } else if (activeTab === 'calendar' && events.length === 0) {
      fetchCalendarEvents(token);
    }
  }, [activeTab, token, messages.length, events.length, fetchGmailMessages, fetchCalendarEvents, gmailQuery]);

  const handleLogin = async () => {
    setIsLoggingIn(true);
    try {
      const result = await googleSignIn();
      if (result) {
        setUser(result.user);
        setToken(result.accessToken);
        setNeedsAuth(false);
        soundEngine.playSfx('success');
        onShowToast?.(
          'Google Workspace',
          'Signed in with Drive, Docs, Gmail & Calendar access.',
          'success'
        );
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
    setMessages([]);
    setEvents([]);
    setSelectedDocId(null);
    setSelectedNonDocFile(null);
    setDocContent('');
    soundEngine.playSfx('click');
    onShowToast?.('Google Workspace', 'Signed out successfully.', 'info');
  };

  const runConfirmedAction = async () => {
    if (!confirmDialog) return;
    setIsConfirmExecuting(true);
    try {
      await confirmDialog.onConfirm();
      setConfirmDialog(null);
    } finally {
      setIsConfirmExecuting(false);
    }
  };

  // --- Drive & Docs Handlers ---
  const fetchDocDetails = async (file: DriveFile) => {
    if (!token) return;
    setDocTitle(file.name);
    if (file.mimeType !== 'application/vnd.google-apps.document') {
      setSelectedDocId(null);
      setSelectedNonDocFile(file);
      return;
    }

    setSelectedNonDocFile(null);
    setSelectedDocId(file.id);
    setIsLoadingDoc(true);
    try {
      const res = await fetch(`https://docs.googleapis.com/v1/documents/${file.id}`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (!res.ok) throw new Error('Failed to fetch Google Doc content');
      const docData = await res.json();

      let text = '';
      const content = docData.body?.content || [];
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

  const handleSaveDoc = () => {
    if (!token || !selectedDocId) return;
    setConfirmDialog({
      title: 'Save Changes to Google Doc?',
      description: `Update and overwrite the body text of "${docTitle}" in Google Docs?`,
      confirmLabel: 'Save & Sync',
      onConfirm: async () => {
        setIsSavingDoc(true);
        try {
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
              deleteContentRange: {
                range: { startIndex: 1, endIndex },
              },
            });
          }
          if (docContent.length > 0) {
            requests.push({
              insertText: {
                text: docContent,
                location: { index: 1 },
              },
            });
          }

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
          onShowToast?.('Google Docs', `Synced edits to "${docTitle}"`, 'success');
        } catch (err: any) {
          console.error('Error saving doc:', err);
          onShowToast?.('Save Error', err.message, 'warn');
        } finally {
          setIsSavingDoc(false);
        }
      },
    });
  };

  const handleCreateDoc = (e: React.FormEvent) => {
    e.preventDefault();
    if (!token || !newDocTitle.trim()) return;
    const titleToCreate = newDocTitle.trim();
    setConfirmDialog({
      title: 'Create New Google Doc?',
      description: `Create a new Google Document titled "${titleToCreate}" in your Google Drive?`,
      confirmLabel: 'Create Document',
      onConfirm: async () => {
        setIsCreatingDoc(true);
        try {
          const res = await fetch('https://www.googleapis.com/drive/v3/files', {
            method: 'POST',
            headers: {
              Authorization: `Bearer ${token}`,
              'Content-Type': 'application/json',
            },
            body: JSON.stringify({
              name: titleToCreate,
              mimeType: 'application/vnd.google-apps.document',
            }),
          });
          if (!res.ok) throw new Error('Failed to create Google Doc');
          const newFile = await res.json();
          setNewDocTitle('');
          soundEngine.playSfx('success');
          onShowToast?.('Google Docs', `Created doc "${newFile.name}"`, 'success');
          fetchDriveFiles(token);
        } catch (err: any) {
          console.error('Error creating doc:', err);
          onShowToast?.('Creation Error', err.message, 'warn');
        } finally {
          setIsCreatingDoc(false);
        }
      },
    });
  };

  const handleDeleteFile = (fileId: string, fileName: string) => {
    if (!token) return;
    setConfirmDialog({
      title: 'Delete Google Drive File?',
      description: `Permanently delete "${fileName}" from Google Drive? This action cannot be undone.`,
      confirmLabel: 'Delete File',
      destructive: true,
      onConfirm: async () => {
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
      },
    });
  };

  // --- Gmail Handlers ---
  const handleSendEmail = (e: React.FormEvent) => {
    e.preventDefault();
    if (!token || !composeTo.trim() || !composeSubject.trim()) return;
    const recipient = composeTo.trim();
    const subject = composeSubject.trim();
    const bodyText = composeBody;

    setConfirmDialog({
      title: 'Send Email via Gmail?',
      description: `Send email titled "${subject}" to "${recipient}"?`,
      confirmLabel: 'Send Email',
      onConfirm: async () => {
        try {
          const rawMessage = [
            `To: ${recipient}`,
            `Subject: ${subject}`,
            'Content-Type: text/plain; charset="UTF-8"',
            '',
            bodyText,
          ].join('\r\n');
          const res = await fetch('https://gmail.googleapis.com/gmail/v1/users/me/messages/send', {
            method: 'POST',
            headers: {
              Authorization: `Bearer ${token}`,
              'Content-Type': 'application/json',
            },
            body: JSON.stringify({ raw: encodeBase64Url(rawMessage) }),
          });
          if (!res.ok) throw new Error('Failed to send Gmail message');
          setShowCompose(false);
          setComposeTo('');
          setComposeSubject('');
          setComposeBody('');
          soundEngine.playSfx('success');
          onShowToast?.('Gmail', `Email sent to ${recipient}`, 'success');
          fetchGmailMessages(token, gmailQuery);
        } catch (err: any) {
          onShowToast?.('Gmail Error', err.message || 'Could not send email.', 'warn');
        }
      },
    });
  };

  const handleTrashMessage = (msg: GmailMessage) => {
    if (!token) return;
    setConfirmDialog({
      title: 'Move Email to Trash?',
      description: `Move "${msg.subject}" from ${msg.from} to Gmail Trash?`,
      confirmLabel: 'Move to Trash',
      destructive: true,
      onConfirm: async () => {
        try {
          const res = await fetch(
            `https://gmail.googleapis.com/gmail/v1/users/me/messages/${msg.id}/trash`,
            {
              method: 'POST',
              headers: { Authorization: `Bearer ${token}` },
            }
          );
          if (!res.ok) throw new Error('Failed to trash Gmail message');
          soundEngine.playSfx('click');
          onShowToast?.('Gmail', 'Message moved to Trash.', 'info');
          if (selectedMessage?.id === msg.id) setSelectedMessage(null);
          fetchGmailMessages(token, gmailQuery);
        } catch (err: any) {
          onShowToast?.('Gmail Error', err.message, 'warn');
        }
      },
    });
  };

  // --- Calendar Handlers ---
  const openCreateEventModal = () => {
    const startDefault = new Date(Date.now() + 3600000);
    const endDefault = new Date(Date.now() + 7200000);
    const toLocalInput = (d: Date) =>
      new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 16);
    setEditingEventId(null);
    setEventSummary('');
    setEventStart(toLocalInput(startDefault));
    setEventEnd(toLocalInput(endDefault));
    setEventLocation('');
    setEventDescription('');
    setShowEventModal(true);
  };

  const openEditEventModal = (ev: CalendarEvent) => {
    const toLocalInput = (iso?: string) => {
      if (!iso) return '';
      const d = new Date(iso);
      return new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 16);
    };
    setEditingEventId(ev.id);
    setEventSummary(ev.summary || '');
    setEventStart(toLocalInput(ev.start?.dateTime || ev.start?.date));
    setEventEnd(toLocalInput(ev.end?.dateTime || ev.end?.date));
    setEventLocation(ev.location || '');
    setEventDescription(ev.description || '');
    setShowEventModal(true);
  };

  const handleSaveCalendarEvent = (e: React.FormEvent) => {
    e.preventDefault();
    if (!token || !eventSummary.trim() || !eventStart || !eventEnd) return;
    const isUpdate = Boolean(editingEventId);
    const summaryText = eventSummary.trim();

    setConfirmDialog({
      title: isUpdate ? 'Update Calendar Event?' : 'Create Calendar Event?',
      description: `${isUpdate ? 'Update' : 'Create'} event "${summaryText}" on your primary Google Calendar?`,
      confirmLabel: isUpdate ? 'Update Event' : 'Create Event',
      onConfirm: async () => {
        try {
          const payload = {
            summary: summaryText,
            location: eventLocation.trim() || undefined,
            description: eventDescription.trim() || undefined,
            start: { dateTime: new Date(eventStart).toISOString() },
            end: { dateTime: new Date(eventEnd).toISOString() },
          };
          const url = isUpdate
            ? `https://calendar.googleapis.com/calendar/v3/calendars/primary/events/${editingEventId}`
            : 'https://calendar.googleapis.com/calendar/v3/calendars/primary/events';
          const res = await fetch(url, {
            method: isUpdate ? 'PATCH' : 'POST',
            headers: {
              Authorization: `Bearer ${token}`,
              'Content-Type': 'application/json',
            },
            body: JSON.stringify(payload),
          });
          if (!res.ok) throw new Error(`Failed to ${isUpdate ? 'update' : 'create'} calendar event`);
          setShowEventModal(false);
          soundEngine.playSfx('success');
          onShowToast?.('Google Calendar', `Event "${summaryText}" saved.`, 'success');
          fetchCalendarEvents(token);
        } catch (err: any) {
          onShowToast?.('Calendar Error', err.message, 'warn');
        }
      },
    });
  };

  const handleDeleteCalendarEvent = (ev: CalendarEvent) => {
    if (!token) return;
    setConfirmDialog({
      title: 'Delete Calendar Event?',
      description: `Permanently delete "${ev.summary}" from your primary Google Calendar?`,
      confirmLabel: 'Delete Event',
      destructive: true,
      onConfirm: async () => {
        try {
          const res = await fetch(
            `https://calendar.googleapis.com/calendar/v3/calendars/primary/events/${ev.id}`,
            {
              method: 'DELETE',
              headers: { Authorization: `Bearer ${token}` },
            }
          );
          if (!res.ok && res.status !== 204) throw new Error('Failed to delete calendar event');
          soundEngine.playSfx('click');
          onShowToast?.('Google Calendar', `Deleted "${ev.summary}"`, 'info');
          fetchCalendarEvents(token);
        } catch (err: any) {
          onShowToast?.('Calendar Error', err.message, 'warn');
        }
      },
    });
  };

  // --- Keep Notes Handlers (Firestore Backed + Enterprise Sync Option) ---
  const handleSaveKeepNote = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!firebaseUser) {
      onShowToast?.('Sign In Required', 'Please sign in with Google to save notes to Firebase.', 'warn');
      return;
    }
    if (!noteTitle.trim() && !noteBody.trim()) return;

    const noteObj: KeepNoteItem = {
      id: editingNoteId || `note_${Date.now()}`,
      title: noteTitle.trim() || 'Untitled Note',
      content: noteBody,
      color: noteColor,
      pinned: notes.find((n) => n.id === editingNoteId)?.pinned ?? false,
    };

    try {
      await saveNote(noteObj);
      setEditingNoteId(null);
      setNoteTitle('');
      setNoteBody('');
      setNoteColor('slate');
      soundEngine.playSfx('success');
      onShowToast?.('Keep Notes', 'Note saved to Cloud Firestore.', 'success');
      await loadFirestoreNotes();
    } catch (err: any) {
      onShowToast?.('Save Error', err.message || 'Could not save note.', 'warn');
    }
  };

  const handleTogglePinNote = async (note: KeepNoteItem) => {
    await saveNote({ ...note, pinned: !note.pinned });
    await loadFirestoreNotes();
  };

  const handleDeleteKeepNote = (note: KeepNoteItem) => {
    setConfirmDialog({
      title: 'Delete Note?',
      description: `Delete note "${note.title}" from Cloud Firestore?`,
      confirmLabel: 'Delete Note',
      destructive: true,
      onConfirm: async () => {
        await deleteNote(note.id);
        if (editingNoteId === note.id) {
          setEditingNoteId(null);
          setNoteTitle('');
          setNoteBody('');
        }
        soundEngine.playSfx('click');
        onShowToast?.('Keep Notes', 'Note deleted.', 'info');
        await loadFirestoreNotes();
      },
    });
  };

  const handleSyncEnterpriseKeep = async () => {
    if (!token) {
      onShowToast?.('Sign In Required', 'Connect Google Workspace first.', 'warn');
      return;
    }
    try {
      const res = await fetch('https://keep.googleapis.com/v1/notes', {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (!res.ok) {
        onShowToast?.(
          'Enterprise Keep API Restricted',
          'Google Keep REST API requires an Enterprise Workspace domain-wide delegation account. Notes remain synced via Cloud Firestore.',
          'info'
        );
        return;
      }
      const data = await res.json();
      const apiNotes: any[] = data.notes || [];
      for (const n of apiNotes.slice(0, 10)) {
        const id = `keep_${String(n.name || Date.now()).replace(/[^a-zA-Z0-9_-]/g, '_')}`;
        await saveNote({
          id,
          title: n.title || 'Imported Keep Note',
          content: n.body?.text?.text || '',
          color: 'amber',
          pinned: false,
        });
      }
      await loadFirestoreNotes();
      onShowToast?.('Keep Sync', `Imported ${apiNotes.length} Enterprise Keep note(s).`, 'success');
    } catch {
      onShowToast?.(
        'Keep Notes',
        'Google Keep API is unavailable on consumer accounts; Firestore Keep Notes are active.',
        'info'
      );
    }
  };

  if (needsAuth && activeTab !== 'keep') {
    return (
      <div className="flex-1 flex flex-col items-center justify-center h-full p-8 bg-slate-950 text-slate-100 font-sans select-none text-center">
        <div className="max-w-md p-8 rounded-3xl bg-slate-900/80 border border-blue-500/30 shadow-2xl space-y-6 backdrop-blur-xl">
          <div className="w-16 h-16 rounded-2xl bg-gradient-to-tr from-blue-600 via-indigo-600 to-cyan-500 mx-auto flex items-center justify-center shadow-lg shadow-blue-500/30">
            <FolderKanban className="w-8 h-8 text-white animate-pulse" />
          </div>
          <div className="space-y-2">
            <h2 className="text-xl font-bold text-white">Google Workspace Hub</h2>
            <p className="text-xs text-slate-400 leading-relaxed">
              Sign in with Google to access Google Drive, Google Docs, Gmail, and Google Calendar with permission, plus Cloud Firestore Keep Notes.
            </p>
          </div>

          <button
            onClick={handleLogin}
            disabled={isLoggingIn}
            className="w-full flex items-center justify-center space-x-3 py-3 px-4 rounded-xl bg-white hover:bg-slate-100 text-slate-900 font-semibold text-xs shadow-lg transition-all active:scale-95 cursor-pointer disabled:opacity-50"
          >
            <svg className="w-4 h-4" viewBox="0 0 48 48">
              <path fill="#EA4335" d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z" />
              <path fill="#4285F4" d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z" />
              <path fill="#FBBC05" d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z" />
              <path fill="#34A853" d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z" />
            </svg>
            <span>{isLoggingIn ? 'Connecting to Google...' : 'Sign in with Google'}</span>
          </button>

          {firebaseUser && (
            <button
              onClick={() => setActiveTab('keep')}
              className="w-full py-2 px-3 rounded-xl bg-amber-500/15 hover:bg-amber-500/25 border border-amber-500/30 text-amber-300 text-xs font-medium cursor-pointer"
            >
              Open Firestore Keep Notes
            </button>
          )}
        </div>
      </div>
    );
  }

  const filteredFiles = files.filter((f) => f.name.toLowerCase().includes(searchQuery.toLowerCase()));

  const typeCounts: Record<string, number> = {
    'Google Docs': 0,
    Folders: 0,
    Spreadsheets: 0,
    'Images & Media': 0,
    'Other Files': 0,
  };

  files.forEach((f) => {
    if (f.mimeType === 'application/vnd.google-apps.document') typeCounts['Google Docs']++;
    else if (f.mimeType === 'application/vnd.google-apps.folder') typeCounts.Folders++;
    else if (f.mimeType?.includes('spreadsheet')) typeCounts.Spreadsheets++;
    else if (f.mimeType?.includes('image') || f.mimeType?.includes('video')) typeCounts['Images & Media']++;
    else typeCounts['Other Files']++;
  });

  const chartData = Object.entries(typeCounts)
    .filter(([, count]) => count > 0)
    .map(([name, value]) => ({ name, value }));

  return (
    <div className="relative flex-1 flex flex-col h-full bg-slate-950 text-slate-100 font-sans select-none overflow-hidden">
      {/* Header */}
      <header className="h-14 bg-slate-900/90 border-b border-blue-500/20 px-4 flex items-center justify-between shrink-0 backdrop-blur-xl gap-2">
        <div className="flex items-center space-x-3 min-w-0">
          <div className="p-2 rounded-xl bg-gradient-to-tr from-blue-600 via-indigo-600 to-cyan-500 text-white shadow-lg shadow-blue-500/30 border border-blue-400/35 shrink-0">
            <HardDrive className="w-4 h-4" />
          </div>
          <div className="min-w-0">
            <h1 className="text-sm font-black tracking-wide text-white truncate">Google Workspace Hub</h1>
            <p className="text-[11px] text-slate-400 font-mono truncate">
              {user?.email || firebaseUser?.email || 'Authenticated Session'}
            </p>
          </div>
        </div>

        {/* Workspace Tabs */}
        <div className="flex items-center space-x-1 bg-black/40 p-1 rounded-xl border border-white/10 overflow-x-auto">
          <button
            onClick={() => setActiveTab('editor')}
            className={`px-2.5 py-1 rounded-lg text-xs font-medium transition-all cursor-pointer flex items-center gap-1.5 whitespace-nowrap ${
              activeTab === 'editor' ? 'bg-blue-600 text-white shadow' : 'text-slate-400 hover:text-white'
            }`}
          >
            <FileEdit className="w-3.5 h-3.5" />
            <span>Drive & Docs</span>
          </button>
          <button
            onClick={() => setActiveTab('gmail')}
            className={`px-2.5 py-1 rounded-lg text-xs font-medium transition-all cursor-pointer flex items-center gap-1.5 whitespace-nowrap ${
              activeTab === 'gmail' ? 'bg-rose-600 text-white shadow' : 'text-slate-400 hover:text-white'
            }`}
          >
            <Mail className="w-3.5 h-3.5" />
            <span>Gmail</span>
          </button>
          <button
            onClick={() => setActiveTab('calendar')}
            className={`px-2.5 py-1 rounded-lg text-xs font-medium transition-all cursor-pointer flex items-center gap-1.5 whitespace-nowrap ${
              activeTab === 'calendar' ? 'bg-emerald-600 text-white shadow' : 'text-slate-400 hover:text-white'
            }`}
          >
            <CalendarIcon className="w-3.5 h-3.5" />
            <span>Calendar</span>
          </button>
          <button
            onClick={() => setActiveTab('keep')}
            className={`px-2.5 py-1 rounded-lg text-xs font-medium transition-all cursor-pointer flex items-center gap-1.5 whitespace-nowrap ${
              activeTab === 'keep' ? 'bg-amber-600 text-white shadow' : 'text-slate-400 hover:text-white'
            }`}
          >
            <StickyNote className="w-3.5 h-3.5" />
            <span>Keep Notes</span>
          </button>
          <button
            onClick={() => setActiveTab('agent')}
            className={`px-2.5 py-1 rounded-lg text-xs font-medium transition-all cursor-pointer flex items-center gap-1.5 whitespace-nowrap ${
              activeTab === 'agent' ? 'bg-cyan-600 text-white shadow' : 'text-slate-400 hover:text-white'
            }`}
          >
            <Bot className="w-3.5 h-3.5" />
            <span>Drive Agent</span>
          </button>
        </div>

        <div className="flex items-center space-x-2 shrink-0">
          {token ? (
            <>
              <button
                onClick={() => {
                  if (activeTab === 'gmail') fetchGmailMessages(token, gmailQuery);
                  else if (activeTab === 'calendar') fetchCalendarEvents(token);
                  else if (activeTab === 'keep') loadFirestoreNotes();
                  else fetchDriveFiles(token);
                }}
                className="p-2 rounded-xl bg-white/5 hover:bg-white/10 text-slate-300 hover:text-white transition-colors cursor-pointer"
                title="Refresh"
              >
                <RefreshCw
                  className={`w-4 h-4 ${
                    isLoadingFiles || isLoadingGmail || isLoadingCalendar || isLoadingNotes ? 'animate-spin' : ''
                  }`}
                />
              </button>
              <button
                onClick={handleLogout}
                className="px-2.5 py-1.5 rounded-xl bg-white/10 hover:bg-rose-500/20 text-slate-300 hover:text-rose-300 text-xs font-medium transition-colors flex items-center gap-1.5 cursor-pointer"
              >
                <LogOut className="w-3.5 h-3.5" />
                <span>Sign Out</span>
              </button>
            </>
          ) : (
            <button
              onClick={handleLogin}
              disabled={isLoggingIn}
              className="px-3 py-1.5 rounded-xl bg-white text-slate-900 hover:bg-slate-100 text-xs font-semibold cursor-pointer"
            >
              {isLoggingIn ? 'Connecting...' : 'Sign in with Google'}
            </button>
          )}
        </div>
      </header>

      {/* Tab 1: Drive & Docs Editor */}
      {activeTab === 'editor' && (
        <div className="flex-1 flex overflow-hidden">
          <aside className="w-80 bg-slate-900/70 border-r border-white/10 flex flex-col shrink-0 p-4 space-y-4">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-slate-200 flex items-center gap-2">
                <FolderKanban className="w-4 h-4 text-blue-400" />
                <span>Google Drive Files</span>
              </span>
              <span className="text-[10px] text-slate-400 font-mono">{files.length} items</span>
            </div>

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
                  disabled={isCreatingDoc || !newDocTitle.trim()}
                  className="px-3 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 text-white text-xs font-bold transition-all cursor-pointer"
                >
                  {isCreatingDoc ? '...' : 'Create'}
                </button>
              </div>
            </form>

            <div className="flex-1 overflow-y-auto space-y-1.5 pt-2">
              {isLoadingFiles ? (
                <div className="text-center py-8 text-xs text-slate-400">Loading drive files...</div>
              ) : filteredFiles.length === 0 ? (
                <div className="text-center py-8 text-xs text-slate-500">No files found.</div>
              ) : (
                filteredFiles.map((file) => {
                  const isSelected = selectedDocId === file.id || selectedNonDocFile?.id === file.id;
                  const isDoc = file.mimeType === 'application/vnd.google-apps.document';
                  return (
                    <div
                      key={file.id}
                      onClick={() => fetchDocDetails(file)}
                      className={`p-3 rounded-xl border transition-all flex items-center justify-between cursor-pointer group ${
                        isSelected
                          ? 'bg-blue-600/20 border-blue-400 text-white shadow'
                          : 'bg-black/30 border-white/5 hover:bg-white/5 text-slate-300 hover:text-white'
                      }`}
                    >
                      <div className="flex items-center space-x-2.5 truncate">
                        {isDoc ? (
                          <FileText className="w-4 h-4 text-blue-400 shrink-0" />
                        ) : (
                          <HardDrive className="w-4 h-4 text-slate-400 shrink-0" />
                        )}
                        <span className="text-xs truncate font-medium">{file.name}</span>
                      </div>
                      <button
                        onClick={(e) => {
                          e.stopPropagation();
                          handleDeleteFile(file.id, file.name);
                        }}
                        className="p-1 rounded hover:bg-rose-500/20 text-slate-400 hover:text-rose-300 opacity-0 group-hover:opacity-100 transition-opacity cursor-pointer"
                        title="Delete File"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  );
                })
              )}
            </div>
          </aside>

          <main className="flex-1 flex flex-col bg-slate-950 p-6 overflow-hidden space-y-4">
            <div className="flex items-center justify-between pb-3 border-b border-white/10">
              <div>
                <h2 className="text-sm font-bold text-white flex items-center gap-2">
                  <FileEdit className="w-4 h-4 text-blue-400" />
                  <span>Google Docs Editor & Live API Sync</span>
                </h2>
                <p className="text-xs text-slate-400">
                  {selectedDocId
                    ? `Editing: ${docTitle}`
                    : selectedNonDocFile
                    ? `Inspecting: ${selectedNonDocFile.name}`
                    : 'Select a Google Doc from the sidebar to edit.'}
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
                <div className="flex-1 flex items-center justify-center text-slate-400 text-xs">
                  Loading document content...
                </div>
              ) : selectedDocId ? (
                <textarea
                  value={docContent}
                  onChange={(e) => setDocContent(e.target.value)}
                  placeholder="Start typing your document contents here..."
                  className="flex-1 bg-black/40 border border-white/10 rounded-xl p-4 text-white font-mono text-xs leading-relaxed resize-none focus:border-blue-400 focus:outline-none"
                />
              ) : selectedNonDocFile ? (
                <div className="flex-1 flex flex-col items-center justify-center text-slate-300 space-y-3">
                  <HardDrive className="w-10 h-10 text-blue-400" />
                  <div className="text-sm font-semibold">{selectedNonDocFile.name}</div>
                  <div className="text-xs text-slate-400 font-mono">{selectedNonDocFile.mimeType}</div>
                  {selectedNonDocFile.webViewLink && (
                    <a
                      href={selectedNonDocFile.webViewLink}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-500 text-white text-xs font-semibold flex items-center gap-2"
                    >
                      <ExternalLink className="w-3.5 h-3.5" />
                      <span>Open in Google Drive</span>
                    </a>
                  )}
                </div>
              ) : (
                <div className="flex-1 flex flex-col items-center justify-center text-slate-500 space-y-2">
                  <FileText className="w-12 h-12 stroke-1 text-slate-600" />
                  <span className="text-xs font-semibold">No Google Doc open for editing</span>
                  <span className="text-[11px] text-slate-600">Choose a document from your Google Drive sidebar.</span>
                </div>
              )}
            </div>
          </main>
        </div>
      )}

      {/* Tab 2: Gmail */}
      {activeTab === 'gmail' && (
        <div className="flex-1 flex overflow-hidden">
          <aside className="w-80 bg-slate-900/70 border-r border-white/10 flex flex-col shrink-0 p-4 space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-slate-200 flex items-center gap-2">
                <Inbox className="w-4 h-4 text-rose-400" />
                <span>Gmail Inbox</span>
              </span>
              <button
                onClick={() => setShowCompose(true)}
                className="px-2.5 py-1 rounded-lg bg-rose-600 hover:bg-rose-500 text-white text-xs font-semibold flex items-center gap-1 cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Compose</span>
              </button>
            </div>

            <form
              onSubmit={(e) => {
                e.preventDefault();
                if (token) fetchGmailMessages(token, gmailQuery);
              }}
              className="flex space-x-2"
            >
              <div className="relative flex-1">
                <Search className="absolute left-3 top-2.5 w-3.5 h-3.5 text-slate-400" />
                <input
                  type="text"
                  placeholder="Search Gmail (e.g. is:unread)"
                  value={gmailQuery}
                  onChange={(e) => setGmailQuery(e.target.value)}
                  className="w-full bg-black/50 border border-white/10 rounded-xl pl-9 pr-3 py-2 text-xs text-white placeholder-slate-500 focus:border-rose-400 focus:outline-none"
                />
              </div>
            </form>

            <div className="flex-1 overflow-y-auto space-y-1.5">
              {isLoadingGmail ? (
                <div className="text-center py-8 text-xs text-slate-400">Loading Gmail messages...</div>
              ) : messages.length === 0 ? (
                <div className="text-center py-8 text-xs text-slate-500">No messages found.</div>
              ) : (
                messages.map((msg) => (
                  <div
                    key={msg.id}
                    onClick={() => {
                      setShowCompose(false);
                      setSelectedMessage(msg);
                    }}
                    className={`p-3 rounded-xl border transition-all cursor-pointer space-y-1 ${
                      selectedMessage?.id === msg.id
                        ? 'bg-rose-600/20 border-rose-400 text-white'
                        : 'bg-black/30 border-white/5 hover:bg-white/5 text-slate-300'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className={`text-xs truncate ${msg.unread ? 'font-bold text-white' : 'font-medium'}`}>
                        {msg.subject}
                      </span>
                      {msg.unread && <span className="w-2 h-2 rounded-full bg-rose-400 shrink-0" />}
                    </div>
                    <div className="text-[11px] text-slate-400 truncate">{msg.from}</div>
                    <div className="text-[10px] text-slate-500 line-clamp-2">{msg.snippet}</div>
                  </div>
                ))
              )}
            </div>
          </aside>

          <main className="flex-1 flex flex-col bg-slate-950 p-6 overflow-y-auto">
            {showCompose ? (
              <form onSubmit={handleSendEmail} className="max-w-2xl w-full mx-auto space-y-4 bg-slate-900/70 border border-white/10 rounded-2xl p-6">
                <div className="flex items-center justify-between border-b border-white/10 pb-3">
                  <h2 className="text-sm font-bold text-white flex items-center gap-2">
                    <Send className="w-4 h-4 text-rose-400" />
                    <span>Compose Email</span>
                  </h2>
                  <button
                    type="button"
                    onClick={() => setShowCompose(false)}
                    className="text-slate-400 hover:text-white cursor-pointer"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>

                <div className="space-y-3">
                  <input
                    type="email"
                    required
                    placeholder="Recipient email (To)"
                    value={composeTo}
                    onChange={(e) => setComposeTo(e.target.value)}
                    className="w-full bg-black/50 border border-white/10 rounded-xl px-3 py-2 text-xs text-white focus:border-rose-400 focus:outline-none"
                  />
                  <input
                    type="text"
                    required
                    placeholder="Subject"
                    value={composeSubject}
                    onChange={(e) => setComposeSubject(e.target.value)}
                    className="w-full bg-black/50 border border-white/10 rounded-xl px-3 py-2 text-xs text-white focus:border-rose-400 focus:outline-none"
                  />
                  <textarea
                    rows={10}
                    placeholder="Write your message..."
                    value={composeBody}
                    onChange={(e) => setComposeBody(e.target.value)}
                    className="w-full bg-black/50 border border-white/10 rounded-xl p-3 text-xs text-white resize-none focus:border-rose-400 focus:outline-none"
                  />
                </div>

                <div className="flex justify-end space-x-2">
                  <button
                    type="button"
                    onClick={() => setShowCompose(false)}
                    className="px-4 py-2 rounded-xl bg-white/5 hover:bg-white/10 text-xs text-slate-300 cursor-pointer"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    className="px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-500 text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer"
                  >
                    <Send className="w-3.5 h-3.5" />
                    <span>Send Message</span>
                  </button>
                </div>
              </form>
            ) : selectedMessage ? (
              <div className="space-y-4 bg-slate-900/60 border border-white/10 rounded-2xl p-6 flex-1 flex flex-col overflow-hidden">
                <div className="flex items-start justify-between gap-4 border-b border-white/10 pb-4">
                  <div className="space-y-1 min-w-0">
                    <h2 className="text-base font-bold text-white">{selectedMessage.subject}</h2>
                    <p className="text-xs text-slate-300">From: {selectedMessage.from}</p>
                    <p className="text-[11px] text-slate-400 font-mono">{selectedMessage.date}</p>
                  </div>
                  <button
                    onClick={() => handleTrashMessage(selectedMessage)}
                    className="px-3 py-1.5 rounded-xl bg-rose-500/15 hover:bg-rose-500/25 border border-rose-500/30 text-rose-300 text-xs font-medium flex items-center gap-1.5 cursor-pointer shrink-0"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    <span>Trash</span>
                  </button>
                </div>
                <pre className="flex-1 overflow-y-auto whitespace-pre-wrap font-sans text-xs text-slate-200 leading-relaxed select-text">
                  {selectedMessage.body}
                </pre>
              </div>
            ) : (
              <div className="flex-1 flex flex-col items-center justify-center text-slate-500 space-y-2">
                <Mail className="w-12 h-12 stroke-1 text-slate-600" />
                <span className="text-xs font-semibold">Select an email to read or compose a new message</span>
              </div>
            )}
          </main>
        </div>
      )}

      {/* Tab 3: Google Calendar */}
      {activeTab === 'calendar' && (
        <div className="flex-1 flex flex-col p-6 overflow-y-auto space-y-5 bg-slate-950">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-base font-bold text-white flex items-center gap-2">
                <CalendarIcon className="w-5 h-5 text-emerald-400" />
                <span>Google Calendar — Upcoming Events</span>
              </h2>
              <p className="text-xs text-slate-400">View, create, update, and manage events on your primary calendar.</p>
            </div>
            <button
              onClick={openCreateEventModal}
              className="px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              <span>New Event</span>
            </button>
          </div>

          {showEventModal && (
            <form
              onSubmit={handleSaveCalendarEvent}
              className="p-5 rounded-2xl bg-slate-900/90 border border-emerald-500/30 space-y-3"
            >
              <div className="flex items-center justify-between">
                <h3 className="text-xs font-bold text-emerald-300 uppercase tracking-wider">
                  {editingEventId ? 'Edit Calendar Event' : 'Create Calendar Event'}
                </h3>
                <button
                  type="button"
                  onClick={() => setShowEventModal(false)}
                  className="text-slate-400 hover:text-white cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                <input
                  type="text"
                  required
                  placeholder="Event title"
                  value={eventSummary}
                  onChange={(e) => setEventSummary(e.target.value)}
                  className="bg-black/50 border border-white/10 rounded-xl px-3 py-2 text-xs text-white focus:border-emerald-400 focus:outline-none"
                />
                <input
                  type="text"
                  placeholder="Location (optional)"
                  value={eventLocation}
                  onChange={(e) => setEventLocation(e.target.value)}
                  className="bg-black/50 border border-white/10 rounded-xl px-3 py-2 text-xs text-white focus:border-emerald-400 focus:outline-none"
                />
                <label className="text-[11px] text-slate-400 space-y-1 block">
                  <span>Start</span>
                  <input
                    type="datetime-local"
                    required
                    value={eventStart}
                    onChange={(e) => setEventStart(e.target.value)}
                    className="w-full bg-black/50 border border-white/10 rounded-xl px-3 py-2 text-xs text-white focus:border-emerald-400 focus:outline-none"
                  />
                </label>
                <label className="text-[11px] text-slate-400 space-y-1 block">
                  <span>End</span>
                  <input
                    type="datetime-local"
                    required
                    value={eventEnd}
                    onChange={(e) => setEventEnd(e.target.value)}
                    className="w-full bg-black/50 border border-white/10 rounded-xl px-3 py-2 text-xs text-white focus:border-emerald-400 focus:outline-none"
                  />
                </label>
              </div>
              <textarea
                rows={2}
                placeholder="Description (optional)"
                value={eventDescription}
                onChange={(e) => setEventDescription(e.target.value)}
                className="w-full bg-black/50 border border-white/10 rounded-xl p-3 text-xs text-white resize-none focus:border-emerald-400 focus:outline-none"
              />
              <div className="flex justify-end space-x-2">
                <button
                  type="button"
                  onClick={() => setShowEventModal(false)}
                  className="px-3 py-1.5 rounded-xl bg-white/5 text-xs text-slate-300 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold cursor-pointer"
                >
                  {editingEventId ? 'Save Changes' : 'Create Event'}
                </button>
              </div>
            </form>
          )}

          {isLoadingCalendar ? (
            <div className="text-center py-12 text-xs text-slate-400">Loading calendar events...</div>
          ) : events.length === 0 ? (
            <div className="p-10 rounded-2xl bg-slate-900/50 border border-white/10 text-center text-xs text-slate-500">
              No upcoming events found on your primary calendar.
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {events.map((ev) => {
                const startText = ev.start?.dateTime
                  ? new Date(ev.start.dateTime).toLocaleString()
                  : ev.start?.date || 'TBD';
                return (
                  <div
                    key={ev.id}
                    className="p-4 rounded-2xl bg-slate-900/70 border border-white/10 hover:border-emerald-500/30 transition-all space-y-2"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <h3 className="text-sm font-semibold text-white">{ev.summary || '(Untitled Event)'}</h3>
                      <div className="flex items-center space-x-1 shrink-0">
                        <button
                          onClick={() => openEditEventModal(ev)}
                          className="p-1.5 rounded-lg bg-white/5 hover:bg-white/10 text-slate-300 cursor-pointer"
                          title="Edit Event"
                        >
                          <FileEdit className="w-3.5 h-3.5" />
                        </button>
                        <button
                          onClick={() => handleDeleteCalendarEvent(ev)}
                          className="p-1.5 rounded-lg bg-rose-500/10 hover:bg-rose-500/20 text-rose-300 cursor-pointer"
                          title="Delete Event"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                    <div className="flex items-center gap-1.5 text-xs text-emerald-300 font-mono">
                      <Clock className="w-3.5 h-3.5" />
                      <span>{startText}</span>
                    </div>
                    {ev.location && (
                      <div className="flex items-center gap-1.5 text-xs text-slate-400">
                        <MapPin className="w-3.5 h-3.5" />
                        <span>{ev.location}</span>
                      </div>
                    )}
                    {ev.description && <p className="text-xs text-slate-400 line-clamp-2">{ev.description}</p>}
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* Tab 4: Keep Notes (Cloud Firestore Synced + Enterprise Keep Sync Option) */}
      {activeTab === 'keep' && (
        <div className="flex-1 flex flex-col p-6 overflow-y-auto space-y-5 bg-slate-950">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-base font-bold text-white flex items-center gap-2">
                <StickyNote className="w-5 h-5 text-amber-400" />
                <span>Keep Notes (Firebase Cloud Sync)</span>
              </h2>
              <p className="text-xs text-slate-400">
                Create, pin, color-code, and persist notes in Cloud Firestore.
              </p>
            </div>
            {token && (
              <button
                onClick={handleSyncEnterpriseKeep}
                className="px-3 py-1.5 rounded-xl bg-amber-500/15 hover:bg-amber-500/25 border border-amber-500/30 text-amber-300 text-xs font-medium cursor-pointer"
              >
                Import Enterprise Keep API
              </button>
            )}
          </div>

          <div className="p-3 rounded-xl bg-amber-500/10 border border-amber-500/25 flex items-start gap-2.5 text-xs text-amber-200/90">
            <Info className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
            <span>
              Google&apos;s Keep REST API is restricted by Google to Workspace Enterprise domain-wide delegation accounts. Notes here sync natively to your personal Cloud Firestore database so they work seamlessly with any Google account.
            </span>
          </div>

          {!firebaseUser ? (
            <div className="p-8 rounded-2xl bg-slate-900/70 border border-white/10 text-center space-y-3">
              <p className="text-xs text-slate-300">Sign in with Google to create and sync notes in Cloud Firestore.</p>
              <button
                onClick={handleLogin}
                className="px-4 py-2 rounded-xl bg-white text-slate-900 text-xs font-semibold cursor-pointer"
              >
                Sign in with Google
              </button>
            </div>
          ) : (
            <>
              <form
                onSubmit={handleSaveKeepNote}
                className="p-4 rounded-2xl bg-slate-900/80 border border-white/10 space-y-3"
              >
                <div className="flex items-center gap-2">
                  <input
                    type="text"
                    placeholder="Note title..."
                    value={noteTitle}
                    onChange={(e) => setNoteTitle(e.target.value)}
                    className="flex-1 bg-black/40 border border-white/10 rounded-xl px-3 py-2 text-xs text-white focus:border-amber-400 focus:outline-none"
                  />
                  <div className="flex items-center space-x-1">
                    {(['slate', 'amber', 'emerald', 'blue', 'rose'] as const).map((c) => (
                      <button
                        key={c}
                        type="button"
                        onClick={() => setNoteColor(c)}
                        className={`w-6 h-6 rounded-lg border cursor-pointer flex items-center justify-center ${
                          NOTE_COLOR_CLASSES[c]
                        } ${noteColor === c ? 'ring-2 ring-white' : ''}`}
                        title={c}
                      >
                        {noteColor === c && <Check className="w-3 h-3 text-white" />}
                      </button>
                    ))}
                  </div>
                </div>
                <textarea
                  rows={3}
                  placeholder="Take a note..."
                  value={noteBody}
                  onChange={(e) => setNoteBody(e.target.value)}
                  className="w-full bg-black/40 border border-white/10 rounded-xl p-3 text-xs text-white resize-none focus:border-amber-400 focus:outline-none"
                />
                <div className="flex justify-end space-x-2">
                  {editingNoteId && (
                    <button
                      type="button"
                      onClick={() => {
                        setEditingNoteId(null);
                        setNoteTitle('');
                        setNoteBody('');
                        setNoteColor('slate');
                      }}
                      className="px-3 py-1.5 rounded-xl bg-white/5 text-xs text-slate-300 cursor-pointer"
                    >
                      Cancel Edit
                    </button>
                  )}
                  <button
                    type="submit"
                    className="px-4 py-1.5 rounded-xl bg-amber-600 hover:bg-amber-500 text-white text-xs font-bold cursor-pointer"
                  >
                    {editingNoteId ? 'Update Note' : 'Save Note'}
                  </button>
                </div>
              </form>

              {isLoadingNotes ? (
                <div className="text-center py-8 text-xs text-slate-400">Loading notes...</div>
              ) : notes.length === 0 ? (
                <div className="text-center py-8 text-xs text-slate-500">No notes yet. Create one above!</div>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                  {notes.map((n) => (
                    <div
                      key={n.id}
                      className={`p-4 rounded-2xl border space-y-2 transition-all ${
                        NOTE_COLOR_CLASSES[n.color] || NOTE_COLOR_CLASSES.slate
                      }`}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <h3 className="text-sm font-bold text-white truncate">{n.title}</h3>
                        <div className="flex items-center space-x-1 shrink-0">
                          <button
                            onClick={() => handleTogglePinNote(n)}
                            className={`p-1 rounded hover:bg-white/10 cursor-pointer ${
                              n.pinned ? 'text-amber-300' : 'text-slate-400'
                            }`}
                            title={n.pinned ? 'Unpin' : 'Pin'}
                          >
                            <Pin className="w-3.5 h-3.5" />
                          </button>
                          <button
                            onClick={() => {
                              setEditingNoteId(n.id);
                              setNoteTitle(n.title);
                              setNoteBody(n.content);
                              setNoteColor(n.color || 'slate');
                            }}
                            className="p-1 rounded hover:bg-white/10 text-slate-300 cursor-pointer"
                            title="Edit Note"
                          >
                            <FileEdit className="w-3.5 h-3.5" />
                          </button>
                          <button
                            onClick={() => handleDeleteKeepNote(n)}
                            className="p-1 rounded hover:bg-rose-500/20 text-rose-300 cursor-pointer"
                            title="Delete Note"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>
                      <p className="text-xs text-slate-200 whitespace-pre-wrap break-words">{n.content}</p>
                    </div>
                  ))}
                </div>
              )}
            </>
          )}
        </div>
      )}

      {/* Tab 5: Drive Agent Analytics */}
      {activeTab === 'agent' && (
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
                        {chartData.map((_entry, index) => (
                          <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
                        ))}
                      </Pie>
                      <Tooltip
                        contentStyle={{
                          backgroundColor: '#0f172a',
                          borderColor: '#334155',
                          borderRadius: '8px',
                          fontSize: '12px',
                        }}
                      />
                    </PieChart>
                  </ResponsiveContainer>
                </div>
              )}
            </div>

            <div className="p-6 rounded-2xl bg-slate-900/70 border-white/10 border space-y-4 shadow-xl flex flex-col">
              <h3 className="text-xs font-bold text-slate-200 uppercase tracking-wider flex items-center gap-2">
                <Folder className="w-4 h-4 text-cyan-400" />
                <span>Recent Files & Folder Telemetry ({files.length})</span>
              </h3>

              <div className="flex-1 overflow-y-auto space-y-2 pr-1 max-h-[260px]">
                {files.slice(0, 10).map((f) => (
                  <div
                    key={f.id}
                    className="p-2.5 rounded-xl bg-black/40 border border-white/5 flex items-center justify-between text-xs"
                  >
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

      {/* Mandatory Explicit Confirmation Modal */}
      {confirmDialog && (
        <div className="absolute inset-0 z-50 bg-black/70 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="max-w-md w-full rounded-2xl bg-slate-900 border border-white/15 shadow-2xl p-6 space-y-4">
            <div className="flex items-start space-x-3">
              <div
                className={`p-2 rounded-xl shrink-0 ${
                  confirmDialog.destructive ? 'bg-rose-500/20 text-rose-400' : 'bg-blue-500/20 text-blue-400'
                }`}
              >
                <AlertTriangle className="w-5 h-5" />
              </div>
              <div className="space-y-1">
                <h3 className="text-sm font-bold text-white">{confirmDialog.title}</h3>
                <p className="text-xs text-slate-300 leading-relaxed">{confirmDialog.description}</p>
              </div>
            </div>
            <div className="flex justify-end space-x-2 pt-2">
              <button
                type="button"
                disabled={isConfirmExecuting}
                onClick={() => setConfirmDialog(null)}
                className="px-4 py-2 rounded-xl bg-white/10 hover:bg-white/15 text-xs font-medium text-slate-200 cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={isConfirmExecuting}
                onClick={runConfirmedAction}
                className={`px-4 py-2 rounded-xl text-xs font-bold text-white cursor-pointer disabled:opacity-50 ${
                  confirmDialog.destructive
                    ? 'bg-rose-600 hover:bg-rose-500'
                    : 'bg-blue-600 hover:bg-blue-500'
                }`}
              >
                {isConfirmExecuting ? 'Processing...' : confirmDialog.confirmLabel}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
