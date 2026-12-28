//! Salvar arquivos: a pessoa escolhe onde, e só então o arquivo é escrito.
use std::path::{Path, PathBuf};
use std::sync::Mutex;

use tauri::ipc::{InvokeBody, Request};
use tauri::{State, WebviewWindow};

/// Pasta escolhida para a exportação de vários arquivos. A página nunca informa caminhos.
#[derive(Default)]
pub struct Pasta(Mutex<Option<PathBuf>>);

/// Nos testes automáticos não há quem responda à janela de salvar.
fn pasta_de_teste() -> Option<PathBuf> {
    std::env::var_os("CONSTRUTOR_SALVAR_EM").map(PathBuf::from)
}

fn cabecalho(r: &Request<'_>, nome: &str) -> String {
    let v = r.headers().get(nome).and_then(|v| v.to_str().ok());
    percent_encoding::percent_decode_str(v.unwrap_or_default())
        .decode_utf8_lossy()
        .into_owned()
}

/// Fica só com o nome, sem pastas nem sinais que o Windows recusa.
fn so_nome(nome: &str) -> String {
    let limpo: String = nome
        .chars()
        .map(|c| if c.is_control() || r#"\/:*?"<>|"#.contains(c) { '_' } else { c })
        .collect();
    match limpo.trim_matches(['.', ' ']) {
        "" => "mapa".into(),
        n => n.into(),
    }
}

/// Em lote ninguém confirma a troca de um arquivo: o repetido ganha um número.
fn livre(pasta: &Path, nome: &str) -> PathBuf {
    let (antes, fim) = nome.rsplit_once('.').unwrap_or((nome, ""));
    let mut p = pasta.join(nome);
    let mut n = 2;
    while p.exists() {
        p = pasta.join(format!("{antes} ({n}).{fim}"));
        n += 1;
    }
    p
}

async fn perguntar(janela: &WebviewWindow, nome: &str) -> Option<PathBuf> {
    let fim = Path::new(nome).extension()?.to_str()?;
    let tipo = match fim {
        "png" => "Imagem PNG",
        "uvtt" => "Mapa para mesa virtual",
        _ => "Arquivo do Construtor de mapas",
    };
    rfd::AsyncFileDialog::new()
        .set_parent(janela)
        .set_title("Salvar")
        .set_file_name(nome)
        .add_filter(tipo, &[fim])
        .save_file()
        .await
        .map(|f| f.path().to_owned())
}

/// Devolve `false` quando a pessoa desiste.
#[tauri::command]
pub async fn salvar(
    janela: WebviewWindow,
    pasta: State<'_, Pasta>,
    request: Request<'_>,
) -> Result<bool, String> {
    let InvokeBody::Raw(dados) = request.body() else {
        return Err("Não foi possível ler o arquivo para salvar.".into());
    };
    let nome = so_nome(&cabecalho(&request, "nome"));
    let escolhida = if cabecalho(&request, "lote") == "1" {
        pasta.0.lock().ok().and_then(|p| p.clone())
    } else {
        pasta_de_teste()
    };
    let destino = match escolhida {
        Some(p) => Some(livre(&p, &nome)),
        None => perguntar(&janela, &nome).await,
    };
    let Some(destino) = destino else {
        return Ok(false);
    };
    std::fs::write(&destino, dados)
        .map(|()| true)
        .map_err(|e| format!("Não foi possível salvar em {}: {e}", destino.display()))
}

#[tauri::command]
pub async fn escolher_pasta(
    janela: WebviewWindow,
    pasta: State<'_, Pasta>,
) -> Result<bool, String> {
    let p = match pasta_de_teste() {
        Some(p) => Some(p),
        None => rfd::AsyncFileDialog::new()
            .set_parent(&janela)
            .set_title("Escolha a pasta das imagens")
            .pick_folder()
            .await
            .map(|f| f.path().to_owned()),
    };
    let escolheu = p.is_some();
    *pasta.0.lock().map_err(|e| e.to_string())? = p;
    Ok(escolheu)
}

#[cfg(test)]
mod testes {
    use super::*;

    #[test]
    fn o_nome_nunca_sai_da_pasta() {
        assert_eq!(so_nome("..\\..\\a/b.json"), "_.._a_b.json");
        assert_eq!(so_nome("Salão.mesa.json"), "Salão.mesa.json");
        assert_eq!(so_nome(".."), "mapa");
    }

    #[test]
    fn em_lote_nao_apaga_o_que_ja_existe() {
        let d = std::env::temp_dir().join(format!("construtor-livre-{}", std::process::id()));
        std::fs::create_dir_all(&d).unwrap();
        assert_eq!(livre(&d, "a.png"), d.join("a.png"));
        std::fs::write(d.join("a.png"), "1").unwrap();
        assert_eq!(livre(&d, "a.png"), d.join("a (2).png"));
        std::fs::remove_dir_all(&d).unwrap();
    }
}
