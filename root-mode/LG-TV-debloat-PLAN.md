# Plan: clean up the LG OLED55BX6LB with the guided tool (pwnLG)

**What we are doing:** rooting the TV with SlopBro (wrapped by the pwnLG tool), then
using pwnLG's menu to remove LG's ads, tracking, recommendation rows and update nags.
Your apps and the LG Content Store keep working.

**Why the guided route:** pwnLG does the clean-up for you through a menu and makes it
survive reboots. It uses LG Developer Mode only to get an automated login for that menu.

**Facts fixed for this TV:**
- Model OLED55BX6LB, webOS 5.6.2, firmware 04.64.00 (rootable; SlopBro and ManifestBro).
- Same 2020 generation and firmware as the TV pwnLG was tested on (OLED CX 55").
- PC: this Windows machine. OpenSSH Client and Python 3.14 already installed. Ready.

---

## Decisions (confirmed 2026-12-30)

1. **Rescue USB stick first?** SKIP. No recovery stick made. Fallback if the TV ever
   misbehaves: factory reset, or Claude prepares a stick later.
2. **Microphone / voice control?** BLOCK. In the Stage 3 menu, answer YES to the
   voice / microphone prompt. LG voice search and Alexa-by-voice will stop working.

---

## Stage 0 — Pre-flight (PC)

- Confirm PC is on the same network as the TV.
- Set the PC network profile to Private (Settings > Network & Internet > your
  connection > Private), so Windows Firewall does not block the exploit page.
- Claude downloads pwnLG into a dedicated folder and lists the files for you to see.

## Stage 1 — Rescue stick (if chosen)

- Insert the spare USB stick.
- Claude finds the official USB firmware (.epk) for the OLED55BX6LB and writes it to
  a FAT32 stick in a folder named exactly LG_DTV.
- Label the stick and set it aside. Only used if the TV ever misbehaves.

## Stage 2 — Prepare the TV

1. Automatic updates OFF (already done).
2. Quick Start+ OFF: All Settings > General > TV Management (or Additional Settings).
3. Content Store > install the Developer Mode app.
4. Open it, sign in with a free LG developer account.
5. Dev Mode Status = ON. Let the TV restart.
6. Open it again > enable Key Server.
7. Write down the 6-character passphrase (case sensitive).
8. Note the TV IP: Settings > Network.

## Stage 3 — Root and clean up (PC + TV)

1. On the TV, go to the home screen and close every app.
2. In the pwnLG folder on the PC, run pwnPatcher.bat.
3. Enter the TV IP, then the passphrase (asked ~6 times on Windows; type it each time).
4. First run only: accept the pairing box on the TV with the remote.
5. Answer the block menu. Agreed answers:
   - Spyware uploaders: YES
   - Voice / microphone: YES (block)
   - Content recognition (ACR): YES
   - Ad overlays: YES
   - Home-screen slop: YES
   - LG remote support: YES
   - Update screens: YES
   - Assistant UI: YES
   - Demo / example junk: YES
   - Screensaver: NO, KEEP (OLED burn-in protection)
   - Notification centre: NO, keep
   - LG account: NO, keep (store needs it)

## Stage 4 — The careful step

1. When pwnLG says so, uninstall the Developer Mode app on the TV
   (Home > Developer Mode app > Remove).
2. Do NOT reboot the TV yourself.
3. pwnLG sees it is gone and reboots the TV for you.
   Rebooting with that app still installed can wipe your apps.

## Stage 5 — Finish and set the home screen

1. After the restart pwnLG prints SUCCESS.
2. On the TV: Homebrew Channel > Settings > turn ON "SSH server" and
   "Block system updates".
3. The home screen is already clean because the slop is blocked. Optionally install a
   replacement launcher from Homebrew Channel to take over the Home button.
   Claude will recommend a launcher that fits webOS 5 at this point.
4. Long-press any leftover LG cards to delete them.

## Stage 6 — Verify (before we call it done)

- Home screen: no ad rows, no recommendation shelves.
- Content Store: open it and confirm you can search and see apps.
- Your apps: open Netflix and one other, confirm they play.
- Reboot the TV once from the remote, then confirm the clean home screen and the
  blocking are still in place (proves persistence).

---

## Safety and recovery (reference)

- Method never writes to system partitions, so it does not cause a hard brick.
- Soft problems: factory reset, or reinstall firmware from the Stage 1 rescue stick.
- Undo everything (over SSH):
    ssh -p 22 -i pwn_ed25519 root@<TV-IP>
    rm /var/lib/webosbrew/init.d/10-pwnpatch && reboot
- Trade-off: keeping root means never taking an LG firmware update again.
- Rooting likely voids the warranty (2020 set).

## Who does what

- You: press buttons on the TV with the remote, insert the USB stick.
- Claude: download pwnLG, prepare the rescue stick, run and read PC commands with you,
  tell you exactly what to click and when, help over SSH if any tile needs tuning.
