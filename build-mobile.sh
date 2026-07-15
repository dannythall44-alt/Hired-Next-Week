#!/usr/bin/env bash
set -euo pipefail

echo "=== Hired Next Week — Mobile Build ==="
echo ""

# Step 1: Build the web app
echo "→ Building web app..."
bun run build

# Step 2: Sync web build to Capacitor platforms
echo "→ Syncing to Capacitor..."
npx cap sync

echo ""
echo "✓ Build complete! Web assets synced to Capacitor."
echo ""
echo "Next steps:"
echo "  Android: npx cap open android   (or build APK with Android Studio)"
echo "  iOS:     npx cap open ios       (requires Xcode on macOS)"
echo ""
echo "See MOBILE_BUILD_GUIDE.md for detailed instructions."
