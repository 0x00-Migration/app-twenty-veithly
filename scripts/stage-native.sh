#!/bin/sh
# Run inside the immutable official image, never on the developer's host.
set -eu
out=/payload
mkdir -p "$out/bin" "$out/lib" "$out/licenses"
case "${1:-}" in
  postgres)
    pg=usr/lib/postgresql/16
    mkdir -p "$out/$pg/bin" "$out/usr/share/postgresql"
    for name in initdb postgres pg_ctl pg_isready psql createdb; do
      cp -L "/$pg/bin/$name" "$out/$pg/bin/"
    done
    cp -a "/$pg/lib" "$out/$pg/"
    # Debian's postgresql.conf.sample points outside this versioned directory.
    cp -aL /usr/share/postgresql/16 "$out/usr/share/postgresql/"
    test -s "$out/usr/share/postgresql/16/postgresql.conf.sample"
    # JIT is disabled by the supervisor; LLVM is not a CRM dependency.
    rm -rf "$out/$pg/lib/bitcode"
    rm -f "$out/$pg/lib/llvmjit.so" "$out/$pg/lib/llvmjit_types.bc"
    /usr/lib/postgresql/16/bin/postgres --version > "$out/version.txt"
    ;;
  redis)
    for name in redis-server redis-cli; do
      cp -L "/usr/local/bin/$name" "$out/bin/"
    done
    redis-server --version > "$out/version.txt"
    ;;
  *) echo 'expected postgres or redis' >&2; exit 2 ;;
esac
# Dopame supplies glibc. All other resolved shared libraries travel with the
# program. Separate service library directories avoid accidental ABI mixing.
find "$out" -type f \( -perm /111 -o -name '*.so' -o -name '*.so.*' \) -exec ldd {} + 2>/dev/null \
  | awk '/=> \// {print $3}' | sort -u > /tmp/native-libraries
while IFS= read -r lib; do
  case "${lib##*/}" in
    libc.so.*|libm.so.*|libpthread.so.*|libdl.so.*|librt.so.*|libresolv.so.*|libutil.so.*|libanl.so.*|ld-linux-*) continue ;;
  esac
  cp -L "$lib" "$out/lib/${lib##*/}"
done < /tmp/native-libraries
# Preserve distribution copyright/source notices for the complete image's
# installed packages, including transitive ELF dependencies.
dpkg-query -W -f='${binary:Package}\t${Version}\t${source:Package}\t${source:Version}\n' \
  > "$out/licenses/packages.tsv"
find /usr/share/doc -name copyright -type f | while IFS= read -r notice; do
  package=$(basename "$(dirname "$notice")")
  cp "$notice" "$out/licenses/$package.txt"
done
find "$out" -type f -exec chmod a-w {} +
