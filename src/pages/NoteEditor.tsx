import { useEffect, useState, useCallback, useRef } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { motion, AnimatePresence } from "framer-motion";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { RichTextEditor, RichTextEditorRef } from "@/components/notes/RichTextEditor";
import { useNotesStore } from "@/lib/store/notesStore";
import { ArrowLeft, Trash2, Plus, X, Save, PanelLeftClose, PanelLeft, BookOpen, Edit, ZoomIn, ZoomOut, Highlighter, Settings, Focus, Search, Clock, BookMarked, Loader2, Bookmark } from "lucide-react";
import { addScripturesToNoteHtml, convertNoteHtmlToEsv, findUnclearReferences, replaceUnclearReference, type UnclearReference } from "@/lib/convertToEsv";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuLabel, DropdownMenuSeparator, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { useAuth } from "@/contexts/AuthContext";
import { formatDistanceToNow, format } from "date-fns";
import { useToast } from "@/hooks/use-toast";
import { HighlightSettingsDialog, HighlightSettings, PRESET_COLORS } from "@/components/notes/HighlightSettingsDialog";
import { SpotlightPopup } from "@/components/notes/SpotlightPopup";
import { SpotlightSettingsDialog, SpotlightSettings, DEFAULT_SPOTLIGHT_SETTINGS } from "@/components/notes/SpotlightSettingsDialog";
import { ScriptureSearchSidebar } from "@/components/notes/ScriptureSearchSidebar";
import { PresenterModeBar } from "@/components/notes/PresenterModeBar";
import { PresenterSidePanel } from "@/components/notes/PresenterSidePanel";
import { BookmarksPanel, AddBookmarkDialog, pickDefaultBookmarkColor } from "@/components/notes/BookmarksPanel";
import type { NoteBookmark } from "@/lib/store/notesStore";
import { ResizablePanelGroup, ResizablePanel, ResizableHandle } from "@/components/ui/resizable";
import { computeTextOffset, findElementByTextOffset, findTextInElement, scrollElementInContainer } from "@/lib/bookmarkOffsets";
import { fetchNextVerse } from "@/lib/scriptureNavigation";
import { findClickedVerse, resolveVerseElement, makeNextVerseBlocks, elementPath, type NoteVerseTarget } from "@/lib/noteVerseTarget";
import { NextVerseAction } from "@/components/notes/NextVerseAction";
import "@/components/notes/RichTextEditor.css";
import { DocumentSpotlightPopup } from "@/components/notes/DocumentSpotlightPopup";
import { LiveViewModeToggle } from "@/components/notes/LiveViewModeToggle";
import { selectionToDocumentHtml } from "@/lib/documentExcerpt";
import { resolveLiveViewMode, type LiveViewMode } from "@/lib/liveViewMode";

type ViewMode = 'edit' | 'reader';

const AUTO_SAVE_INTERVAL = 30000; // 30 seconds

const LOCAL_STORAGE_KEY = 'note-highlight-settings';
const SPOTLIGHT_STORAGE_KEY = 'note-spotlight-settings';

export default function NoteEditor() {
  const navigate = useNavigate();
  const { id } = useParams<{ id: string }>();
  const { user, loading: authLoading } = useAuth();
  const { notes, currentNote, loadNotes, updateNote, deleteNote, setCurrentNote } = useNotesStore();
  const { toast } = useToast();
  
  const [title, setTitle] = useState("");
  const [content, setContent] = useState("");
  // Editor is uncontrolled while typing: `contentRef` always holds the latest HTML,
  // `content` is a debounced copy for reader/bookmark logic, and `editorValue`
  // only changes for external updates (note load, Convert to ESV, ...).
  const contentRef = useRef("");
  const [editorValue, setEditorValue] = useState("");
  const contentDebounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const loadedNoteIdRef = useRef<string | null>(null);
  const editScrollRef = useRef<HTMLDivElement>(null);
  const setContentExternal = useCallback((html: string) => {
    if (contentDebounceRef.current) clearTimeout(contentDebounceRef.current);
    contentRef.current = html;
    setContent(html);
    setEditorValue(html);
  }, []);
  const switchViewMode = useCallback((mode: ViewMode) => {
    const latest = editorRef.current?.getContent() ?? contentRef.current;
    setContentExternal(latest);
    setViewMode(mode);
  }, [setContentExternal]);
  const handleEditorChange = useCallback((html: string) => {
    contentRef.current = html;
    setHasUnsavedChanges(true);
    if (contentDebounceRef.current) clearTimeout(contentDebounceRef.current);
    contentDebounceRef.current = setTimeout(() => {
      setContent(contentRef.current);
      // keep editorValue current so a remounted editor never shows stale text
      setEditorValue(contentRef.current);
    }, 700);
  }, []);
  const [tags, setTags] = useState<string[]>([]);
  const [newTag, setNewTag] = useState("");
  const [hasUnsavedChanges, setHasUnsavedChanges] = useState(false);
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [scriptureSearchOpen, setScriptureSearchOpen] = useState(false);
  const [viewMode, setViewMode] = useState<ViewMode>('edit');
  const [zoom, setZoom] = useState(100);
  const [highlightMode, setHighlightMode] = useState(false);
  const [highlightedElements, setHighlightedElements] = useState<Set<string>>(new Set());
  const [highlightSettingsOpen, setHighlightSettingsOpen] = useState(false);
  const [spotlightSettingsOpen, setSpotlightSettingsOpen] = useState(false);
  const [highlightSettings, setHighlightSettings] = useState<HighlightSettings>(() => {
    const saved = localStorage.getItem(LOCAL_STORAGE_KEY);
    if (saved) {
      try {
        return JSON.parse(saved);
      } catch {
        return { 
          color: 'green', 
          brightness: 50, 
          singleSelectMode: true, 
          clearOnClickOutside: true,
          spotlightMode: false,
          spotlightDimBackground: true,
          spotlightAutoClose: true,
        };
      }
    }
    return { 
      color: 'green', 
      brightness: 50, 
      singleSelectMode: true, 
      clearOnClickOutside: true,
      spotlightMode: false,
      spotlightDimBackground: true,
      spotlightAutoClose: true,
    };
  });
  const [spotlightSettings, setSpotlightSettings] = useState<SpotlightSettings>(() => {
    const saved = localStorage.getItem(SPOTLIGHT_STORAGE_KEY);
    if (saved) {
      try {
        return { ...DEFAULT_SPOTLIGHT_SETTINGS, ...JSON.parse(saved) };
      } catch {
        return DEFAULT_SPOTLIGHT_SETTINGS;
      }
    }
    return DEFAULT_SPOTLIGHT_SETTINGS;
  });
  const [spotlightText, setSpotlightText] = useState("");
  const [spotlightHtml, setSpotlightHtml] = useState("");
  const [documentZoom, setDocumentZoom] = useState(1);
  const [documentScroll, setDocumentScroll] = useState(0);
  const [documentSize, setDocumentSizeState] = useState<'full' | 'compact'>(() =>
    (typeof window !== 'undefined' && window.localStorage.getItem('preachery.documentSize') === 'full') ? 'full' : 'compact');
  const setDocumentSize = useCallback((size: 'full' | 'compact') => {
    setDocumentSizeState(size);
    try { window.localStorage.setItem('preachery.documentSize', size); } catch { /* ignore */ }
  }, []);
  const scrollThrottleRef = useRef<number | null>(null);
  const handleDocumentScroll = useCallback((ratio: number) => {
    if (scrollThrottleRef.current) window.clearTimeout(scrollThrottleRef.current);
    scrollThrottleRef.current = window.setTimeout(() => setDocumentScroll(Math.round(ratio * 1000) / 1000), 80);
  }, []);
  const [liveViewMode, setLiveViewModeState] = useState<LiveViewMode>(() => {
    if (typeof window === 'undefined') return 'slide';
    const saved = window.localStorage.getItem('preachery.liveViewMode');
    return saved === 'document' || saved === 'smart' ? saved : 'slide';
  });
  const setLiveViewMode = useCallback((mode: LiveViewMode) => {
    setLiveViewModeState(mode);
    try { window.localStorage.setItem('preachery.liveViewMode', mode); } catch { /* ignore */ }
  }, []);
  const effectiveLiveViewMode = resolveLiveViewMode(liveViewMode, spotlightText);
  const [spotlightImage, setSpotlightImage] = useState<string | null>(null);
  const [spotlightOpen, setSpotlightOpen] = useState(false);
  const [spotlightPage, setSpotlightPage] = useState(0);
  const [spotlightTotalPages, setSpotlightTotalPages] = useState(1);
  const [emphasisList, setEmphasisList] = useState<Array<{
    start: number;
    end: number;
    text: string;
    colorId: string;
  }>>([]);
  const readerContentRef = useRef<HTMLElement>(null);
  const readerContainerRef = useRef<HTMLDivElement>(null);
  const editorRef = useRef<RichTextEditorRef>(null);
  const autoSaveTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const [lastAutoSave, setLastAutoSave] = useState<Date | null>(null);
  const [nextVerseLoading, setNextVerseLoading] = useState(false);
  
  // Presenter side panel state
  const [sidePanelOpen, setSidePanelOpen] = useState(false);
  const [suppressPopup, setSuppressPopup] = useState(false);
  const [presenterLiveState, setPresenterLiveState] = useState({
    isLive: false,
    audienceCount: 0,
    audienceUrl: '',
  });

  // Bookmarks state
  const [bookmarks, setBookmarks] = useState<NoteBookmark[]>([]);
  const [bookmarksCollapsed, setBookmarksCollapsed] = useState(false);
  const [addBookmarkOpen, setAddBookmarkOpen] = useState(false);
  const [pendingBookmarkLabel, setPendingBookmarkLabel] = useState("");
  const [hasSelection, setHasSelection] = useState(false);
  const [activeBookmarkId, setActiveBookmarkId] = useState<string | null>(null);
  const [readProgress, setReadProgress] = useState(0);

  // Handle live state changes from PresenterModeBar
  const handleLiveStateChange = useCallback((isLive: boolean, audienceCount: number, audienceUrl: string) => {
    setPresenterLiveState({ isLive, audienceCount, audienceUrl });
  }, []);

  const prepareLiveReader = useCallback(() => {
    switchViewMode('reader');
    setHighlightMode(true);
    setSpotlightSettings(settings => ({
      ...settings,
      enabled: true,
      mode: 'presentation',
      textColor: settings.backgroundUrl ? settings.textColor : 'light',
    }));
    setBookmarksCollapsed(false);
    setSidebarCollapsed(true);
    setScriptureSearchOpen(false);
    setReviewOpen(false);
  }, [switchViewMode]);

  const verseTargetRef = useRef<NoteVerseTarget | null>(null);
  const nextVerseBusyRef = useRef(false);
  const [verseAnchor, setVerseAnchor] = useState<HTMLElement | null>(null);
  const selectVerseTarget = useCallback((target: NoteVerseTarget, anchor: HTMLElement) => {
    verseTargetRef.current = target;
    setVerseAnchor(anchor);
  }, []);
  useEffect(() => { verseTargetRef.current = null; setVerseAnchor(null); }, [id]);
  useEffect(() => {
    if (viewMode !== 'reader' || !verseTargetRef.current || !readerContentRef.current) return;
    setVerseAnchor(resolveVerseElement(readerContentRef.current, verseTargetRef.current));
  }, [viewMode, content]);

  const handleInsertNextVerse = useCallback(async () => {
    if (nextVerseBusyRef.current) return;
    const target = verseTargetRef.current;
    if (!target) {
      toast({ title: "Choose a Scripture", description: "Click the verse or its reference, then click Next Verse." });
      return;
    }
    nextVerseBusyRef.current = true;
    setNextVerseLoading(true);
    const noteId = loadedNoteIdRef.current;
    try {
      if (viewMode === 'edit' && editorRef.current) {
        const next = await editorRef.current.insertNextVerse(target);
        if (next && verseTargetRef.current === target && loadedNoteIdRef.current === noteId) verseTargetRef.current = next;
        return;
      }
      const original = contentRef.current;
      const root = document.createElement('div');
      root.innerHTML = original;
      const anchor = resolveVerseElement(root, target);
      if (!anchor) throw new Error('PASSAGE_CHANGED');
      const result = await fetchNextVerse(target.reference);
      if (!result) throw new Error('End of passage');
      if (contentRef.current !== original || loadedNoteIdRef.current !== noteId) throw new Error('PASSAGE_CHANGED');
      const blocks = makeNextVerseBlocks(anchor, result);
      let last = anchor;
      for (const block of blocks) { last.after(block); last = block; }
      const next = { reference: result.reference, path: elementPath(root, last) };
      // Do not overwrite a new target selected while the API request was running.
      if (verseTargetRef.current === target) verseTargetRef.current = next;
      const scroller = readerContainerRef.current;
      const top = scroller?.scrollTop ?? 0;
      setContentExternal(root.innerHTML);
      setHasUnsavedChanges(true);
      requestAnimationFrame(() => {
        if (scroller) scroller.scrollTop = top;
        if (readerContentRef.current && verseTargetRef.current) setVerseAnchor(resolveVerseElement(readerContentRef.current, verseTargetRef.current));
      });
    } catch (error) {
      toast({ title: "Unable to insert next verse", description: error instanceof Error && error.message === 'PASSAGE_CHANGED' ? 'The passage changed. Click it again and retry.' : 'Please try again in a moment.', variant: 'destructive' });
    } finally {
      nextVerseBusyRef.current = false;
      setNextVerseLoading(false);
    }
  }, [toast, viewMode, setContentExternal]);

  // Handle copy audience URL
  const handleCopyAudienceUrl = useCallback(() => {
    navigator.clipboard.writeText(presenterLiveState.audienceUrl);
    toast({
      title: "Link Copied",
      description: "Audience link copied to clipboard.",
    });
  }, [presenterLiveState.audienceUrl, toast]);

  // Handle open audience view
  const handleOpenAudienceView = useCallback(() => {
    window.open(presenterLiveState.audienceUrl, '_blank');
  }, [presenterLiveState.audienceUrl]);

  // Handle page change from side panel
  const handleSidePanelPageChange = useCallback((page: number) => {
    setSpotlightPage(page);
  }, []);

  // Handle inserting scripture from sidebar into editor at cursor position
  const handleInsertAtCursor = useCallback((text: string) => {
    if (editorRef.current) {
      editorRef.current.insertAtCursor(text);
      setHasUnsavedChanges(true);
    }
  }, []);

  // Handle inserting scripture from sidebar into editor (fallback: append)
  const handleInsertScripture = useCallback((reference: string, text: string) => {
    const formattedText = `\n\n${reference} — "${text}" (ESV)\n\n`;
    // Append to content
    setContentExternal(contentRef.current + formattedText);
    setHasUnsavedChanges(true);
  }, [setContentExternal]);

  // Convert all scripture references in the note to ESV
  const [convertingEsv, setConvertingEsv] = useState(false);
  const [addingScriptures, setAddingScriptures] = useState(false);
  const scriptureTaskRef = useRef(false);
  const handleAddScriptures = useCallback(async () => {
    if (scriptureTaskRef.current) return;
    scriptureTaskRef.current = true;
    setAddingScriptures(true);
    const original = editorRef.current?.getContent() ?? contentRef.current;
    const noteId = loadedNoteIdRef.current;
    try {
      const result = await addScripturesToNoteHtml(original);
      if (loadedNoteIdRef.current !== noteId || (editorRef.current?.getContent() ?? contentRef.current) !== original) {
        toast({ title: "Your edits are safe", description: "The note changed while passages were loading. Click Add Scriptures again." });
        return;
      }
      if (result.replaced) {
        setContentExternal(result.html);
        setHasUnsavedChanges(true);
      }
      toast({ title: result.replaced ? "Scriptures added" : "No Scriptures added",
        description: `${result.replaced ? `${result.replaced} ESV passage${result.replaced === 1 ? "" : "s"} added beside your outline points.` : "No missing passages found; existing Scripture text was left unchanged."}${result.failed.length ? ` Could not load: ${result.failed.slice(0, 3).join(", ")}. Original references were kept; try again.` : ""}` });
    } catch {
      toast({ title: "Could not add Scriptures", description: "Your outline is unchanged. Please try again.", variant: "destructive" });
    } finally {
      scriptureTaskRef.current = false;
      setAddingScriptures(false);
    }
  }, [toast, setContentExternal]);
  const handleConvertToEsv = useCallback(async () => {
    // Get the latest content from the editor
    const currentContent = editorRef.current?.getContent() ?? contentRef.current;
    if (!currentContent || !currentContent.trim()) {
      toast({ title: "Nothing to convert", description: "This note is empty." });
      return;
    }
    setConvertingEsv(true);
    try {
      const result = await convertNoteHtmlToEsv(currentContent);
      const latestContent = editorRef.current?.getContent() ?? contentRef.current;
      if (latestContent !== currentContent) {
        toast({ title: "Note changed during conversion", description: "Your edits are safe. Click Convert to ESV again to convert the updated note." });
        return;
      }
      if (result.html !== currentContent) {
        setContentExternal(result.html);
        setHasUnsavedChanges(true);
      }
      if (result.replaced === 0) {
        toast({
          title: "No scriptures replaced",
          description: result.failed.length
            ? `Marked with ?: ${result.failed.slice(0, 3).join(", ")}. Check these references or passage layouts and try again.`
            : "No scripture references with quoted text were found.",
        });
      } else {
        toast({
          title: "Converted to ESV",
          description: `${result.replaced} scripture${result.replaced === 1 ? "" : "s"} replaced and labeled ESV.${result.failed.length ? ` Needs review (?): ${result.failed.length}` : ""}`,
        });
      }
    } catch (e) {
      console.error(e);
      toast({
        title: "Conversion failed",
        description: e instanceof Error ? e.message : "Unknown error",
        variant: "destructive",
      });
    } finally {
      setConvertingEsv(false);
    }
  }, [toast, setContentExternal]);

  // Review list: references marked "?" that could not be converted
  const [reviewOpen, setReviewOpen] = useState(false);
  const [unclearList, setUnclearList] = useState<UnclearReference[]>([]);
  const [fixInputs, setFixInputs] = useState<Record<number, string>>({});
  const [fixingIndex, setFixingIndex] = useState<number | null>(null);
  const latestHtml = () => editorRef.current?.getContent() ?? contentRef.current;
  const refreshUnclear = useCallback(() => {
    const list = findUnclearReferences(editorRef.current?.getContent() ?? contentRef.current);
    setUnclearList(list);
    setFixInputs(Object.fromEntries(list.map((u) => [u.index, u.ref])));
    return list;
  }, []);
  // Scan in idle time (and not mid-conversion) so typing and converting stay smooth.
  useEffect(() => {
    if (convertingEsv) return;
    const w = window as Window & { requestIdleCallback?: (cb: () => void, o?: { timeout: number }) => number; cancelIdleCallback?: (id: number) => void };
    if (w.requestIdleCallback) {
      const id = w.requestIdleCallback(() => refreshUnclear(), { timeout: 2000 });
      return () => w.cancelIdleCallback?.(id);
    }
    const t = setTimeout(refreshUnclear, 500);
    return () => clearTimeout(t);
  }, [content, convertingEsv, refreshUnclear]);

  const handleJumpToUnclear = useCallback((u: UnclearReference) => {
    const root = viewMode === 'edit'
      ? (document.querySelector('.custom-quill-editor .ql-editor') as HTMLElement | null)
      : readerContentRef.current;
    const scroller = viewMode === 'edit' ? editScrollRef.current : readerContainerRef.current;
    const target = root ? findTextInElement(root, u.marker) || findTextInElement(root, u.ref) : null;
    if (target && scroller) {
      scrollElementInContainer(scroller, target, { block: 'center' });
      target.classList.remove('bookmark-flash');
      void target.offsetWidth;
      if (viewMode !== 'edit') {
        target.classList.add('bookmark-flash');
        setTimeout(() => target.classList.remove('bookmark-flash'), 1700);
      }
    } else {
      toast({ title: "Couldn't find it", description: `"${u.ref}" wasn't found in the note.`, variant: "destructive" });
    }
  }, [viewMode, toast]);

  const handleFixUnclear = useCallback(async (u: UnclearReference) => {
    const newRef = (fixInputs[u.index] || "").trim();
    if (!newRef) return;
    setFixingIndex(u.index);
    try {
      const before = latestHtml();
      const withRef = replaceUnclearReference(before, u.index, newRef);
      const result = await convertNoteHtmlToEsv(withRef, { only: newRef });
      if (latestHtml() !== before) {
        toast({ title: "Note changed meanwhile", description: "Your edits are safe. Try Convert again." });
        return;
      }
      setContentExternal(result.html);
      setHasUnsavedChanges(true);
      if (result.failed.length) {
        toast({ title: "Still not found", description: `"${newRef}" couldn't be loaded. Check the spelling, e.g. "Hebrews 4:14-16".`, variant: "destructive" });
      } else {
        toast({ title: result.replaced ? "Converted to ESV" : "Reference updated", description: result.replaced ? `${newRef} is now ESV.` : `${newRef} saved — no verse text was next to it to replace.` });
      }
      setTimeout(refreshUnclear, 0);
    } catch (e) {
      toast({ title: "Conversion failed", description: e instanceof Error ? e.message : "Unknown error", variant: "destructive" });
    } finally {
      setFixingIndex(null);
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [fixInputs, toast, setContentExternal, refreshUnclear]);

  // Clear all highlights helper function
  const clearAllHighlights = useCallback(() => {
    readerContentRef.current?.querySelectorAll('.reader-highlight-active').forEach(el => {
      el.classList.remove('reader-highlight-active');
    });
    setHighlightedElements(new Set());
  }, []);

  // Handle click outside reader content to clear highlights
  const handleOutsideClick = useCallback((e: React.MouseEvent<HTMLDivElement>) => {
    if (!highlightMode || highlightSettings.singleSelectMode || !highlightSettings.clearOnClickOutside) return;
    
    // Check if click is outside the reader content (article element)
    if (readerContentRef.current && !readerContentRef.current.contains(e.target as Node)) {
      clearAllHighlights();
    }
  }, [highlightMode, highlightSettings.singleSelectMode, highlightSettings.clearOnClickOutside, clearAllHighlights]);

  // Handle click on reader content to toggle highlight
  const handleReaderContentClick = useCallback((e: React.MouseEvent<HTMLElement>) => {
    if (!highlightMode) return;
    
    const target = e.target as HTMLElement;
    
    // Find the closest highlightable element (p, h1, h2, h3, h4, li, blockquote)
    const highlightable = target.closest('p, h1, h2, h3, h4, h5, h6, li, blockquote, pre');
    if (!highlightable || !readerContentRef.current?.contains(highlightable)) return;
    
    // Generate a unique identifier based on content and position
    const siblings = Array.from(highlightable.parentElement?.children || []);
    const index = siblings.indexOf(highlightable as Element);
    const tagName = highlightable.tagName.toLowerCase();
    const elementId = `${tagName}-${index}-${highlightable.textContent?.slice(0, 20)}`;
    
    // If single select mode is on, clear previous highlights first
    if (highlightSettings.singleSelectMode && !highlightedElements.has(elementId)) {
      readerContentRef.current?.querySelectorAll('.reader-highlight-active').forEach(el => {
        el.classList.remove('reader-highlight-active');
      });
      setHighlightedElements(new Set());
    }

    setHighlightedElements(prev => {
      const newSet = highlightSettings.singleSelectMode ? new Set<string>() : new Set(prev);
      if (prev.has(elementId)) {
        highlightable.classList.remove('reader-highlight-active');
        // For single select, set stays empty; for multi, we remove this one
        if (!highlightSettings.singleSelectMode) {
          newSet.delete(elementId);
        }
      } else {
        newSet.add(elementId);
        highlightable.classList.add('reader-highlight-active');
      }
      return newSet;
    });
  }, [highlightMode, highlightSettings.singleSelectMode, highlightedElements]);

  // Handle text selection for Spotlight mode
  const handleTextSelection = useCallback(() => {
    if (!highlightMode || !spotlightSettings.enabled) return;

    const selection = window.getSelection();
    if (!selection || selection.isCollapsed) return;

    const selectedText = selection.toString().trim();
    if (!selectedText) return;

    // Make sure selection is within the reader content
    const range = selection.getRangeAt(0);
    if (!readerContentRef.current?.contains(range.commonAncestorContainer)) return;

    setSpotlightHtml(selectionToDocumentHtml(range));
    setDocumentScroll(0);
    setEmphasisList([]);
    // Clear selection after capturing text
    selection.removeAllRanges();

    // If auto-close is enabled, just replace the content
    if (spotlightSettings.autoClose) {
      setSpotlightImage(null);
      setSpotlightText(selectedText);
      setSpotlightOpen(true);
    } else {
      // Stack behavior: only open if not already open, otherwise replace
      setSpotlightImage(null);
      setSpotlightText(selectedText);
      setSpotlightOpen(true);
    }
  }, [highlightMode, spotlightSettings.enabled, spotlightSettings.autoClose]);

  // Close spotlight popup
  const handleSpotlightClose = useCallback(() => {
    setSpotlightOpen(false);
    setSpotlightText("");
    setSpotlightHtml("");
    setSpotlightImage(null);
    setEmphasisList([]);
    setSpotlightPage(0);
    setSpotlightTotalPages(1);
  }, []);

  // Click on image in reader -> broadcast image to audience
  const handleReaderImageClick = useCallback((e: React.MouseEvent<HTMLElement>) => {
    const target = e.target as HTMLElement;
    if (target.tagName !== 'IMG') return;
    const src = (target as HTMLImageElement).src;
    if (!src) return;
    e.stopPropagation();
    // If clicking the same image again, close it
    if (spotlightImage === src && spotlightOpen) {
      handleSpotlightClose();
      return;
    }
    setSpotlightText("");
    setSpotlightHtml("");
    setEmphasisList([]);
    setSpotlightImage(src);
    setSpotlightOpen(true);
  }, [spotlightImage, spotlightOpen, handleSpotlightClose]);

  // Save highlight settings and apply CSS variables
  const handleSaveHighlightSettings = useCallback((newSettings: HighlightSettings) => {
    setHighlightSettings(newSettings);
    localStorage.setItem(LOCAL_STORAGE_KEY, JSON.stringify(newSettings));
    toast({
      title: "Settings saved",
      description: "Your highlight settings have been saved.",
    });
  }, [toast]);

  // Save spotlight settings
  const handleSaveSpotlightSettings = useCallback((newSettings: SpotlightSettings) => {
    setSpotlightSettings(newSettings);
    localStorage.setItem(SPOTLIGHT_STORAGE_KEY, JSON.stringify(newSettings));
    toast({
      title: "Spotlight settings saved",
      description: "Your spotlight settings have been saved.",
    });
  }, [toast]);

  // Generate highlight color CSS variables
  const getHighlightColorStyles = useCallback(() => {
    const color = PRESET_COLORS.find(c => c.value === highlightSettings.color) || PRESET_COLORS[0];
    const parts = color.hsl.split(" ");
    const h = parts[0];
    const s = parts[1];
    const baseLightness = parseInt(parts[2]);
    
    // Adjust lightness based on brightness
    const adjustment = (highlightSettings.brightness - 50) * 0.4;
    const newLightness = Math.max(20, Math.min(80, baseLightness + adjustment));
    const bgLightness = Math.min(95, newLightness + 35);
    
    return {
      '--highlight-color': `${h} ${s} ${newLightness}%`,
      '--highlight-bg': `${h} ${s} ${bgLightness}%`,
    } as React.CSSProperties;
  }, [highlightSettings.color, highlightSettings.brightness]);

  useEffect(() => {
    if (!authLoading && !user) {
      navigate("/auth");
    }
  }, [user, authLoading, navigate]);

  useEffect(() => {
    if (user && !authLoading) {
      loadNotes();
    }
  }, [user, authLoading, loadNotes]);

  useEffect(() => {
    if (id && notes.length > 0) {
      const note = notes.find(n => n.id === id);
      // Only hydrate once per note — later store updates (e.g. after auto-save)
      // must not overwrite what the user is typing or reset scroll.
      if (note && loadedNoteIdRef.current !== id) {
        loadedNoteIdRef.current = id;
        setCurrentNote(note);
        setTitle(note.title);
        setContentExternal(note.content);
        setTags(note.tags || []);
        setBookmarks(note.bookmarks || []);
        setHasUnsavedChanges(false);
      }
    }
  }, [id, notes, setCurrentNote, setContentExternal]);

  // Track text selection (in editor or reader) to enable "Add bookmark" button
  useEffect(() => {
    const handler = () => {
      const sel = window.getSelection();
      setHasSelection(!!sel && !sel.isCollapsed && sel.toString().trim().length > 0);
    };
    document.addEventListener('selectionchange', handler);
    return () => document.removeEventListener('selectionchange', handler);
  }, []);

  // Bookmark handlers
  const updateBookmarks = useCallback((next: NoteBookmark[]) => {
    setBookmarks(next);
    setHasUnsavedChanges(true);
  }, []);

  const handleRequestAddBookmark = useCallback(() => {
    let selectedText = "";
    if (viewMode === 'edit' && editorRef.current) {
      selectedText = editorRef.current.getSelectedText();
    }
    if (!selectedText) {
      const sel = window.getSelection();
      selectedText = sel ? sel.toString().trim() : "";
    }
    if (!selectedText) {
      toast({
        title: "Select text first",
        description: "Highlight text in the document to bookmark that location.",
      });
      return;
    }
    setPendingBookmarkLabel(selectedText.slice(0, 60));
    setAddBookmarkOpen(true);
  }, [viewMode, toast]);

  const handleConfirmAddBookmark = useCallback(
    (label: string, abbreviation: string, color: string, subtitle: string, level: number) => {
      const newId = `bm_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
      let offset = 0;
      let snippet = "";

      if (viewMode === 'edit' && editorRef.current) {
        offset = editorRef.current.getSelectionOffset();
        snippet = editorRef.current.getSnippetAtOffset(offset, 60);
      } else if (viewMode === 'reader' && readerContentRef.current) {
        const sel = window.getSelection();
        if (sel && sel.rangeCount > 0) {
          const range = sel.getRangeAt(0);
          if (readerContentRef.current.contains(range.commonAncestorContainer)) {
            offset = computeTextOffset(readerContentRef.current, range.startContainer, range.startOffset);
            const allText = readerContentRef.current.innerText || "";
            const start = Math.max(0, offset - 30);
            const end = Math.min(allText.length, offset + 30);
            snippet = allText.slice(start, end).replace(/\s+/g, " ").trim();
          }
        }
      }

      const newBookmark: NoteBookmark = {
        id: newId,
        label,
        abbreviation,
        subtitle,
        level,
        color,
        order: bookmarks.length,
        offset,
        snippet,
      };

      const next = [...bookmarks, newBookmark];
      setBookmarks(next);
      setHasUnsavedChanges(true);
      setAddBookmarkOpen(false);
      toast({ title: "Bookmark added", description: label });
    },
    [bookmarks, viewMode, toast]
  );

  const handleJumpToBookmark = useCallback((bookmarkId: string) => {
    const bm = bookmarks.find((b) => b.id === bookmarkId);
    if (!bm) return;

    const flashAt = (el: HTMLElement) => {
      const block = (el.closest('p, h1, h2, h3, h4, h5, h6, li, blockquote, pre, div') as HTMLElement) || el;
      block.classList.remove('bookmark-flash');
      void block.offsetWidth;
      block.classList.add('bookmark-flash');
      setTimeout(() => block.classList.remove('bookmark-flash'), 1700);
    };

    if (viewMode === 'edit' && editorRef.current) {
      // Stable jump: scrolls the page directly from where you are (no jump to top).
      if (typeof bm.offset === 'number' && editorRef.current.scrollToOffset(bm.offset)) return;
      if (bm.snippet) {
        const editorEl = document.querySelector('.custom-quill-editor .ql-editor') as HTMLElement | null;
        const found = editorEl ? findTextInElement(editorEl, bm.snippet) : null;
        const scroller = editScrollRef.current;
        if (found && scroller) {
          scrollElementInContainer(scroller, found, { block: 'center' });
          return;
        }
      }
      toast({ title: "Bookmark location missing", description: "Text near this bookmark wasn't found.", variant: "destructive" });
    } else {
      // Reader mode
      const root = readerContentRef.current;
      const scroller = readerContainerRef.current;
      if (!root || !scroller) return;
      let target: HTMLElement | null = null;
      if (typeof bm.offset === 'number') target = findElementByTextOffset(root, bm.offset);
      if (!target && bm.snippet) target = findTextInElement(root, bm.snippet);
      if (target) {
        scrollElementInContainer(scroller, target, { block: 'center' });
        flashAt(target);
      } else {
        toast({ title: "Bookmark location missing", description: "Text near this bookmark wasn't found.", variant: "destructive" });
      }
    }
  }, [bookmarks, viewMode, toast]);

  // Active-section tracking: sync bookmark highlight with scroll position.
  // Bookmark targets are resolved once per content change (not on every scroll frame).
  useEffect(() => {
    if (bookmarks.length === 0) {
      setActiveBookmarkId(null);
      setReadProgress(0);
      return;
    }

    const getRefs = (): { scroller: HTMLElement | null; root: HTMLElement | null } => {
      if (viewMode === 'reader') {
        return { scroller: readerContainerRef.current, root: readerContentRef.current };
      }
      const editorEl = document.querySelector('.custom-quill-editor .ql-editor') as HTMLElement | null;
      return { scroller: editScrollRef.current, root: editorEl };
    };

    const sorted = [...bookmarks].sort((a, b) => a.order - b.order);
    let targets: Array<{ id: string; el: HTMLElement }> = [];
    const resolveTargets = (root: HTMLElement) => {
      targets = [];
      for (const bm of sorted) {
        let el: HTMLElement | null = null;
        if (typeof bm.offset === 'number') el = findElementByTextOffset(root, bm.offset);
        if (!el && bm.snippet) el = findTextInElement(root, bm.snippet);
        if (el) targets.push({ id: bm.id, el });
      }
    };

    let raf = 0;
    const compute = () => {
      raf = 0;
      const { scroller, root } = getRefs();
      if (!scroller || !root) return;
      if (targets.length === 0 || targets.some((t) => !t.el.isConnected)) resolveTargets(root);

      const max = Math.max(1, scroller.scrollHeight - scroller.clientHeight);
      const pct = Math.round(Math.min(100, Math.max(0, (scroller.scrollTop / max) * 100)));
      setReadProgress(pct);

      const sTop = scroller.getBoundingClientRect().top;
      const triggerY = Math.max(140, scroller.clientHeight / 3 + 24);
      let bestId: string | null = null;
      let bestTop = -Infinity;
      for (const t of targets) {
        const viewportTop = t.el.getBoundingClientRect().top - sTop;
        if (viewportTop <= triggerY && viewportTop > bestTop) {
          bestTop = viewportTop;
          bestId = t.id;
        }
      }
      if (!bestId) bestId = sorted[0]?.id ?? null;
      setActiveBookmarkId(bestId);
    };

    const onScroll = () => {
      if (raf) return;
      raf = requestAnimationFrame(compute);
    };

    const { scroller } = getRefs();
    if (!scroller) return;
    scroller.addEventListener('scroll', onScroll, { passive: true });
    const t = setTimeout(compute, 150);

    return () => {
      scroller.removeEventListener('scroll', onScroll);
      clearTimeout(t);
      if (raf) cancelAnimationFrame(raf);
    };
  }, [bookmarks, viewMode, content]);



  // Auto-save effect
  useEffect(() => {
    if (!id || !hasUnsavedChanges) return;

    // Clear any existing timer
    if (autoSaveTimerRef.current) {
      clearTimeout(autoSaveTimerRef.current);
    }

    // Set up new auto-save timer
    autoSaveTimerRef.current = setTimeout(async () => {
      // Get latest content from editor if available
      let currentContent = contentRef.current;
      if (editorRef.current) {
        currentContent = editorRef.current.getContent();
      }

      await updateNote(id, { title, content: currentContent, tags, bookmarks });
      setHasUnsavedChanges(false);
      setLastAutoSave(new Date());
      toast({
        title: "Auto-saved",
        description: "Your changes have been automatically saved.",
        duration: 2000,
      });
    }, AUTO_SAVE_INTERVAL);

    return () => {
      if (autoSaveTimerRef.current) {
        clearTimeout(autoSaveTimerRef.current);
      }
    };
  }, [id, hasUnsavedChanges, title, tags, bookmarks, updateNote, toast]);

  // Handle visibility change - save on tab blur
  useEffect(() => {
    const handleVisibilityChange = async () => {
      if (document.hidden && id && hasUnsavedChanges) {
        // Get latest content from editor
        let currentContent = contentRef.current;
        if (editorRef.current) {
          currentContent = editorRef.current.getContent();
        }

        await updateNote(id, { title, content: currentContent, tags, bookmarks });
        setHasUnsavedChanges(false);
        setLastAutoSave(new Date());
      }
    };

    document.addEventListener('visibilitychange', handleVisibilityChange);
    return () => {
      document.removeEventListener('visibilitychange', handleVisibilityChange);
    };
  }, [id, hasUnsavedChanges, title, tags, bookmarks, updateNote]);

  // Clean up auto-save timer on unmount
  useEffect(() => {
    return () => {
      if (autoSaveTimerRef.current) {
        clearTimeout(autoSaveTimerRef.current);
      }
    };
  }, []);

  const handleSave = async () => {
    if (!id) return;
    
    // Get latest content from editor
    let currentContent = contentRef.current;
    if (editorRef.current) {
      currentContent = editorRef.current.getContent();
    }
    
    await updateNote(id, { title, content: currentContent, tags, bookmarks });
    setHasUnsavedChanges(false);
    setLastAutoSave(new Date());
    toast({
      title: "Note saved",
      description: "Your changes have been saved successfully.",
    });
  };

  const handleDelete = async () => {
    if (!id) return;
    
    if (confirm("Are you sure you want to delete this note?")) {
      await deleteNote(id);
      navigate("/notes");
      toast({
        title: "Note deleted",
        description: "The note has been deleted successfully.",
      });
    }
  };

  const handleAddTag = () => {
    if (newTag.trim() && !tags.includes(newTag.trim())) {
      const updatedTags = [...tags, newTag.trim()];
      setTags(updatedTags);
      setNewTag("");
      setHasUnsavedChanges(true);
    }
  };

  const handleRemoveTag = (tagToRemove: string) => {
    setTags(tags.filter(tag => tag !== tagToRemove));
    setHasUnsavedChanges(true);
  };

  const handleChange = (field: 'title' | 'content', value: string) => {
    if (field === 'title') setTitle(value);
    else handleEditorChange(value);
    setHasUnsavedChanges(true);
  };

  if (authLoading || !user) {
    return null;
  }

  const tagColors: { [key: string]: string } = {
    work: "bg-[hsl(var(--soft-blue))] text-white hover:bg-[hsl(var(--soft-blue))]/90",
    projects: "bg-[hsl(var(--orange-warm))] text-white hover:bg-[hsl(var(--orange-warm))]/90",
    personal: "bg-[hsl(var(--purple-soft))] text-white hover:bg-[hsl(var(--purple-soft))]/90",
    travel: "bg-[hsl(var(--soft-blue-light))] text-[hsl(var(--soft-blue))] hover:bg-[hsl(var(--soft-blue-light))]/80",
    learning: "bg-[hsl(var(--purple-light))] text-[hsl(var(--purple-soft))] hover:bg-[hsl(var(--purple-light))]/80",
    ideas: "bg-[hsl(var(--green-light))] text-[hsl(var(--green-fresh))] hover:bg-[hsl(var(--green-light))]/80"
  };

  return (
    <div className="flex h-screen bg-background">
      {/* Sidebar - Notes List */}
      <AnimatePresence mode="wait">
        {!sidebarCollapsed && (
          <motion.div
            initial={{ width: 0, opacity: 0 }}
            animate={{ width: 256, opacity: 1 }}
            exit={{ width: 0, opacity: 0 }}
            transition={{ duration: 0.2 }}
            className="border-r bg-card overflow-hidden flex flex-col"
          >
            <div className="p-4 border-b flex items-center justify-between">
              <Button 
                variant="ghost" 
                className="flex-1 justify-start" 
                onClick={() => navigate("/notes")}
              >
                <ArrowLeft className="mr-2 h-4 w-4" />
                All Notes
              </Button>
              <Button
                variant="ghost"
                size="icon"
                onClick={() => setSidebarCollapsed(true)}
                className="ml-2"
              >
                <PanelLeftClose className="h-4 w-4" />
              </Button>
            </div>
            
            <div className="p-2 flex-1 overflow-y-auto">
              <h3 className="text-sm font-semibold text-muted-foreground px-3 mb-2">MY NOTES</h3>
              <div className="space-y-1">
                {notes.map((note) => (
                  <button
                    key={note.id}
                    onClick={() => navigate(`/notes/${note.id}`)}
                    className={`w-full text-left p-3 rounded-lg transition-colors ${
                      note.id === id 
                        ? "bg-[hsl(var(--soft-blue-light))] border-l-4 border-[hsl(var(--soft-blue))]" 
                        : "hover:bg-muted"
                    }`}
                  >
                    <div className="font-medium text-sm line-clamp-1">{note.title}</div>
                    <div className="text-xs text-muted-foreground line-clamp-2 mt-1">
                      {note.content ? note.content.replace(/<[^>]*>/g, '').slice(0, 60) : "No content"}
                    </div>
                    <div className="text-xs text-muted-foreground mt-1">
                      {formatDistanceToNow(new Date(note.updated_at), { addSuffix: true })}
                    </div>
                  </button>
                ))}
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Bookmarks Panel - visible in edit + reader modes */}
      <BookmarksPanel
        bookmarks={bookmarks}
        collapsed={bookmarksCollapsed}
        onToggleCollapsed={() => setBookmarksCollapsed(!bookmarksCollapsed)}
        onJump={handleJumpToBookmark}
        onUpdate={updateBookmarks}
        onRequestAdd={handleRequestAddBookmark}
        canAdd={hasSelection}
        activeId={activeBookmarkId}
        progress={readProgress}
      />


      {/* Main Editor */}
      <div className="flex-1 flex flex-col overflow-hidden">
        {/* Editor Header */}
        <div className="border-b bg-card p-4 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2 shrink-0">
            {sidebarCollapsed && (
              <Button
                variant="ghost"
                size="icon"
                onClick={() => setSidebarCollapsed(false)}
              >
                <PanelLeft className="h-4 w-4" />
              </Button>
            )}
            {currentNote && (
              <span className="text-sm text-muted-foreground">
                Last updated {formatDistanceToNow(new Date(currentNote.updated_at), { addSuffix: true })}
              </span>
            )}
            {id && (
              <PresenterModeBar
                noteId={id}
                noteTitle={title}
                spotlightText={spotlightText}
                spotlightImage={spotlightImage}
                spotlightHtml={spotlightHtml}
                liveViewMode={liveViewMode}
                documentZoom={documentZoom}
                documentScroll={documentScroll}
                documentSize={documentSize}
                spotlightOpen={spotlightOpen}
                spotlightSettings={spotlightSettings}
                currentPage={spotlightPage}
                totalPages={spotlightTotalPages}
                emphasisList={emphasisList}
                sidePanelOpen={sidePanelOpen}
                onSidePanelToggle={() => setSidePanelOpen(!sidePanelOpen)}
                onLiveStateChange={handleLiveStateChange}
                suppressPopup={suppressPopup}
                onSuppressPopupToggle={() => setSuppressPopup(!suppressPopup)}
                onPrepareLive={prepareLiveReader}
              />
            )}
            {id && (
              <LiveViewModeToggle value={liveViewMode} onChange={setLiveViewMode} />
            )}
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {/* Bookmark current selection */}
            <Button
              variant="outline"
              size="sm"
              onClick={handleRequestAddBookmark}
              disabled={!hasSelection}
              title={hasSelection ? "Bookmark selected text" : "Select text to bookmark"}
            >
              <Bookmark className="h-4 w-4 mr-1" />
              Bookmark
            </Button>

            <NextVerseAction anchor={verseAnchor} loading={nextVerseLoading} onInsert={handleInsertNextVerse} />
            {/* Next Verse Button - visible in all view modes (Edit / Reader / Live) */}
            <Button
              variant="outline"
              size="sm"
              onClick={handleInsertNextVerse}
              disabled={nextVerseLoading}
              className="border-primary/40 text-primary hover:bg-primary/5"
              title="Insert the next ESV verse below the passage you clicked"
              onMouseDown={e => e.preventDefault()}
            >
              {nextVerseLoading ? (
                <Loader2 className="h-4 w-4 mr-1 animate-spin" />
              ) : (
                <BookOpen className="h-4 w-4 mr-1" />
              )}
              {nextVerseLoading ? "Loading next verse..." : "Next Verse"}
            </Button>

            {/* Scripture Search Button - Only in Edit mode */}
            {viewMode === 'edit' && (
              <>
                <Button
                  variant={scriptureSearchOpen ? 'default' : 'outline'}
                  size="sm"
                  onClick={() => setScriptureSearchOpen(!scriptureSearchOpen)}
                  className={scriptureSearchOpen ? 'bg-primary' : ''}
                >
                  <Search className="h-4 w-4 mr-1" />
                  Search Bible
                </Button>
                <DropdownMenu>
                  <DropdownMenuTrigger asChild>
                    <Button variant="outline" size="sm" disabled={convertingEsv || addingScriptures} title="Convert Scriptures to ESV">
                      {convertingEsv ? <Loader2 className="h-4 w-4 mr-1 animate-spin" /> : <BookMarked className="h-4 w-4 mr-1" />}
                      {convertingEsv ? "Converting..." : "Convert to ESV"}
                      {unclearList.length > 0 && (
                        <Badge variant="destructive" className="ml-1.5 h-5 px-1.5">{unclearList.length} ?</Badge>
                      )}
                    </Button>
                  </DropdownMenuTrigger>
                  <DropdownMenuContent align="start" className="w-64">
                    <DropdownMenuItem onClick={handleConvertToEsv}>
                      <BookMarked className="h-4 w-4 mr-2" /> Convert all to ESV
                    </DropdownMenuItem>
                    <DropdownMenuSeparator />
                    <DropdownMenuItem onClick={() => { refreshUnclear(); setReviewOpen(true); }}>
                      <Search className="h-4 w-4 mr-2" />
                      Review not converted ({unclearList.length})
                    </DropdownMenuItem>
                  </DropdownMenuContent>
                </DropdownMenu>
                <Button variant="outline" size="sm" onClick={handleAddScriptures} disabled={addingScriptures || convertingEsv || fixingIndex !== null} onMouseDown={event => event.preventDefault()}>
                  {addingScriptures ? <Loader2 className="h-4 w-4 mr-1 animate-spin" /> : <BookOpen className="h-4 w-4 mr-1" />}
                  {addingScriptures ? "Adding Scriptures..." : "Add Scriptures"}
                </Button>
              </>
            )}

            {viewMode === 'edit' && <div className="h-4 w-px bg-border" />}

            {/* View Mode Toggle */}
            <div className="flex items-center border rounded-lg overflow-hidden">
              <Button
                variant={viewMode === 'edit' ? 'secondary' : 'ghost'}
                size="sm"
                onClick={() => switchViewMode('edit')}
                className="rounded-none"
              >
                <Edit className="h-4 w-4 mr-1" />
                Edit
              </Button>
              <Button
                variant={viewMode === 'reader' ? 'secondary' : 'ghost'}
                size="sm"
                onClick={() => switchViewMode('reader')}
                className="rounded-none"
              >
                <BookOpen className="h-4 w-4 mr-1" />
                Reader
              </Button>
            </div>

            {/* Reader Mode Controls - shown in reader mode */}
            {viewMode === 'reader' && (
              <>
                <div className="h-4 w-px bg-border" />
                
                {/* Highlight Mode Toggle */}
                <Button
                  variant={highlightMode ? 'default' : 'outline'}
                  size="sm"
                  onClick={() => {
                    setHighlightMode(!highlightMode);
                    // Clear highlights when turning off
                    if (highlightMode) {
                      setHighlightedElements(new Set());
                      readerContentRef.current?.querySelectorAll('.reader-highlight-active').forEach(el => {
                        el.classList.remove('reader-highlight-active');
                      });
                    }
                  }}
                  className={highlightMode ? 'bg-[hsl(var(--green-fresh))] hover:bg-[hsl(var(--green-fresh))]/90 text-white' : ''}
                >
                  <Highlighter className="h-4 w-4 mr-1" />
                  Highlight
                </Button>
                
                {/* Highlight Settings Button - Only show when highlight mode is on */}
                {highlightMode && (
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => setHighlightSettingsOpen(true)}
                    title="Highlight Settings"
                  >
                    <Settings className="h-4 w-4" />
                  </Button>
                )}

                {/* Spotlight Mode Toggle */}
                {highlightMode && (
                  <>
                    <div className="h-4 w-px bg-border" />
                    <Button
                      variant={spotlightSettings.enabled ? 'default' : 'outline'}
                      size="sm"
                      onClick={() => setSpotlightSettingsOpen(true)}
                      className={spotlightSettings.enabled ? 'bg-[hsl(var(--orange-warm))] hover:bg-[hsl(var(--orange-warm))]/90 text-white' : ''}
                    >
                      <Focus className="h-4 w-4 mr-1" />
                      Spotlight
                    </Button>
                  </>
                )}
                
                <div className="h-4 w-px bg-border" />
                
                {/* Zoom Controls */}
                <div className="flex items-center gap-1.5">
                  <Button
                    variant="outline"
                    size="icon"
                    onClick={() => setZoom(Math.max(50, zoom - 10))}
                    className="h-7 w-7 rounded-md"
                  >
                    <ZoomOut className="h-3.5 w-3.5" />
                  </Button>
                  <span className="text-xs font-medium min-w-[3rem] text-center">
                    {zoom}%
                  </span>
                  <Button
                    variant="outline"
                    size="icon"
                    onClick={() => setZoom(Math.min(200, zoom + 10))}
                    className="h-7 w-7 rounded-md"
                  >
                    <ZoomIn className="h-3.5 w-3.5" />
                  </Button>
                </div>

              </>
            )}
            
            {hasUnsavedChanges ? (
              <span className="text-sm text-muted-foreground flex items-center gap-1.5">
                <Clock className="h-3.5 w-3.5" />
                Unsaved changes
              </span>
            ) : lastAutoSave ? (
              <span className="text-sm text-primary flex items-center gap-1.5">
                <Clock className="h-3.5 w-3.5" />
                Saved at {format(lastAutoSave, 'h:mm a')}
              </span>
            ) : null}
            <Button 
              variant="outline" 
              size="sm" 
              onClick={handleDelete}
              className="text-destructive hover:text-destructive"
            >
              <Trash2 className="h-4 w-4 mr-2" />
              Delete
            </Button>
            <Button 
              size="sm" 
              onClick={handleSave}
              disabled={!hasUnsavedChanges}
              className="bg-[hsl(var(--soft-blue))] hover:bg-[hsl(var(--soft-blue))]/90"
            >
              <Save className="h-4 w-4 mr-2" />
              Save
            </Button>
          </div>
        </div>

        {/* Editor Content */}
        <div ref={editScrollRef} className="flex-1 overflow-y-auto note-editor-scroll">
          {viewMode === 'edit' ? (
            <div className="p-8">
              <motion.div
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.3 }}
                className="max-w-4xl mx-auto"
              >
                {/* Title */}
                <Input
                  value={title}
                  onChange={(e) => handleChange('title', e.target.value)}
                  placeholder="Note title..."
                  className="text-4xl font-bold border-none focus-visible:ring-0 px-0 mb-4"
                />

                {/* Tags */}
                <div className="mb-6">
                  <div className="flex flex-wrap gap-2 mb-2">
                    {tags.map((tag, index) => (
                      <Badge 
                        key={index}
                        className={`${tagColors[tag.toLowerCase()] || "bg-muted"} cursor-pointer`}
                      >
                        {tag}
                        <button
                          onClick={() => handleRemoveTag(tag)}
                          className="ml-2 hover:text-white"
                        >
                          <X className="h-3 w-3" />
                        </button>
                      </Badge>
                    ))}
                  </div>
                  <div className="flex gap-2">
                    <Input
                      value={newTag}
                      onChange={(e) => setNewTag(e.target.value)}
                      onKeyPress={(e) => e.key === 'Enter' && handleAddTag()}
                      placeholder="Add tag..."
                      className="max-w-xs"
                    />
                    <Button 
                      size="sm" 
                      variant="outline" 
                      onClick={handleAddTag}
                    >
                      <Plus className="h-4 w-4" />
                    </Button>
                  </div>
                </div>

                {/* Content - Rich Text Editor */}
                <RichTextEditor
                  ref={editorRef}
                  value={editorValue}
                  onChange={handleEditorChange}
                  placeholder="Start writing your note..."
                  scrollingContainer=".note-editor-scroll"
                  onVerseTarget={selectVerseTarget}
                />

                {/* Inline Next Verse Button - clearly visible in notes area */}
                <div className="mt-4 flex flex-wrap items-center gap-3 rounded-lg border-2 border-primary/30 bg-primary/5 p-4">
                  <Button
                    onClick={handleInsertNextVerse}
                    disabled={nextVerseLoading}
                    size="lg"
                    className="gap-2 bg-primary text-primary-foreground hover:bg-primary/90 shadow-sm"
                  >
                    {nextVerseLoading ? (
                      <Loader2 className="h-5 w-5 animate-spin" />
                    ) : (
                      <BookOpen className="h-5 w-5" />
                    )}
                    {nextVerseLoading ? "Loading next verse..." : "Next Verse"}
                  </Button>
                  <div className="text-sm text-muted-foreground">
                    <span className="font-medium text-foreground">Adds the next Scripture</span>
                    <span className="mx-1">→</span>
                    
                  </div>
                </div>
              </motion.div>
            </div>
          ) : (
            /* Reader View with optional Side Panel */
            <ResizablePanelGroup direction="horizontal" className="h-full">
              {/* Main Reader Panel */}
              <ResizablePanel defaultSize={sidePanelOpen ? 65 : 100} minSize={40}>
                <div 
                  ref={readerContainerRef}
                  className="p-8 bg-muted/30 h-full overflow-auto"
                  onClick={handleOutsideClick}
                >
                  <motion.div
                    initial={{ opacity: 0, scale: 1 }}
                    animate={{ opacity: 1, scale: zoom / 100 }}
                    transition={{ 
                      duration: 0.3,
                      scale: { duration: 0.2, ease: [0.4, 0, 0.2, 1] }
                    }}
                    className="max-w-3xl mx-auto bg-card rounded-lg shadow-lg p-12 md:p-16 origin-top"
                  >
                    {/* Reader Header */}
                    <header className="text-center mb-12 pb-8 border-b">
                      <h1 className="text-4xl md:text-5xl font-bold mb-4 leading-tight">{title || "Untitled Note"}</h1>
                      {tags.length > 0 && (
                        <div className="flex flex-wrap justify-center gap-2 mb-4">
                          {tags.map((tag, index) => (
                            <Badge 
                              key={index}
                              variant="secondary"
                              className="text-xs"
                            >
                              {tag}
                            </Badge>
                          ))}
                        </div>
                      )}
                      {currentNote && (
                        <p className="text-sm text-muted-foreground">
                          Updated {formatDistanceToNow(new Date(currentNote.updated_at), { addSuffix: true })}
                        </p>
                      )}
                    </header>

                    {/* Reader Content */}
                    <article 
                      ref={readerContentRef}
                      className={`reader-content reader-content-images-clickable ${highlightMode ? 'highlight-mode-active' : ''}`}
                      style={getHighlightColorStyles()}
                      onClick={(e) => {
                        if ((e.target as HTMLElement).tagName === 'IMG') {
                          handleReaderImageClick(e);
                          return;
                        }
                        const root = readerContentRef.current;
                        const target = root && findClickedVerse(root, e.target as Element);
                        const anchor = root && target && resolveVerseElement(root, target);
                        if (target && anchor) selectVerseTarget(target, anchor);
                        handleReaderContentClick(e);
                      }}
                      onMouseUp={handleTextSelection}
                      dangerouslySetInnerHTML={{ __html: content || '<p class="text-muted-foreground italic">No content yet...</p>' }}
                    />
                  </motion.div>
                </div>
              </ResizablePanel>

              {/* Presenter Side Panel */}
              {sidePanelOpen && highlightMode && spotlightSettings.enabled && (
                <>
                  <ResizableHandle withHandle />
                  <ResizablePanel defaultSize={35} minSize={20} maxSize={50}>
                    <PresenterSidePanel
                      spotlightText={spotlightText}
                      spotlightOpen={spotlightOpen}
                      spotlightSettings={spotlightSettings}
                      emphasisList={emphasisList}
                      currentPage={spotlightPage}
                      totalPages={spotlightTotalPages}
                      onPageChange={handleSidePanelPageChange}
                      onEmphasisChange={setEmphasisList}
                      onUpdateSettings={handleSaveSpotlightSettings}
                      audienceCount={presenterLiveState.audienceCount}
                      isLive={presenterLiveState.isLive}
                      audienceUrl={presenterLiveState.audienceUrl}
                      onCopyUrl={handleCopyAudienceUrl}
                      onOpenAudienceView={handleOpenAudienceView}
                    />
                  </ResizablePanel>
                </>
              )}
            </ResizablePanelGroup>
          )}
        </div>
      </div>

      {/* Highlight Settings Dialog */}
      <HighlightSettingsDialog
        open={highlightSettingsOpen}
        onOpenChange={setHighlightSettingsOpen}
        settings={highlightSettings}
        onSave={handleSaveHighlightSettings}
      />

      {/* Spotlight Popup - Only render if not suppressed */}
      {!suppressPopup && effectiveLiveViewMode === 'document' && (
        <DocumentSpotlightPopup
          isOpen={spotlightOpen && !spotlightImage}
          html={spotlightHtml}
          title={title}
          settings={spotlightSettings}
          emphasisList={emphasisList}
          onEmphasisChange={setEmphasisList}
          zoom={documentZoom}
          onZoomChange={setDocumentZoom}
          size={documentSize}
          onSizeChange={setDocumentSize}
          onScrollChange={handleDocumentScroll}
          onClose={handleSpotlightClose}
        />
      )}
      {!suppressPopup && effectiveLiveViewMode === 'slide' && (
        <SpotlightPopup
          text={spotlightText}
          isOpen={spotlightOpen}
          onClose={handleSpotlightClose}
          settings={spotlightSettings}
          onUpdateSettings={handleSaveSpotlightSettings}
          onEmphasisChange={setEmphasisList}
          onPageChange={(page, total) => {
            setSpotlightPage(page);
            setSpotlightTotalPages(total);
          }}
        />
      )}

      {/* Spotlight Settings Dialog */}
      <SpotlightSettingsDialog
        open={spotlightSettingsOpen}
        onOpenChange={setSpotlightSettingsOpen}
        settings={spotlightSettings}
        onSave={handleSaveSpotlightSettings}
      />

      {/* Scripture Search Sidebar - Right side */}
      <ScriptureSearchSidebar
        isOpen={scriptureSearchOpen}
        onClose={() => setScriptureSearchOpen(false)}
        onInsertScripture={handleInsertScripture}
        insertAtCursor={handleInsertAtCursor}
      />

      {/* Not-converted review panel (non-blocking so the note stays visible) */}
      {reviewOpen && (
        <div className="fixed right-4 top-20 z-50 w-96 max-h-[75vh] flex flex-col rounded-xl border bg-card text-card-foreground shadow-2xl">
          <div className="flex items-center justify-between border-b px-4 py-3">
            <div>
              <p className="font-semibold">Not converted to ESV</p>
              <p className="text-xs text-muted-foreground">Click a verse to go there. Type the correct reference, then Convert.</p>
            </div>
            <Button variant="ghost" size="icon" onClick={() => setReviewOpen(false)}><X className="h-4 w-4" /></Button>
          </div>
          <div className="overflow-y-auto p-3 space-y-2">
            {unclearList.length === 0 && (
              <p className="text-sm text-muted-foreground p-4 text-center">Everything is converted. Nothing marked "?".</p>
            )}
            {unclearList.map((u) => (
              <div key={`${u.index}-${u.marker}`} className="rounded-lg border p-3 space-y-2">
                <button className="w-full text-left" onClick={() => handleJumpToUnclear(u)}>
                  <p className="font-medium text-sm text-primary hover:underline">{u.ref} ?</p>
                  <p className="text-xs text-muted-foreground line-clamp-2">{u.context}</p>
                </button>
                <div className="flex gap-2">
                  <Input
                    value={fixInputs[u.index] ?? ""}
                    onChange={(e) => setFixInputs((p) => ({ ...p, [u.index]: e.target.value }))}
                    onKeyDown={(e) => { if (e.key === 'Enter') handleFixUnclear(u); }}
                    placeholder="e.g. Hebrews 4:14-16"
                    className="h-8 text-sm"
                  />
                  <Button size="sm" className="h-8" disabled={fixingIndex !== null} onClick={() => handleFixUnclear(u)}>
                    {fixingIndex === u.index ? <Loader2 className="h-4 w-4 animate-spin" /> : "Convert"}
                  </Button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}


      {/* Add Bookmark Dialog */}
      <AddBookmarkDialog
        open={addBookmarkOpen}
        defaultLabel={pendingBookmarkLabel}
        defaultColor={pickDefaultBookmarkColor(bookmarks.length)}
        onClose={() => setAddBookmarkOpen(false)}
        onConfirm={handleConfirmAddBookmark}
      />

    </div>
  );
}
