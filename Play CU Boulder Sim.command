#!/bin/zsh
set -e
cd -- "${0:A:h}"
export PATH="/usr/local/bin:/opt/homebrew/bin:$PATH"
if ! command -v npm >/dev/null; then
  echo "Node.js and npm are needed to launch this copy."
  read -r "?Press Return to close."
  exit 1
fi
if [[ ! -x node_modules/.bin/vite ]]; then
  npm ci --no-audit --no-fund
fi
npm run build
echo "CU Boulder Sim by Jack Long. Copy the local URL below into Safari. Press Control-C to stop."
exec npm run preview
