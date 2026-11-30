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
        // The answers to pings and traces, and multicast name queries: the
        // sandbox counts a reply to an unconnected socket as incoming and
        // refuses it without this. Nothing listens on a port.
        'com.apple.security.network.server',
        // The serial console.
        'com.apple.security.device.serial',
        // Folders and files the person picks in a dialog...
        'com.apple.security.files.user-selected.read-write',
        // ...and kept between starts.
        'com.apple.security.files.bookmarks.app-scope',
      ].sort(),
    );
    expect(trueKeys(app)).toHaveLength(6);
  });

  it('asks for no exception', () => {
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
    // The store's edition: no updater in it.
    expect(wf).toContain('--features custom-protocol,store,sandbox-check -- --no-default-features');
    expect(wf).toContain('com.corelens.desktop.sandboxcheck');
    expect(wf).toContain('src-tauri/macos/sandbox.entitlements');
    expect(wf).toContain('--config src-tauri/tauri.store.conf.json');
    expect(wf).toContain('sidecar/build/inherit.entitlements');
    expect(wf).toContain('--sandbox-check');
  });

  it('runs the ping and bookmark tests on a Mac, as the release build does', () => {
    const mac = read('.github/workflows/build.yml').split('bundle-macos:')[1]?.split(/\n {2}[a-z-]+:\n/)[0] ?? '';
    for (const run of ['cargo test -p corelens-probe --lib icmp', 'cargo test -p corelens-macos']) {
      expect(wf).toContain(run);
      expect(mac).toContain(run);
    }
  });

  it('keeps the self-check and the store edition compiling on every push', () => {
    const build = read('.github/workflows/build.yml');
    expect(build).toContain('cargo clippy -p corelens --all-targets --features sandbox-check');
    expect(build).toContain('cargo clippy -p corelens --all-targets --no-default-features --features custom-protocol,store');
  });
});

describe("the store build's own configuration", () => {
  const overlay = JSON.parse(read('src-tauri/tauri.store.conf.json'));

  it("goes out under the identifier registered for the store, apart from the direct download's", () => {
    expect(overlay.identifier).toBe('com.ritajit.corelens');
    expect(JSON.parse(read('src-tauri/tauri.conf.json')).identifier).toBe('com.corelens.desktop');
  });

  it('signs with the sandbox entitlements and carries the privacy manifest', () => {
    expect(overlay.bundle.macOS.entitlements).toBe('macos/sandbox.entitlements');
    expect(overlay.bundle.macOS.files).toEqual({ 'Resources/PrivacyInfo.xcprivacy': 'macos/PrivacyInfo.xcprivacy' });
  });

  it("is filed under the store's category for it", () => {
    expect(overlay.bundle.category).toBe('DeveloperTool');
  });

  it("reaches the vendors' APIs through the system's proxy, as the direct download does", () => {
    // The updater plugin turned reqwest's system-proxy on for the direct
    // download; the store's build has no updater, so it is asked for by name.
    const line = read('src-tauri/Cargo.toml').match(/^reqwest = .*$/m)?.[0] ?? '';
    expect(line).toContain('"system-proxy"');
  });

  it('says it tracks no one and collects nothing', () => {
    const manifest = read('src-tauri/macos/PrivacyInfo.xcprivacy');
    expect(manifest).toMatch(/<key>NSPrivacyTracking<\/key>\s*<false\/>/);
    expect(manifest).toMatch(/<key>NSPrivacyTrackingDomains<\/key>\s*<array\/>/);
    expect(manifest).toMatch(/<key>NSPrivacyCollectedDataTypes<\/key>\s*<array\/>/);
  });

  it('gives a reason for each API Apple asks a reason for, and only those it uses', () => {
    const manifest = read('src-tauri/macos/PrivacyInfo.xcprivacy');
    const categories = [...manifest.matchAll(/<string>(NSPrivacyAccessedAPICategory\w+)<\/string>/g)].map((m) => m[1] ?? '');
    // File sizes and permissions are read with stat; time is measured with
    // the system's uptime clock.
    expect(categories.sort()).toEqual(['NSPrivacyAccessedAPICategoryFileTimestamp', 'NSPrivacyAccessedAPICategorySystemBootTime']);
    // Inside the container, files the person picked, and elapsed time.
    for (const reason of ['C617.1', '3B52.1', '35F9.1']) expect(manifest).toContain(`<string>${reason}</string>`);
  });
});

describe('the Mac App Store package', () => {
  const wf = read('.github/workflows/mac-store.yml');
  const step = (name: string) => wf.split(`- name: ${name}`)[1]?.split('- name:')[0] ?? '';

  it('gives up within the hour, as the sandbox run does', () => {
    // A macOS runner left waiting is billed for six hours otherwise.
    for (const w of [wf, read('.github/workflows/mac-sandbox.yml')]) {
      expect(w).toMatch(/runs-on: macos-latest\n\s+timeout-minutes: 60\n/);
    }
  });

  it('is made only when someone asks for it', () => {
    expect(wf).toMatch(/on:\s*\n\s*workflow_dispatch:/);
    expect(wf).not.toMatch(/\bpush:/);
    expect(wf).not.toMatch(/pull_request/);
  });

  it('is the store edition: no updater, no self-check, under the store overlay', () => {
    const build = step('Build the store edition');
    expect(build).toContain('--config src-tauri/tauri.store.conf.json');
    expect(build).toContain('--features custom-protocol,store -- --no-default-features');
    expect(build).not.toContain('sandbox-check');
    expect(build).not.toContain('sandboxcheck');
    expect(build).toContain('--target universal-apple-darwin');
  });

  it('takes its certificates and profile from secrets, and keeps them in a keychain of its own that it deletes', () => {
    for (const s of ['MAC_STORE_APP_P12', 'MAC_STORE_APP_P12_PASSWORD', 'MAC_STORE_INSTALLER_P12', 'MAC_STORE_INSTALLER_P12_PASSWORD', 'MAC_STORE_PROFILE']) {
      expect(wf).toContain(`secrets.${s} }}`);
    }
    expect(wf).toContain('security create-keychain');
    const forget = step('Forget the keychain');
    expect(forget).toContain('if: always()');
    expect(forget).toContain('security delete-keychain');
    // Nothing secret is printed or kept as a file.
    expect(wf).not.toMatch(/echo[^\n]*\$\{\{\s*secrets\./);
    expect(step('Certificates into a keychain of its own')).toContain('rm -f');
  });

  it('checks the profile is for this identifier before it signs anything', () => {
    const profile = step('The profile');
    expect(profile).toContain('security cms -D -i');
    expect(profile).toContain('com.apple.application-identifier');
    expect(profile).toContain('tauri.store.conf.json');
  });

  it('signs inside out: the sidecar, its programs inheriting the sandbox, then the app with the profile', () => {
    const sign = step('Sign for the store');
    const nested = sign.indexOf('--entitlements sidecar/build/inherit.entitlements');
    const app = sign.indexOf('--entitlements "$ent" "$app"');
    expect(nested).toBeGreaterThan(-1);
    expect(app).toBeGreaterThan(nested);
    expect(sign).toContain('embedded.provisionprofile');
    expect(sign).toContain('cp src-tauri/macos/sandbox.entitlements "$ent"');
    expect(sign).toContain('Add :com.apple.application-identifier string');
    expect(sign).toContain('Add :com.apple.developer.team-identifier string');
    expect(sign).toContain('codesign --verify --strict');
  });

  it('wraps it in an installer package signed with the installer identity', () => {
    const pkg = step('The installer package');
    expect(pkg).toContain('productbuild --component "$app" /Applications');
    expect(pkg).toContain('pkgutil --check-signature');
  });
});
