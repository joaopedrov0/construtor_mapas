//! Aplicativo de computador: mostra o mesmo site, guardado dentro do programa, em uma janela própria.
#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]

mod salvar;

use std::sync::atomic::{AtomicUsize, Ordering};

use tauri::webview::{NewWindowResponse, WebviewWindowBuilder};
use tauri::{AppHandle, Url, WebviewUrl, Wry};

/// Cada janela precisa de um nome só dela.
static JANELAS: AtomicUsize = AtomicUsize::new(0);

/// Endereços do próprio aplicativo. O resto é da internet.
fn de_casa(url: &Url) -> bool {
    matches!(url.scheme(), "tauri" | "about" | "blob" | "data")
        || url.host_str() == Some("tauri.localhost")
}

/// Links de fora abrem no navegador da pessoa, nunca dentro do aplicativo.
fn no_navegador(url: &Url) {
    if matches!(url.scheme(), "http" | "https") {
        let _ = open::that_detached(url.as_str());
    }
}

fn janela(app: &AppHandle, url: WebviewUrl) -> WebviewWindowBuilder<'_, Wry, AppHandle> {
    let nome = format!("janela-{}", JANELAS.fetch_add(1, Ordering::Relaxed));
    let dono = app.clone();
    WebviewWindowBuilder::new(app, nome, url)
        .title("Construtor de mapas")
        .inner_size(1360.0, 820.0)
        .min_inner_size(820.0, 560.0)
        // arrastar um .glb ou um mapa para a janela é tratado pela página
        .disable_drag_drop_handler()
        .on_navigation(|url| {
            let fica = de_casa(url);
            if !fica {
                no_navegador(url);
            }
            fica
        })
        .on_document_title_changed(|w, titulo| {
            let _ = w.set_title(&titulo);
        })
        // "Abrir na mesa", "Abrir construção" e a janela dos jogadores
        .on_new_window(move |url, medidas| {
            if !de_casa(&url) {
                no_navegador(&url);
                return NewWindowResponse::Deny;
            }
            let vazia = WebviewUrl::External("about:blank".parse().expect("endereço fixo"));
            match janela(&dono, vazia).window_features(medidas).build() {
                Ok(window) => NewWindowResponse::Create { window },
                Err(_) => NewWindowResponse::Deny,
            }
        })
}

fn main() {
    tauri::Builder::default()
        .manage(salvar::Pasta::default())
        .invoke_handler(tauri::generate_handler![
            salvar::salvar,
            salvar::escolher_pasta
        ])
        .setup(|app| {
            janela(app.handle(), WebviewUrl::App("index.html".into()))
                .maximized(true)
                .build()?;
            Ok(())
        })
        .run(tauri::generate_context!())
        .expect("não foi possível abrir o aplicativo");
}
