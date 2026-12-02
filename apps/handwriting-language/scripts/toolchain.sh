#!/usr/bin/env bash
# Print the two paths scripts/build.cjs reads: build-tools 35 (aapt2, D8, zipalign, apksigner) and
# platform 35 (android.jar). They come from the checkout's one .toolchain/, which
# packages/native-build/native-toolchain.sh fills for the plugins too, each archive checked against
# its pinned SHA-1, or from ANDROID_HOME when it holds both (a GitHub runner); one copy per checkout
# (#59, #153, #682). The debug key and renders/ stay in this app's own .toolchain/.
#
#   bash scripts/toolchain.sh
set -euo pipefail
root="$(cd "$(dirname "$0")/.." && pwd)"
paths="$(bash "$root/../../packages/native-build/native-toolchain.sh" "$root" --sdk-only)"
sed -n -e 's/^NATIVE_BUILD_TOOLS=/LINGO_APP_BUILD_TOOLS=/p' -e 's/^NATIVE_ANDROID_JAR=/LINGO_APP_ANDROID_JAR=/p' <<<"$paths"
