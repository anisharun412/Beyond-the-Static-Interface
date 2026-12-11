import { useRef, useState } from "react";
import { invoke } from "@tauri-apps/api/core";

export type ProviderStatus = "offline" | "environment" | "windows";

export function ClaudeSettings({ status, refresh }: {
  status: ProviderStatus; refresh: () => Promise<ProviderStatus>;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [message, setMessage] = useState("");
  async function check() {
    const next = await refresh();
    setMessage(next === "offline" ? "No complete configuration found. You can keep saving offline." :
      "Configuration found. No message was sent to Claude.");
  }
  return <>
    <button type="button" className="provider" onClick={() => {
      setMessage("");
      dialog.current?.showModal();
    }}>{status === "offline" ? "Set up Claude" : "Claude settings"}</button>
    <dialog ref={dialog} aria-labelledby="claude-title" onKeyDown={event => event.stopPropagation()}>
      <h2 id="claude-title">Claude settings</h2>
      <p className="connection">{status === "offline" ? "Offline · No credentials configured" :
        status === "windows" ? "Configured in Windows Credential Manager" : "Configured by environment variables"}</p>
      <p>Saving and browsing notes work offline. Asking Claude or creating an AI note sends your prompt and scene excerpts to Anthropic and may incur API charges.</p>
      <ol>
        <li>Open <b>Windows Credentials</b> and choose <b>Add a generic credential</b>.</li>
        <li>Enter <code>DyUI/Anthropic</code> for the address, your Claude model ID for the user name, and your Anthropic API key for the password.</li>
        <li>Save in Windows, then choose <b>Check setup</b> here.</li>
      </ol>
      <p>To disconnect, remove the credential in Windows. A complete pair of DyUI environment variables takes priority.</p>
      <p role="status">{message}</p>
      <div className="settings-actions">
        <button onClick={() => void invoke("scene_open_credentials").catch(() =>
          setMessage("Open Credential Manager from the Windows Start menu."))}>Open Credential Manager</button>
        <button onClick={() => void check()}>Check setup</button>
        <button onClick={() => dialog.current?.close()}>Done</button>
      </div>
    </dialog>
  </>;
}
