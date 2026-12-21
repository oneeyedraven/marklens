use notify::{EventKind, RecommendedWatcher, RecursiveMode, Watcher};
use serde::Serialize;
use std::collections::{HashMap, HashSet};
use std::fs;
use std::path::{Path, PathBuf};
use std::sync::Mutex;
use std::time::{Duration, Instant};
use tauri::menu::{MenuBuilder, MenuItemBuilder, PredefinedMenuItem, SubmenuBuilder};
use tauri::{AppHandle, DragDropEvent, Emitter, Manager, State, WindowEvent};
use tauri_plugin_dialog::{DialogExt, MessageDialogKind};
use tauri_plugin_opener::OpenerExt;

const MARKDOWN_EXTS: &[&str] = &["md", "markdown", "mdown", "mkd", "mkdn", "mdtxt", "txt"];
const IGNORED_DIRS: &[&str] = &[
    "node_modules",
    ".git",
    ".svn",
    ".hg",
    "dist",
    "build",
    "release",
    "target",
    ".next",
    ".nuxt",
    "__pycache__",
    ".venv",
    "venv",
];

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct FileData {
    pub file_path: String,
    pub content: String,
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct FileTreeNode {
    pub name: String,
    pub path: String,
    #[serde(rename = "type")]
    pub node_type: String,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub children: Option<Vec<FileTreeNode>>,
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct FolderData {
    pub root_path: String,
    pub name: String,
    pub tree: Vec<FileTreeNode>,
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct SaveResult {
    pub success: bool,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub file_path: Option<String>,
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
struct MenuPayload {
    action: String,
    payload: Option<String>,
}

struct AppState {
    pending_files: Mutex<Vec<String>>,
    renderer_ready: Mutex<bool>,
    watchers: Mutex<HashMap<PathBuf, RecommendedWatcher>>,
    recently_saved: Mutex<HashMap<PathBuf, Instant>>,
}

impl Default for AppState {
    fn default() -> Self {
        Self {
            pending_files: Mutex::new(Vec::new()),
            renderer_ready: Mutex::new(false),
            watchers: Mutex::new(HashMap::new()),
            recently_saved: Mutex::new(HashMap::new()),
        }
    }
}

fn is_markdown_path(path: &Path) -> bool {
    path.extension()
        .and_then(|e| e.to_str())
        .map(|ext| MARKDOWN_EXTS.contains(&ext.to_ascii_lowercase().as_str()))
        .unwrap_or(false)
}

fn extract_markdown_args(args: &[String]) -> Vec<String> {
    let mut results = Vec::new();
    for arg in args.iter().skip(1) {
        if arg.is_empty() || arg.starts_with('-') {
            continue;
        }
        let path = PathBuf::from(arg);
        if path.is_file() && is_markdown_path(&path) {
            if let Ok(canonical) = path.canonicalize() {
                let s = clean_windows_prefix(&canonical);
                results.push(s);
            } else {
                results.push(arg.clone());
            }
        }
    }
    results
}

fn clean_windows_prefix(path: &Path) -> String {
    let s = path.to_string_lossy().to_string();
    s.strip_prefix(r"\\?\").unwrap_or(&s).to_string()
}

fn build_folder_tree(dir: &Path, depth: usize) -> Vec<FileTreeNode> {
    if depth > 8 {
        return Vec::new();
    }
    let ignored: HashSet<&str> = IGNORED_DIRS.iter().copied().collect();
    let Ok(entries) = fs::read_dir(dir) else {
        return Vec::new();
    };

    let mut dirs = Vec::new();
    let mut files = Vec::new();

    for entry in entries.flatten() {
        let name = entry.file_name().to_string_lossy().to_string();
        if name.starts_with('.') && name != ".github" {
            continue;
        }
        let path = entry.path();
        if path.is_dir() {
            if ignored.contains(name.as_str()) {
                continue;
            }
            let children = build_folder_tree(&path, depth + 1);
            if !children.is_empty() {
                dirs.push(FileTreeNode {
                    name,
                    path: clean_windows_prefix(&path),
                    node_type: "directory".to_string(),
                    children: Some(children),
                });
            }
        } else if path.is_file() && is_markdown_path(&path) {
            files.push(FileTreeNode {
                name,
                path: clean_windows_prefix(&path),
                node_type: "file".to_string(),
                children: None,
            });
        }
    }

    dirs.sort_by(|a, b| a.name.to_lowercase().cmp(&b.name.to_lowercase()));
    files.sort_by(|a, b| a.name.to_lowercase().cmp(&b.name.to_lowercase()));
    dirs.extend(files);
    dirs
}

fn emit_open_file(app: &AppHandle, file_path: &str) {
    let state = app.state::<AppState>();
    let ready = *state.renderer_ready.lock().unwrap();
    if !ready {
        state.pending_files.lock().unwrap().push(file_path.to_string());
        return;
    }
    if let Ok(content) = fs::read_to_string(file_path) {
        let _ = app.emit(
            "file:open-external",
            FileData {
                file_path: file_path.to_string(),
                content,
            },
        );
    }
}

#[tauri::command]
fn signal_ready(app: AppHandle, state: State<AppState>) {
    *state.renderer_ready.lock().unwrap() = true;
    let pending: Vec<String> = state.pending_files.lock().unwrap().drain(..).collect();
    for fp in pending {
        emit_open_file(&app, &fp);
    }
}

#[tauri::command]
async fn open_file_dialog(app: AppHandle) -> Result<Vec<FileData>, String> {
    let picked = app
        .dialog()
        .file()
        .set_title("Open Markdown File")
        .add_filter("Markdown Files", MARKDOWN_EXTS)
        .blocking_pick_files();

    let Some(paths) = picked else {
        return Ok(Vec::new());
    };

    let mut files = Vec::new();
    for p in paths {
        if let Some(path_buf) = p.as_path() {
            let file_path = clean_windows_prefix(path_buf);
            if let Ok(content) = fs::read_to_string(path_buf) {
                files.push(FileData { file_path, content });
            }
        }
    }
    Ok(files)
}

#[tauri::command]
async fn open_folder_dialog(app: AppHandle) -> Result<Option<FolderData>, String> {
    let picked = app
        .dialog()
        .file()
        .set_title("Open Markdown Workspace Folder")
        .blocking_pick_folder();

    let Some(folder) = picked else {
        return Ok(None);
    };

    let Some(path_buf) = folder.as_path() else {
        return Ok(None);
    };

    let root_path = clean_windows_prefix(path_buf);
    let name = path_buf
        .file_name()
        .map(|n| n.to_string_lossy().to_string())
        .unwrap_or_else(|| root_path.clone());
    let tree = build_folder_tree(path_buf, 0);

    Ok(Some(FolderData {
        root_path,
        name,
        tree,
    }))
}

#[tauri::command]
fn get_folder_tree(folder_path: String) -> Result<FolderData, String> {
    let path_buf = PathBuf::from(&folder_path);
    let name = path_buf
        .file_name()
        .map(|n| n.to_string_lossy().to_string())
        .unwrap_or_else(|| folder_path.clone());
    let tree = build_folder_tree(&path_buf, 0);
    Ok(FolderData {
        root_path: folder_path,
        name,
        tree,
    })
}

#[tauri::command]
fn read_file(file_path: String) -> Result<FileData, String> {
    let content = fs::read_to_string(&file_path).map_err(|e| e.to_string())?;
    Ok(FileData { file_path, content })
}

#[tauri::command]
fn resolve_and_read_relative(
    base_file_path: String,
    relative_path: String,
) -> Result<Option<FileData>, String> {
    let clean_rel = relative_path
        .split('#')
        .next()
        .unwrap_or("")
        .split('?')
        .next()
        .unwrap_or("");
    if clean_rel.is_empty() {
        return Ok(None);
    }

    let base_dir = Path::new(&base_file_path)
        .parent()
        .unwrap_or_else(|| Path::new("."));
    let joined = base_dir.join(clean_rel);
    if joined.is_file() && is_markdown_path(&joined) {
        let resolved = joined.canonicalize().unwrap_or(joined);
        let content = fs::read_to_string(&resolved).map_err(|e| e.to_string())?;
        return Ok(Some(FileData {
            file_path: clean_windows_prefix(&resolved),
            content,
        }));
    }
    Ok(None)
}

#[tauri::command]
fn save_file(
    file_path: String,
    content: String,
    state: State<AppState>,
) -> Result<SaveResult, String> {
    let path_buf = PathBuf::from(&file_path);
    let key = path_buf.canonicalize().unwrap_or_else(|_| path_buf.clone());
    state
        .recently_saved
        .lock()
        .unwrap()
        .insert(key, Instant::now());
    fs::write(&path_buf, content).map_err(|e| e.to_string())?;
    Ok(SaveResult {
        success: true,
        file_path: Some(file_path),
    })
}

#[tauri::command]
async fn save_file_as(
    app: AppHandle,
    default_name: String,
    content: String,
    state: State<'_, AppState>,
) -> Result<SaveResult, String> {
    let picked = app
        .dialog()
        .file()
        .set_title("Save Markdown File")
        .set_file_name(if default_name.is_empty() {
            "untitled.md".to_string()
        } else {
            default_name
        })
        .add_filter("Markdown Files", &["md", "markdown"])
        .blocking_save_file();

    let Some(target) = picked else {
        return Ok(SaveResult {
            success: false,
            file_path: None,
        });
    };

    let Some(path_buf) = target.as_path() else {
        return Ok(SaveResult {
            success: false,
            file_path: None,
        });
    };

    fs::write(path_buf, content).map_err(|e| e.to_string())?;
    let key = path_buf
        .canonicalize()
        .unwrap_or_else(|_| path_buf.to_path_buf());
    state
        .recently_saved
        .lock()
        .unwrap()
        .insert(key, Instant::now());

    Ok(SaveResult {
        success: true,
        file_path: Some(clean_windows_prefix(path_buf)),
    })
}

#[tauri::command]
async fn export_html(
    app: AppHandle,
    default_name: String,
    html: String,
) -> Result<SaveResult, String> {
    let base = default_name
        .rsplit_once('.')
        .map(|(stem, _)| stem)
        .unwrap_or(&default_name);
    let suggested = format!("{base}.html");

    let picked = app
        .dialog()
        .file()
        .set_title("Export as HTML")
        .set_file_name(suggested)
        .add_filter("HTML Document", &["html"])
        .blocking_save_file();

    let Some(target) = picked else {
        return Ok(SaveResult {
            success: false,
            file_path: None,
        });
    };

    let Some(path_buf) = target.as_path() else {
        return Ok(SaveResult {
            success: false,
            file_path: None,
        });
    };

    fs::write(path_buf, html).map_err(|e| e.to_string())?;
    Ok(SaveResult {
        success: true,
        file_path: Some(clean_windows_prefix(path_buf)),
    })
}

#[tauri::command]
fn watch_file(
    app: AppHandle,
    file_path: String,
    state: State<AppState>,
) -> Result<(), String> {
    let path_buf = PathBuf::from(&file_path);
    let canonical = path_buf.canonicalize().unwrap_or(path_buf);

    let mut watchers = state.watchers.lock().unwrap();
    if watchers.contains_key(&canonical) {
        return Ok(());
    }

    let watch_target = canonical.clone();
    let emit_path = clean_windows_prefix(&canonical);
    let app_handle = app.clone();

    let mut watcher = notify::recommended_watcher(move |res: notify::Result<notify::Event>| {
        if let Ok(event) = res {
            if matches!(event.kind, EventKind::Modify(_) | EventKind::Create(_)) {
                let st = app_handle.state::<AppState>();
                let skip = {
                    let map = st.recently_saved.lock().unwrap();
                    map.get(&watch_target)
                        .map(|t| t.elapsed() < Duration::from_millis(1500))
                        .unwrap_or(false)
                };
                if skip {
                    return;
                }
                if let Ok(content) = fs::read_to_string(&watch_target) {
                    let _ = app_handle.emit(
                        "file:changed-on-disk",
                        FileData {
                            file_path: emit_path.clone(),
                            content,
                        },
                    );
                }
            }
        }
    })
    .map_err(|e| e.to_string())?;

    watcher
        .watch(&canonical, RecursiveMode::NonRecursive)
        .map_err(|e| e.to_string())?;
    watchers.insert(canonical, watcher);
    Ok(())
}

#[tauri::command]
fn unwatch_file(file_path: String, state: State<AppState>) {
    let path_buf = PathBuf::from(&file_path);
    let canonical = path_buf.canonicalize().unwrap_or(path_buf);
    state.watchers.lock().unwrap().remove(&canonical);
}

#[tauri::command]
fn open_external(app: AppHandle, url: String) -> Result<(), String> {
    if url.starts_with("http://") || url.starts_with("https://") || url.starts_with("mailto:") {
        app.opener().open_url(url, None::<&str>).map_err(|e| e.to_string())?;
    }
    Ok(())
}

fn build_app_menu(app: &AppHandle) -> tauri::Result<tauri::menu::Menu<tauri::Wry>> {
    let file_menu = SubmenuBuilder::new(app, "File")
        .item(&MenuItemBuilder::with_id("new-file", "New Document").accelerator("CmdOrCtrl+N").build(app)?)
        .item(&MenuItemBuilder::with_id("open-file", "Open File...").accelerator("CmdOrCtrl+O").build(app)?)
        .item(&MenuItemBuilder::with_id("open-folder", "Open Folder...").accelerator("CmdOrCtrl+Shift+O").build(app)?)
        .separator()
        .item(&MenuItemBuilder::with_id("save-file", "Save").accelerator("CmdOrCtrl+S").build(app)?)
        .item(&MenuItemBuilder::with_id("save-file-as", "Save As...").accelerator("CmdOrCtrl+Shift+S").build(app)?)
        .separator()
        .item(&MenuItemBuilder::with_id("export-html", "Export as HTML...").build(app)?)
        .item(&MenuItemBuilder::with_id("print", "Print / Save as PDF...").accelerator("CmdOrCtrl+P").build(app)?)
        .separator()
        .item(&MenuItemBuilder::with_id("close-tab", "Close Tab").accelerator("CmdOrCtrl+W").build(app)?)
        .item(&PredefinedMenuItem::quit(app, Some("Exit"))?)
        .build()?;

    let edit_menu = SubmenuBuilder::new(app, "Edit")
        .item(&PredefinedMenuItem::undo(app, None)?)
        .item(&PredefinedMenuItem::redo(app, None)?)
        .separator()
        .item(&PredefinedMenuItem::cut(app, None)?)
        .item(&PredefinedMenuItem::copy(app, None)?)
        .item(&PredefinedMenuItem::paste(app, None)?)
        .item(&PredefinedMenuItem::select_all(app, None)?)
        .separator()
        .item(&MenuItemBuilder::with_id("find", "Find in Document").accelerator("CmdOrCtrl+F").build(app)?)
        .build()?;

    let theme_menu = SubmenuBuilder::new(app, "Theme")
        .item(&MenuItemBuilder::with_id("theme:system", "System").build(app)?)
        .item(&MenuItemBuilder::with_id("theme:light", "Light").build(app)?)
        .item(&MenuItemBuilder::with_id("theme:dark", "Dark").build(app)?)
        .item(&MenuItemBuilder::with_id("theme:sepia", "Sepia").build(app)?)
        .build()?;

    let view_menu = SubmenuBuilder::new(app, "View")
        .item(&MenuItemBuilder::with_id("toggle-sidebar", "Toggle Sidebar").accelerator("CmdOrCtrl+B").build(app)?)
        .item(&MenuItemBuilder::with_id("toggle-toc", "Toggle Table of Contents").accelerator("CmdOrCtrl+Shift+B").build(app)?)
        .item(&MenuItemBuilder::with_id("toggle-editor", "Toggle Split Editor").accelerator("CmdOrCtrl+E").build(app)?)
        .separator()
        .item(&theme_menu)
        .separator()
        .item(&MenuItemBuilder::with_id("zoom-in", "Zoom In").accelerator("CmdOrCtrl+=").build(app)?)
        .item(&MenuItemBuilder::with_id("zoom-out", "Zoom Out").accelerator("CmdOrCtrl+-").build(app)?)
        .item(&MenuItemBuilder::with_id("zoom-reset", "Reset Zoom").accelerator("CmdOrCtrl+0").build(app)?)
        .build()?;

    let help_menu = SubmenuBuilder::new(app, "Help")
        .item(&MenuItemBuilder::with_id("open-showcase", "Open Showcase Document").build(app)?)
        .item(&MenuItemBuilder::with_id("show-shortcuts", "Keyboard Shortcuts").build(app)?)
        .separator()
        .item(&MenuItemBuilder::with_id("about", "About MarkLens").build(app)?)
        .build()?;

    MenuBuilder::new(app)
        .items(&[&file_menu, &edit_menu, &view_menu, &help_menu])
        .build()
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    let initial_args: Vec<String> = std::env::args().collect();
    let initial_files = extract_markdown_args(&initial_args);

    tauri::Builder::default()
        .manage(AppState::default())
        .plugin(tauri_plugin_dialog::init())
        .plugin(tauri_plugin_opener::init())
        .plugin(tauri_plugin_single_instance::init(|app, args, _cwd| {
            let files = extract_markdown_args(&args);
            for fp in files {
                emit_open_file(app, &fp);
            }
            if let Some(window) = app.get_webview_window("main") {
                let _ = window.unminimize();
                let _ = window.set_focus();
            }
        }))
        .setup(move |app| {
            let state = app.state::<AppState>();
            state.pending_files.lock().unwrap().extend(initial_files);

            let menu = build_app_menu(app.handle())?;
            app.set_menu(menu)?;

            Ok(())
        })
        .on_menu_event(|app, event| {
            let id = event.id().as_ref();
            if id == "about" {
                let version = app.package_info().version.to_string();
                app.dialog()
                    .message(format!(
                        "MarkLens v{version}\n\nAn open-source, lightweight, professional Markdown viewer and editor.\n\nDeveloper: Rahul Shukla\nEmail: rahul@shuklarahul.co.in\nLicense: MIT"
                    ))
                    .title("About MarkLens")
                    .kind(MessageDialogKind::Info)
                    .show(|_| {});
                return;
            }

            if let Some(theme) = id.strip_prefix("theme:") {
                let _ = app.emit(
                    "menu:action",
                    MenuPayload {
                        action: "set-theme".to_string(),
                        payload: Some(theme.to_string()),
                    },
                );
            } else {
                let _ = app.emit(
                    "menu:action",
                    MenuPayload {
                        action: id.to_string(),
                        payload: None,
                    },
                );
            }
        })
        .on_window_event(|window, event| {
            if let WindowEvent::DragDrop(DragDropEvent::Drop { paths, .. }) = event {
                for p in paths {
                    if p.is_file() && is_markdown_path(p) {
                        let fp = clean_windows_prefix(p);
                        emit_open_file(window.app_handle(), &fp);
                    }
                }
            }
        })
        .invoke_handler(tauri::generate_handler![
            signal_ready,
            open_file_dialog,
            open_folder_dialog,
            get_folder_tree,
            read_file,
            resolve_and_read_relative,
            save_file,
            save_file_as,
            export_html,
            watch_file,
            unwatch_file,
            open_external
        ])
        .run(tauri::generate_context!())
        .expect("error while running MarkLens");
}
