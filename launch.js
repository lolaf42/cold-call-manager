const { spawn } = require('child_process')
const path = require('path')

const env = { ...process.env }

// Claude Code sets this, which makes Electron run as plain Node.js
delete env.ELECTRON_RUN_AS_NODE

// Ubuntu 24.04 restricts unprivileged user namespaces (apparmor_restrict_unprivileged_userns=1).
// Without setuid on chrome-sandbox, Electron falls back to credential probing via
// D-Bus / XDG_RUNTIME_DIR and crashes (FATAL:credentials.cc). Removing these vars
// forces a no-keyring fallback that works.
delete env.DBUS_SESSION_BUS_ADDRESS
delete env.XDG_RUNTIME_DIR
delete env.GNOME_KEYRING_CONTROL
delete env.GNOME_KEYRING_PID

// Force X11 backend — Wayland mode has additional credential probing that also crashes
delete env.WAYLAND_DISPLAY
env.GDK_BACKEND = 'x11'
env.DISPLAY = env.DISPLAY || ':0'

const bin = path.join(__dirname, 'node_modules', 'electron', 'dist', 'electron')
const args = ['--no-sandbox', '--password-store=basic', '--disable-dev-shm-usage', __dirname]

const proc = spawn(bin, args, { env, stdio: 'inherit' })
proc.on('exit', code => process.exit(code ?? 0))
