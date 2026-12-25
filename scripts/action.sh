#!/usr/bin/env bash
# The GitHub Action in action.yml: draws the diagrams, and tells if a drawing is different from the one in the repository.
set -euo pipefail

case "$MODE" in check | draw) ;; *) echo "::error::mode must be \"check\" or \"draw\", not \"$MODE\"."; exit 2 ;; esac
files=()
while IFS= read -r file; do
  file="${file#"${file%%[![:space:]]*}"}"; file="${file%"${file##*[![:space:]]}"}"
  # A name that starts with a hyphen is a file here, not an option.
  case "$file" in '') ;; -*) files+=("./$file") ;; *) files+=("$file") ;; esac
done <<< "$FILES"
[ ${#files[@]} -gt 0 ] || { echo "::error::files is empty. Give a file or a folder."; exit 2; }
style=(); [ -z "$STYLE" ] || style=(--style "$STYLE")

before="$(git status --porcelain --untracked-files=all)"
[ -z "$before" ] || { echo "::error::The working folder has changes before the drawings are made. Run this action directly after actions/checkout."; echo "$before"; exit 2; }

# In its own folder, so that a package of the repository with the same name does not take its place.
program="$(mktemp -d)"
npm install --prefix "$program" --no-save --no-audit --no-fund --ignore-scripts --loglevel=error "diagram-design-compiler@$VERSION"
"$program/node_modules/.bin/ddc" "${files[@]}" ${style[@]+"${style[@]}"}

different="$(git status --porcelain --untracked-files=all)"
if [ -z "$different" ]; then
  echo "changed=false" >> "$GITHUB_OUTPUT"
  echo "All drawings are up to date."
  exit 0
fi
echo "changed=true" >> "$GITHUB_OUTPUT"
echo "$different"
[ "$MODE" = draw ] || { echo "::error::These drawings are not up to date. Run ddc on your computer and commit the result, or use mode: draw."; exit 1; }
