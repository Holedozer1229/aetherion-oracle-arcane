# Build smoke and compare baseline/grouped chaining output by digest-state
set -e
cc -O3 -std=c11 -Wall -Wextra -o /tmp/bench_sha256 research/trifold-tesseract-369-native-v2/bench_sha256.c
# Both modes must yield the same chaining state for identical repeated inputs.
out=$(/tmp/bench_sha256 10000)
printf '%s\n' "$out"
a=$(printf '%s\n' "$out" | sed -n '1s/.*digest-state=//p')
b=$(printf '%s\n' "$out" | sed -n '2s/.*digest-state=//p')
test "$a" = "$b"
