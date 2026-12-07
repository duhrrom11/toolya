#!/bin/sh
# Static Tailwind build for the tool pages that used the runtime Play CDN
# (cdn.tailwindcss.com). Re-run after adding or changing Tailwind classes there.
set -eu

cd "$(dirname "$0")/.."
input=$(mktemp)
trap 'rm -f "$input"' EXIT

printf '@tailwind base;\n@tailwind components;\n@tailwind utilities;\n' > "$input"
npm exec --yes --package=tailwindcss@3.4.17 -- tailwindcss \
  --input "$input" \
  --content 'legal.html,privacy.html,tools/{baking,budget,car,housemates,loans,meters,moving,parking,pet-health,plants}/**/*.{html,js,mjs},shared/toolya/**/*.{js,mjs},assets/*.js' \
  --output assets/toolya-tool-utilities.css --minify
