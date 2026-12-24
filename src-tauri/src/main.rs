#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]

mod overlay_logic;
mod settings;

fn main() {
    // The Tauri shell is wired up after the native overlay is implemented.
    println!("nuomi-pet scaffold");
}

