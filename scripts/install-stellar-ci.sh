#!/usr/bin/env bash
# GitHub's x86_64 Ubuntu runner. Keep the verified binary local to the job.
set -euo pipefail
dir=$(mktemp -d)
cd "$dir"
curl --fail --silent --show-error --location --retry 3 \
  https://github.com/stellar/stellar-cli/releases/download/v30.1.0/stellar-cli-30.1.0-x86_64-unknown-linux-gnu.tar.gz \
  -o stellar.tar.gz
echo '3b63e324c205273d06bced9a629b8b797b39bd160c75badfc261cebf0fcba67b  stellar.tar.gz' | sha256sum -c -
tar -xzf stellar.tar.gz stellar
./stellar --version
echo "$dir" >> "$GITHUB_PATH"
