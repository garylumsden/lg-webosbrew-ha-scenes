#!/bin/sh
# Runs on the TV. Installs the package file given as the first argument.
# install-tv.ps1 copies this script to the TV and runs it there.
#
# The install call reports progress until it is stopped. Its last report has "state":"installed".
# This waits up to 60 seconds for that report, then stops the call.
ipk="$1"
# A package file is named <app id>_<version>_all.ipk.
id=$(basename "$ipk" | cut -d_ -f1)
log=/tmp/scenes-install.log

luna-send-pub -i 'luna://com.webos.appInstallService/dev/install' \
  "{\"id\":\"$id\",\"ipkUrl\":\"$ipk\",\"subscribe\":true}" > "$log" 2>&1 &
pid=$!

for second in $(seq 1 60); do
  grep -q '"state":"installed"' "$log" && break
  sleep 1
done
kill "$pid"

if ! grep -q '"state":"installed"' "$log"; then
  cat "$log"
  exit 1
fi
