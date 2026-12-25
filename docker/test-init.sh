#!/usr/bin/env bash
# Tests the init script of the Docker mod without Docker: what it does to qBittorrent.conf, and that
# the settings survive a full disk, a file mounted by itself and an interrupted start. The parts that
# need a mount run as root or with passwordless sudo, and are skipped otherwise.
set -uo pipefail

SCRIPT="$(cd "$(dirname "$0")" && pwd)/root/etc/s6-overlay/s6-rc.d/init-mod-qbittorrent-schwarm/run"
WORK=$(mktemp -d)
CONF="${WORK}/config/qBittorrent.conf"
failed=0
SUDO=()
[[ $(id -u) == 0 ]] || SUDO=(sudo -n)

unmount() { "${SUDO[@]}" umount "$1" 2>/dev/null; }
cleanup() {
    unmount "${CONF}"
    unmount "${WORK}/config"
    rm -rf "${WORK}"
}
trap cleanup EXIT

mkdir -p "${WORK}/config" "${WORK}/schwarm/public" "${WORK}/bin"
touch "${WORK}/schwarm/public/index.html"
echo v0 > "${WORK}/schwarm/version.txt"
# the script as it is, but with the test's folders and without the container's environment
sed -e '1s|.*|#!/usr/bin/env bash|' -e "s|^CONF=/config.*|CONF=${CONF}|" -e "s|^ROOT=.*|ROOT=${WORK}/schwarm|" "${SCRIPT}" > "${WORK}/run"

run() { bash "${WORK}/run" > "${WORK}/log" 2>&1; }
ok() { echo "ok: $1"; }
bad() {
    echo "FAIL: $1"
    sed 's/^/    /' "${WORK}/log"
    failed=1
}
check() { if "${@:2}"; then ok "$1"; else bad "$1"; fi; }
same() { cmp -s "$1" "$2"; }
clean() { [[ -z "$(find "${WORK}/config" -name '*.schwarm*')" ]]; }

settings() {
    printf '%s\n' '[BitTorrent]' 'Session\Port=6881' '' '[Preferences]' 'WebUI\Port=8080' \
        'WebUI\Password_PBKDF2="@ByteArray(secret)"'
    for i in $(seq 1 300); do echo "Some\\Setting${i}=value ${i}"; done
}
expected() { printf 'AlternativeUIEnabled=true\nRootFolder=%s\n' "${WORK}/schwarm"; }

# No [WebUI] section yet
settings > "${CONF}"
chmod 640 "${CONF}"
run
{ settings; printf '\n[WebUI]\n'; expected; } > "${WORK}/want"
check "adds the section, keeps every setting" same "${CONF}" "${WORK}/want"
check "keeps the mode of the file" test "$(stat -c %a "${CONF}")" = 640
check "leaves no files behind" clean

# Second start
inode=$(stat -c %i "${CONF}")
run
check "the second start changes nothing" same "${CONF}" "${WORK}/want"
check "and writes nothing" test "$(stat -c %i "${CONF}")" = "${inode}"

# Another WebUI, a section in the middle, keys of qBittorrent 4
printf '%s\n' '[Preferences]' 'WebUI\AlternativeUIEnabled=false' 'WebUI\RootFolder=/vuetorrent' 'WebUI\Port=8080' '' \
    '[WebUI]' 'AlternativeUIEnabled=false' 'RootFolder=/vuetorrent' 'Username=me' '[Z]' 'RootFolder=/other' > "${CONF}"
run
{
    printf '%s\n' '[Preferences]' 'WebUI\Port=8080' '' '[WebUI]' 'Username=me'
    expected
    printf '%s\n' '[Z]' 'RootFolder=/other'
} > "${WORK}/want"
check "replaces another WebUI and the old keys, only those" same "${CONF}" "${WORK}/want"

# SCHWARM_WEBUI=false, no config
settings > "${CONF}"
cp "${CONF}" "${WORK}/want"
SCHWARM_WEBUI=false run
check "SCHWARM_WEBUI=false leaves the config alone" same "${CONF}" "${WORK}/want"
rm "${CONF}"
run
check "no config: none is made" test ! -e "${CONF}"

# A link
settings > "${WORK}/config/elsewhere.conf"
ln -s elsewhere.conf "${CONF}"
run
check "a link stays a link" test -L "${CONF}"
check "its target is changed" grep -qx "RootFolder=${WORK}/schwarm" "${WORK}/config/elsewhere.conf"
rm "${CONF}" "${WORK}/config/elsewhere.conf"

# Cut off while writing into a mounted file: half a config and the backup
settings > "${CONF}.schwarm-backup"
head -c 100 "${CONF}.schwarm-backup" > "${CONF}"
run
{ settings; printf '\n[WebUI]\n'; expected; } > "${WORK}/want"
check "an interrupted start is made good" same "${CONF}" "${WORK}/want"
check "and leaves no files behind" clean

# The same, but the next start has SCHWARM_WEBUI=false
settings > "${CONF}.schwarm-backup"
head -c 100 "${CONF}.schwarm-backup" > "${CONF}"
settings > "${WORK}/want"
SCHWARM_WEBUI=false run
check "an interrupted start is made good with SCHWARM_WEBUI=false too" same "${CONF}" "${WORK}/want"

# A backup is still there, but the config was put right and changed since
settings > "${CONF}.schwarm-backup"
{ settings; echo 'Some\Newer=setting'; } > "${CONF}"
run
{ settings; printf '%s\n' 'Some\Newer=setting' '' '[WebUI]'; expected; } > "${WORK}/want"
check "an old backup does not replace newer settings" same "${CONF}" "${WORK}/want"
settings > "${WORK}/want"
check "and is kept" same "$(find "${WORK}/config" -name '*.schwarm-backup-*')" "${WORK}/want"
rm -f "${WORK}/config/"*.schwarm-backup*

# Writing into the file itself fails half way (no rename: mv does nothing; cat breaks off once)
printf '#!/bin/sh\ncase "$3" in *.conf) exit 1;; esac\nexec /bin/mv "$@"\n' > "${WORK}/bin/mv"
printf '#!/bin/sh\ncase "$1" in *.schwarm) head -c 50 "$1"; exit 1;; esac\nexec /bin/cat "$@"\n' > "${WORK}/bin/cat"
chmod +x "${WORK}/bin/mv" "${WORK}/bin/cat"
settings > "${CONF}"
cp "${CONF}" "${WORK}/want"
PATH="${WORK}/bin:${PATH}" run
check "a failed write into the file is undone" same "${CONF}" "${WORK}/want"
check "and leaves no files behind" clean

# awk itself breaks off
printf '#!/bin/sh\nexit 2\n' > "${WORK}/bin/awk"
chmod +x "${WORK}/bin/awk"
PATH="${WORK}/bin:${PATH}" run
check "the config stays when the new one can't be made" same "${CONF}" "${WORK}/want"

# A config file mounted by itself
settings > "${WORK}/mounted.conf"
: > "${CONF}"
if "${SUDO[@]}" mount --bind "${WORK}/mounted.conf" "${CONF}" 2>/dev/null; then
    run
    { settings; printf '\n[WebUI]\n'; expected; } > "${WORK}/want"
    check "a file mounted by itself is changed in place" same "${WORK}/mounted.conf" "${WORK}/want"
    check "and leaves no files behind" clean
    unmount "${CONF}"
else
    echo "skipped: a file mounted by itself (no right to mount)"
fi
rm -f "${CONF}"

# No space left
if "${SUDO[@]}" mount -t tmpfs -o "size=64k,uid=$(id -u)" tmpfs "${WORK}/config" 2>/dev/null; then
    settings > "${CONF}"
    cp "${CONF}" "${WORK}/want"
    # leaves nothing, then one block (4 KiB): the copy starts, but does not fit
    dd if=/dev/zero of="${WORK}/config/film.mkv" bs=1k 2>/dev/null
    run
    check "disk full: the config stays whole" same "${CONF}" "${WORK}/want"
    truncate -s -4096 "${WORK}/config/film.mkv"
    run
    check "disk nearly full: the config stays whole" same "${CONF}" "${WORK}/want"
    check "and leaves no files behind" clean
    rm "${WORK}/config/film.mkv"
    run
    check "with space again it is set" grep -qx "RootFolder=${WORK}/schwarm" "${CONF}"
else
    echo "skipped: a full disk (no right to mount)"
fi

exit "${failed}"
