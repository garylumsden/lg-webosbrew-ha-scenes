# Clean up my LG OLED55BX6LB TV

**Goal:** remove LG's ads, tracking, recommendation rows and update nags, and replace
the home screen, while keeping all my apps and the LG Content Store working.

**TV:** LG OLED55BX6LB, webOS 5.6.2, firmware 04.64.00 (a rootable version).
**Tool:** pwnLG (uses the SlopBro exploit), run from a Windows PC on the home network.

---

## Stage 1 — Make a rescue stick (insurance)

1. Find a USB stick, 32 GB or smaller, that can be wiped.
2. Claude downloads the official LG firmware for this exact model and sets the stick up.
3. Keep the stick on a shelf. Only ever used if something goes wrong.

## Stage 2 — Get the TV ready

1. Automatic updates: OFF. (Already done.)
2. Quick Start+: OFF. All Settings > General > TV Management (or Additional Settings).
3. Content Store > search "Developer Mode" > install it.
4. Open Developer Mode > sign in with a free LG developer account.
5. Dev Mode Status = ON. Let the TV restart.
6. Open it again > turn on Key Server.
7. Write down the 6-character passphrase (case sensitive).
8. Note the TV's IP address: Settings > Network.

## Stage 3 — Root the TV from the PC

1. Claude downloads the pwnLG tool into a folder and shows the files.
2. Set the PC network to Private (so the firewall does not block the exploit page).
3. On the TV, go to the home screen and close every app.
4. Run the tool. Enter the TV IP, then the passphrase (asked about 6 times on Windows).
5. First run only: a pairing box appears on the TV. Accept it with the remote.
6. Answer the "what to block" prompts. Recommended:
   - Spyware uploaders: YES
   - Voice/microphone: your choice (YES kills LG voice and Alexa voice too)
   - Content recognition (ACR): YES
   - Ad overlays: YES
   - Home-screen slop: YES
   - LG remote support: YES
   - Update screens: YES
   - Assistant UI: YES
   - Demo/example junk: YES
   - Screensaver: NO, KEEP IT (OLED burn-in protection)
   - Notification centre: NO, keep
   - LG account: NO, keep (store needs it)

## Stage 4 — The one careful moment

1. When the tool says to, go to the TV and UNINSTALL the Developer Mode app
   (Home > Developer Mode app > Remove).
2. DO NOT reboot the TV yourself.
3. The tool sees the app is gone and reboots the TV for you.
   (Rebooting with the Developer Mode app still installed can wipe your apps.)

## Stage 5 — Finish

1. After the restart the tool prints SUCCESS.
2. On the TV: Homebrew Channel > Settings > turn ON "SSH server" and "Block system updates".
3. Install a launcher from Homebrew Channel to take over the Home button.
4. Long-press any leftover LG home-screen cards to delete them.

## What stays working

- LG Content Store (install/update apps): YES
- Disney+, Netflix, Prime Video, Nebula, YouTube, Apple TV: YES
- LG account sign-in: YES
- OLED screensaver / burn-in protection: YES

## Safety and recovery

- The method never writes to system partitions, so it does not cause a hard brick.
- Soft problems: factory reset, or reinstall firmware from the Stage 1 rescue stick.
- To undo everything: over SSH, remove the boot hook and reboot. Back to stock.
- Trade-off: keeping root means never taking an LG firmware update again.
- Rooting likely voids the warranty (2020 set).

## Later: get back in over SSH, or undo it

Reconnect:  ssh -p 22 -i pwn_ed25519 root@<TV-IP>
Undo:       rm /var/lib/webosbrew/init.d/10-pwnpatch && reboot
