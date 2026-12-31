// Tauri supplies a fresh style-src nonce when serving the bundled page.
// The Vite development server omits the additional bundled-page policy.
export function workStyleNonce(){
  const policy=document.querySelector<HTMLMetaElement>("head > meta#work-style-policy");
  return policy?.content.match(/'nonce-([0-9]+)'/)?.[1]??"";
}
