#!/usr/bin/env bash
# Build the site and publish dist/ to the gh-pages branch (served by GitHub Pages).
set -euo pipefail
cd "$(dirname "$0")/.."
npm test
npm run build
REMOTE=$(git remote get-url origin)
cd dist
touch .nojekyll
git init -q -b gh-pages
git add -A
git -c user.name="$(git -C .. config user.name)" -c user.email="$(git -C .. config user.email)" commit -q -m "Deploy $(git -C .. rev-parse --short HEAD)"
# Use the GitHub CLI's login for this push if it is installed; otherwise git's own credentials.
if GH=$(command -v gh || ls /opt/homebrew/bin/gh 2>/dev/null); then
  git -c credential.helper= -c "credential.helper=!$GH auth git-credential" push -q -f "$REMOTE" gh-pages
else
  git push -q -f "$REMOTE" gh-pages
fi
rm -rf .git
echo "Deployed. Live at https://$(echo "$REMOTE" | sed -E 's#.*github.com[:/]([^/]+)/([^/.]+).*#\1.github.io/\2#')/"
