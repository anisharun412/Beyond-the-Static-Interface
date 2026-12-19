fn main() {
    for path in [
        "../../../packages/core/src",
        "../../../packages/data-plane/src",
        "../../../packages/catalog/src",
        "../../../packages/layout/src",
        "../../../packages/choreography/src",
        "../../../packages/protocol/src",
        "../../../packages/simulation/src",
        "../../../services/scene-controller",
        "../../../services/agent-runtime",
        "../../../workers/component-guest/src",
        "../../../package-lock.json",
        "../../../tests/desktop-provider.mjs",
    ] {
        println!("cargo:rerun-if-changed={path}");
    }
    let status = std::process::Command::new("node")
        .arg("../../../services/scene-controller/build.mjs")
        .arg(std::env::var_os("OUT_DIR").unwrap())
        .status()
        .expect("Install Node and run npm ci before building the host");
    assert!(status.success(), "Controller packaging failed");
    tauri_build::build()
}
