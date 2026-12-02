# Corelens Desktop — Privacy Policy

Ritaj LLC publishes Corelens Desktop. This policy covers the application on
every platform, including the Mac App Store edition.

**In short: Corelens collects nothing.** There is no account and no
analytics, crash reporting or telemetry. Ritaj LLC never receives your
projects, your devices' details, your credentials or anything else you do in
the application.

## What stays on your computer

Everything you make or collect is kept on the computer the application runs
on:

- projects, diagrams, notes and the address register;
- what discovery, checks, backups and terminals read from your devices;
- credentials you save, encrypted with a key held in the system's keychain
  (Keychain on a Mac, Credential Manager on Windows).

Deleting a project deletes what belongs to it. Removing the application and
its data folder removes the rest.

## What the application sends, and only when you ask

Corelens talks to the network only to do something you set up:

- **Your own devices and services.** Pings, traces, name lookups, SSH,
  telnet, SNMP and the vendors' management APIs (for example a firewall's
  REST API) go to the addresses you enter or that discovery finds inside the
  limits you set. Logins you give are sent only to the device they are for.
- **Meraki.** If you enter a Meraki Dashboard API key, the application reads
  your organisation from Meraki's Dashboard API with it. Nothing is written
  there. What comes back stays on your computer.
- **Update check (direct download only).** The copy not from the App Store
  can ask `updates.ritajit.com`, Ritaj LLC's update site, for a newer
  release when you press *Check for updates*, or at start if you turn that
  on (it is off until you do). That one request carries your computer's
  address and the updater's name, and nothing about you or your work. The
  site is served by GitHub Pages, which gives Ritaj LLC no record of who
  asked. An update you choose to install is downloaded from GitHub. The Mac App Store edition has no update check; the App
  Store updates it.
- **A shared folder.** If you choose a company folder to keep projects in,
  the application writes your projects there. Who can read that folder is up
  to you and your organisation.

None of these goes to Ritaj LLC, apart from the update check above, of
which it receives no record.

## Local network permission on a Mac

macOS asks whether Corelens may use your local network. It needs that to
reach the devices you point it at. Refusing it stops discovery and checks of
devices on your local network. Nothing else changes.

## Children

Corelens is a tool for network engineers. It is not directed at children
and collects no information from anyone.

## Changes

If this policy changes, the new version is published here with its date.

## Contact

Questions about this policy: open an issue on the project's repository,
https://github.com/Ritaj-LLC/corelens-desktop-public/issues.

*Last updated 29 November 2026.*
