/// Music Room is a self-contained web app (www/) shown in a native window.
/// Every sound is synthesized with the Web Audio API, so no native commands or plugins are needed.
#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .run(tauri::generate_context!())
        .expect("error while running Music Room");
}
