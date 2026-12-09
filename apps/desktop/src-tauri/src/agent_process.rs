//! One private Node process with an empty capability set. The broker checks
//! the suspended child's token before sending scene content or running JS.
use crate::host::{Error, Result};
use serde_json::Value;
use std::{
    ffi::{OsStr, OsString},
    fs::{File, OpenOptions},
    io::{self, Read, Write},
    mem::{size_of, size_of_val},
    os::windows::{
        ffi::{OsStrExt, OsStringExt},
        fs::OpenOptionsExt,
        io::{AsRawHandle, FromRawHandle, OwnedHandle},
        process::CommandExt,
    },
    path::{Path, PathBuf},
    process::Command,
    ptr::{null, null_mut},
};
use windows_sys::Win32::{
    Foundation::*,
    Security::{
        Authorization::ConvertSidToStringSidW,
        Isolation::{
            CreateAppContainerProfile, DeleteAppContainerProfile,
            DeriveAppContainerSidFromAppContainerName, GetAppContainerFolderPath,
        },
        *,
    },
    System::{
        Com::CoTaskMemFree, JobObjects::*, SystemInformation::GetSystemDirectoryW, Threading::*,
    },
};

fn check(ok: i32) -> io::Result<()> {
    if ok == 0 {
        Err(io::Error::last_os_error())
    } else {
        Ok(())
    }
}
fn wide(value: &OsStr) -> Vec<u16> {
    value.encode_wide().chain(Some(0)).collect()
}

unsafe fn copy_wide(raw: *const u16) -> OsString {
    let mut len = 0;
    while *raw.add(len) != 0 {
        len += 1;
    }
    OsString::from_wide(std::slice::from_raw_parts(raw, len))
}

struct Sid(PSID);
impl Sid {
    fn derive(name: &[u16]) -> io::Result<Self> {
        let mut sid = null_mut();
        let hr = unsafe { DeriveAppContainerSidFromAppContainerName(name.as_ptr(), &mut sid) };
        if hr < 0 {
            return Err(io::Error::from_raw_os_error(hr));
        }
        Ok(Self(sid))
    }
    fn as_string(&self) -> io::Result<String> {
        unsafe {
            let mut raw = null_mut();
            check(ConvertSidToStringSidW(self.0, &mut raw))?;
            let text = copy_wide(raw).to_string_lossy().into_owned();
            LocalFree(raw.cast());
            Ok(text)
        }
    }
}
impl Drop for Sid {
    fn drop(&mut self) {
        unsafe {
            FreeSid(self.0);
        }
    }
}

fn system_dir() -> io::Result<PathBuf> {
    let mut buffer = [0u16; 32768];
    let n = unsafe { GetSystemDirectoryW(buffer.as_mut_ptr(), buffer.len() as u32) } as usize;
    if n == 0 || n >= buffer.len() {
        return Err(io::Error::last_os_error());
    }
    Ok(OsString::from_wide(&buffer[..n]).into())
}

pub(crate) struct Runtime {
    // The open executable denies writes and replacement for this runtime's lifetime.
    _image: File,
    directory: tempfile::TempDir,
    system_dir: PathBuf,
    data_dir: PathBuf,
    profile: ContainerProfile,
}

// A unique profile gives each host its own Windows object namespace.
// Windows needs the profile registered before it can launch the child.
struct ContainerProfile(Vec<u16>);
impl ContainerProfile {
    fn create() -> io::Result<(Self, Sid)> {
        let name = wide(OsStr::new(&format!(
            "DyUI.Agent.{}",
            ulid::Ulid::generate()
        )));
        let mut raw = null_mut();
        let hr = unsafe {
            CreateAppContainerProfile(
                name.as_ptr(),
                name.as_ptr(),
                name.as_ptr(),
                null(),
                0,
                &mut raw,
            )
        };
        if hr < 0 {
            return Err(io::Error::other(format!(
                "CreateAppContainerProfile failed ({hr:#x})"
            )));
        }
        Ok((Self(name), Sid(raw)))
    }
}
impl Drop for ContainerProfile {
    fn drop(&mut self) {
        unsafe {
            DeleteAppContainerProfile(self.0.as_ptr());
        }
    }
}
impl Runtime {
    pub fn stage(resources: &Path) -> Result<Self> {
        let system_dir = system_dir()?;
        let directory = tempfile::Builder::new().prefix("dyui-agent-").tempdir()?;
        let path = directory.path().join("node.exe");
        std::fs::copy(resources.join("node.exe"), &path)?;
        let mut image = OpenOptions::new().read(true).share_mode(1).open(&path)?;
        let manifest: Value =
            serde_json::from_str(include_str!(concat!(env!("OUT_DIR"), "/checksums.json")))?;
        crate::transport::verify_resource(&mut image, &manifest["node.exe"])?;
        // Only this disposable copy and its otherwise empty directory get the
        // package SID ACL. No grant is applied to the user's profile or install.
        let (profile, sid) = ContainerProfile::create()?;
        let sid_text = sid.as_string()?;
        let mut folder = null_mut();
        let hr =
            unsafe { GetAppContainerFolderPath(wide(OsStr::new(&sid_text)).as_ptr(), &mut folder) };
        if hr < 0 {
            return Err(
                io::Error::other(format!("GetAppContainerFolderPath failed ({hr:#x})")).into(),
            );
        }
        let data_dir = unsafe {
            let path = PathBuf::from(copy_wide(folder));
            CoTaskMemFree(folder.cast());
            path
        };
        let grant = format!("*{sid_text}:(OI)(CI)(RX)");
        let result = Command::new(system_dir.join("icacls.exe"))
            .arg(directory.path())
            .args(["/grant", &grant])
            .creation_flags(CREATE_NO_WINDOW)
            .output()?;
        if !result.status.success() {
            return Err(Error::Denied);
        }
        Ok(Self {
            _image: image,
            directory,
            system_dir,
            data_dir,
            profile,
        })
    }

    pub fn exchange(&self, request: &Value) -> Result<Value> {
        let module = include_str!(concat!(env!("OUT_DIR"), "/agent.base64"));
        self.run(
            &format!("await import('data:text/javascript;base64,{module}')"),
            request,
        )
    }

    // The entry point is chosen by the host binary. Only the pipe carries turn data.
    fn run(&self, entry: &str, request: &Value) -> Result<Value> {
        let bytes = serde_json::to_vec(request)?;
        if bytes.len() > 32 * 1024 {
            return Err(Error::Protocol);
        }
        let sid = Sid::derive(&self.profile.0)?;
        let (input, mut send) = io::pipe()?;
        let (mut receive, output) = io::pipe()?;
        let handles = [input.as_raw_handle(), output.as_raw_handle()];
        for handle in handles {
            check(unsafe {
                SetHandleInformation(handle, HANDLE_FLAG_INHERIT, HANDLE_FLAG_INHERIT)
            })?;
        }
        let job = new_job()?;
        let caps = SECURITY_CAPABILITIES {
            AppContainerSid: sid.0,
            ..Default::default()
        };
        let jobs = [job.as_raw_handle()];
        // PROCESS_CREATION_CHILD_PROCESS_RESTRICTED
        let child_policy = 1u32;
        // All referenced attribute values outlive CreateProcessW.
        let mut attrs = Attributes::new(4)?;
        unsafe {
            attrs.add(PROC_THREAD_ATTRIBUTE_SECURITY_CAPABILITIES, &caps)?;
            attrs.add(PROC_THREAD_ATTRIBUTE_HANDLE_LIST, &handles)?;
            attrs.add(PROC_THREAD_ATTRIBUTE_JOB_LIST, &jobs)?;
            attrs.add(PROC_THREAD_ATTRIBUTE_CHILD_PROCESS_POLICY, &child_policy)?;
        }
        let mut startup = STARTUPINFOEXW::default();
        startup.StartupInfo.cb = size_of::<STARTUPINFOEXW>() as u32;
        startup.StartupInfo.dwFlags = STARTF_USESTDHANDLES;
        startup.StartupInfo.hStdInput = handles[0];
        startup.StartupInfo.hStdOutput = handles[1];
        startup.StartupInfo.hStdError = handles[1];
        startup.lpAttributeList = attrs.ptr();
        let exe = wide(self.directory.path().join("node.exe").as_os_str());
        let cwd = wide(self.directory.path().as_os_str());
        let args = format!(
            "node.exe --no-addons --disable-proto=throw --input-type=module -e \"{entry}\""
        );
        let mut cmd = wide(OsStr::new(&args));
        let temp = self.data_dir.join("Temp");
        let mut env = Vec::new();
        for (key, path) in [
            ("LOCALAPPDATA=", self.data_dir.as_path()),
            (
                "SystemRoot=",
                self.system_dir.parent().ok_or(Error::Denied)?,
            ),
            ("TEMP=", temp.as_path()),
            ("TMP=", temp.as_path()),
            ("USERPROFILE=", self.data_dir.as_path()),
        ] {
            let mut entry = OsString::from(key);
            entry.push(path);
            env.extend(wide(&entry));
        }
        env.push(0);
        let mut info = PROCESS_INFORMATION::default();
        unsafe {
            check(CreateProcessW(
                exe.as_ptr(),
                cmd.as_mut_ptr(),
                null(),
                null(),
                1,
                CREATE_SUSPENDED
                    | CREATE_UNICODE_ENVIRONMENT
                    | DETACHED_PROCESS
                    | EXTENDED_STARTUPINFO_PRESENT,
                env.as_ptr().cast(),
                cwd.as_ptr(),
                &startup.StartupInfo,
                &mut info,
            ))
            .map_err(|e| io::Error::new(e.kind(), format!("launch P3: {e}")))?;
        }
        let process = unsafe { OwnedHandle::from_raw_handle(info.hProcess) };
        let thread = unsafe { OwnedHandle::from_raw_handle(info.hThread) };
        drop((input, output));
        verify_token(&process, &sid)?;
        if unsafe { ResumeThread(thread.as_raw_handle()) } == u32::MAX {
            return Err(io::Error::last_os_error().into());
        }
        let writer = std::thread::spawn(move || send.write_all(&bytes));
        let reader = std::thread::spawn(move || {
            let mut bytes = Vec::new();
            receive.by_ref().take(2049).read_to_end(&mut bytes)?;
            Ok::<_, io::Error>(bytes)
        });
        let wait = unsafe { WaitForSingleObject(process.as_raw_handle(), 10_000) };
        // Closing the private job also unblocks both pipe threads on timeout.
        drop(job);
        writer.join().map_err(|_| Error::Protocol)??;
        let reply = reader.join().map_err(|_| Error::Protocol)??;
        let mut code = 0;
        check(unsafe { GetExitCodeProcess(process.as_raw_handle(), &mut code) })?;
        if wait != WAIT_OBJECT_0 || code != 0 || reply.len() > 2048 {
            return Err(io::Error::other(format!(
                "P3 worker failed (wait {wait}, exit {code:#x}, {} bytes)",
                reply.len()
            ))
            .into());
        }
        Ok(serde_json::from_slice(&reply)?)
    }
}

// The Win32 attribute list requires pointer-aligned storage and a matching delete.
struct Attributes(Vec<usize>);
impl Attributes {
    fn new(count: u32) -> io::Result<Self> {
        let mut bytes = 0;
        unsafe {
            InitializeProcThreadAttributeList(null_mut(), count, 0, &mut bytes);
        }
        let mut storage = vec![0usize; bytes.div_ceil(size_of::<usize>())];
        check(unsafe {
            InitializeProcThreadAttributeList(storage.as_mut_ptr().cast(), count, 0, &mut bytes)
        })?;
        Ok(Self(storage))
    }
    fn ptr(&mut self) -> LPPROC_THREAD_ATTRIBUTE_LIST {
        self.0.as_mut_ptr().cast()
    }
    unsafe fn add<T>(&mut self, attribute: u32, value: &T) -> io::Result<()> {
        check(UpdateProcThreadAttribute(
            self.ptr(),
            0,
            attribute as usize,
            (value as *const T).cast(),
            size_of_val(value),
            null_mut(),
            null(),
        ))
    }
}
impl Drop for Attributes {
    fn drop(&mut self) {
        unsafe {
            DeleteProcThreadAttributeList(self.ptr());
        }
    }
}

fn new_job() -> io::Result<OwnedHandle> {
    unsafe {
        let h = CreateJobObjectW(null(), null());
        if h.is_null() {
            return Err(io::Error::last_os_error());
        }
        let job = OwnedHandle::from_raw_handle(h);
        let mut limits = JOBOBJECT_EXTENDED_LIMIT_INFORMATION::default();
        limits.BasicLimitInformation.LimitFlags =
            JOB_OBJECT_LIMIT_KILL_ON_JOB_CLOSE | JOB_OBJECT_LIMIT_ACTIVE_PROCESS;
        limits.BasicLimitInformation.ActiveProcessLimit = 1;
        check(SetInformationJobObject(
            h,
            JobObjectExtendedLimitInformation,
            (&limits as *const JOBOBJECT_EXTENDED_LIMIT_INFORMATION).cast(),
            size_of_val(&limits) as u32,
        ))?;
        Ok(job)
    }
}

fn verify_token(process: &OwnedHandle, expected: &Sid) -> Result<()> {
    unsafe {
        let mut raw = null_mut();
        check(OpenProcessToken(
            process.as_raw_handle(),
            TOKEN_QUERY,
            &mut raw,
        ))?;
        let _token = OwnedHandle::from_raw_handle(raw);
        // Aligned storage also holds the pointed-to SID for the duration of EqualSid.
        let mut storage = [0usize; 128];
        let mut len = 0;
        let mut query = |class, buffer: &mut [usize]| {
            check(GetTokenInformation(
                raw,
                class,
                buffer.as_mut_ptr().cast(),
                size_of_val(buffer) as u32,
                &mut len,
            ))
        };
        query(TokenIsAppContainer, &mut storage)?;
        if storage[0] != 1 {
            return Err(Error::Denied);
        }
        query(TokenAppContainerSid, &mut storage)?;
        let actual =
            (*(storage.as_ptr().cast::<TOKEN_APPCONTAINER_INFORMATION>())).TokenAppContainer;
        if actual.is_null() || EqualSid(actual, expected.0) == 0 {
            return Err(Error::Denied);
        }
        query(TokenCapabilities, &mut storage)?;
        if (*(storage.as_ptr().cast::<TOKEN_GROUPS>())).GroupCount != 0 {
            return Err(Error::Denied);
        }
    }
    Ok(())
}

#[cfg(test)]
mod tests {
    use super::*;
    use std::os::windows::io::BorrowedHandle;

    #[test]
    fn ordinary_host_identity_cannot_admit_a_worker() {
        let host = unsafe { BorrowedHandle::borrow_raw(GetCurrentProcess()) };
        let process = host.try_clone_to_owned().unwrap();
        assert!(matches!(
            verify_token(
                &process,
                &Sid::derive(&wide(OsStr::new("DyUI.Agent.Test"))).unwrap()
            ),
            Err(Error::Denied)
        ));
    }

    #[test]
    fn substituted_node_is_rejected_before_launch() {
        let source = tempfile::tempdir().unwrap();
        std::fs::write(source.path().join("node.exe"), b"fixture").unwrap();
        assert!(matches!(
            Runtime::stage(source.path()),
            Err(Error::Protocol)
        ));
    }

    #[test]
    fn container_cannot_read_private_fixture_or_modify_its_runtime() {
        let private = tempfile::tempdir().unwrap();
        let note = private.path().join("private-note.txt");
        std::fs::write(&note, b"private fixture").unwrap();
        let resources = Path::new(env!("CARGO_MANIFEST_DIR")).join("gen/controller");
        let runtime = Runtime::stage(&resources).unwrap();
        // Exercise the OS permissions directly against disposable fixtures.
        let inspect =
            "import fs from 'node:fs'; const path=JSON.parse(fs.readFileSync(0,'utf8')); \
            function attempt(f){try{f();return 'allowed'}catch(e){return e.code}} \
            const read=attempt(()=>fs.readFileSync(path)); \
            const write=attempt(()=>fs.writeFileSync('fixture.tmp','test',{flag:'wx'})); \
            fs.writeFileSync(1,JSON.stringify({read,write}));";
        let reply = runtime.run(inspect, &serde_json::json!(note)).unwrap();
        for field in ["read", "write"] {
            assert!(
                matches!(reply[field].as_str(), Some("EACCES" | "EPERM")),
                "{reply}"
            );
        }
        assert!(!runtime.directory.path().join("fixture.tmp").exists());
    }
}
