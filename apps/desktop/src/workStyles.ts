// Tauri supplies a fresh style-src nonce when serving the bundled page.
// The Vite development server leaves the placeholder untouched.
export function workStyleNonce(){
  const value=document.querySelector<HTMLMetaElement>('meta[name="work-styles"]')?.nonce;
  return value && value!=="__TAURI_STYLE_NONCE__"?value:"";
}
