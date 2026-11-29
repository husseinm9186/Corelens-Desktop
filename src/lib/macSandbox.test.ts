import { readFileSync } from 'fs';
import { join } from 'path';
import { fileURLToPath } from 'url';
import { describe, expect, it } from 'vitest';

/**
 * The Mac App Store's sandbox, as this repository asks for it. A store
 * reviewer refuses an app that asks for more than it uses, and a temporary
 * exception most of all; a helper the app starts that is not signed to
 * inherit the sandbox dies on launch. Both are one edit away, so both are
 * held here.
 */
const root = fileURLToPath(new URL('../..', import.meta.url));
const read = (p: string) => readFileSync(join(root, p), 'utf8');

/** The keys a plist sets to true, in order. */
function trueKeys(plist: string): string[] {
  return [...plist.matchAll(/<key>([^<]+)<\/key>\s*<true\/>/g)].map((m) => m[1] ?? '');
}
/** Every key a plist names. */
function keys(plist: string): string[] {
  return [...plist.matchAll(/<key>([^<]+)<\/key>/g)].map((m) => m[1] ?? '');
}

describe('what the sandboxed app asks for', () => {
  const app = read('src-tauri/macos/sandbox.entitlements');

  it('asks for the sandbox and what the app uses, and nothing else', () => {
    expect(keys(app).sort()).toEqual(
      [
        'com.apple.security.app-sandbox',
        // SSH, telnet, SNMP, the APIs, pings and traces: all go out.
        'com.apple.security.network.client',
        // The serial console.
        'com.apple.security.device.serial',
        // Folders and files the person picks in a dialog...
        'com.apple.security.files.user-selected.read-write',
        // ...and kept between starts.
        'com.apple.security.files.bookmarks.app-scope',
      ].sort(),
    );
    expect(trueKeys(app)).toHaveLength(5);
  });

  it('listens for nothing and asks for no exception', () => {
    expect(app).not.toContain('network.server');
    expect(app).not.toContain('temporary-exception');
  });

  it("signs the collector's programs to inherit the app's sandbox, with nothing of their own", () => {
    const inherit = read('sidecar/build/inherit.entitlements');
    expect(keys(inherit).sort()).toEqual(['com.apple.security.app-sandbox', 'com.apple.security.inherit']);
    expect(trueKeys(inherit)).toHaveLength(2);
  });

  it('says in plain words why it looks at the local network', () => {
    const info = read('src-tauri/Info.plist');
    const said = info.match(/<key>NSLocalNetworkUsageDescription<\/key>\s*<string>([^<]+)<\/string>/)?.[1] ?? '';
    expect(said.length).toBeGreaterThan(40);
    expect(said).toMatch(/network/i);
  });
});

describe('the sandboxed test build', () => {
  const wf = read('.github/workflows/mac-sandbox.yml');

  it('is built only when asked for, never on a push to main', () => {
    expect(wf).toMatch(/workflow_dispatch/);
    expect(wf).toMatch(/branches:\s*\[mac-sandbox\]/);
    expect(wf).not.toMatch(/branches:\s*\[main\]/);
  });

  it('carries the self-check, under a name and identifier of its own', () => {
    expect(wf).toContain('--features sandbox-check');
    expect(wf).toContain('com.corelens.desktop.sandboxcheck');
    expect(wf).toContain('src-tauri/macos/sandbox.entitlements');
    expect(wf).toContain('sidecar/build/inherit.entitlements');
    expect(wf).toContain('--sandbox-check');
  });

  it('runs the ping tests on a Mac, as the release build does', () => {
    expect(wf).toContain('cargo test -p corelens-probe --lib icmp');
    const mac = read('.github/workflows/build.yml').split('bundle-macos:')[1]?.split(/\n {2}[a-z-]+:\n/)[0] ?? '';
    expect(mac).toContain('cargo test -p corelens-probe --lib icmp');
  });

  it('keeps the self-check compiling on every push', () => {
    expect(read('.github/workflows/build.yml')).toContain('cargo clippy -p corelens --all-targets --features sandbox-check');
  });
});
