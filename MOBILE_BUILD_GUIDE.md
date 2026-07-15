# Hired Next Week — Mobile Build Guide

This guide walks you through building Hired Next Week as a native Android app using Capacitor, ready for Google Play Store submission. iOS builds require a Mac with Xcode.

## Prerequisites

- **Node.js / Bun** — already installed in this sandbox
- **Java JDK 17+** — required for Android builds
- **Android Studio** — for building APK/AAB and managing SDKs
- **Android SDK** — installed via Android Studio

## Quick Start

### 1. Build the web app + sync to Capacitor

```bash
bun run build-mobile
```

This builds the web app (Vite) and syncs the output to Capacitor's android/ directory.

### 2. Open in Android Studio

```bash
npx cap open android
```

This opens the `android/` project in Android Studio. From there:

- **Build APK**: `Build > Build Bundle(s) / APK(s) > Build APK(s)`
- **Build AAB** (Play Store): `Build > Build Bundle(s) / APK(s) > Build Bundle(s)`

## Manual Setup (first time only)

If you're setting up Capacitor from scratch:

```bash
# Already done in this project, but for reference:
bun run cap-init        # Initialize Capacitor config
bun run cap-add-android # Add Android platform
bun run cap-sync        # Sync web assets to native projects
```

## Configuration

Edit `capacitor.config.ts` to change:

| Setting | Current Value | Description |
|---------|--------------|-------------|
| `appId` | `com.hirednextweek.app` | Unique app identifier (reverse-domain) |
| `appName` | `Hired Next Week` | Display name on device |
| `webDir` | `dist/client` | Directory containing built web assets |

## Android Build Options

### Debug APK (for testing)

```bash
cd android
./gradlew assembleDebug
# Output: android/app/build/outputs/apk/debug/app-debug.apk
```

### Release AAB (for Play Store)

1. Create a keystore:
   ```bash
   keytool -genkey -v -keystore hired-next-week.keystore -alias hnw -keyalg RSA -keysize 2048 -validity 10000
   ```

2. Update `capacitor.config.ts`:
   ```ts
   android: {
     buildOptions: {
       keystorePath: "hired-next-week.keystore",
       keystoreAlias: "hnw",
       keystorePassword: "your-password",
       keystoreKeyPassword: "your-password",
     },
   },
   ```

3. Build:
   ```bash
   cd android
   ./gradlew bundleRelease
   # Output: android/app/build/outputs/bundle/release/app-release.aab
   ```

## iOS (macOS only)

```bash
npx cap add ios
npx cap open ios
```

Then build from Xcode. Requires an Apple Developer account ($99/year).

## App Icons

Capacitor uses `android/app/src/main/res/` for Android icons. Generate icons from the SVG sources in `public/icons/`:

1. Convert SVGs to PNGs at required sizes (192x192, 512x512, etc.)
2. Use Android Studio's Image Asset tool: `File > New > Image Asset`

## Version Management

Update version in both:
- `capacitor.config.ts` (add `version: "1.0.0"`)
- `android/app/build.gradle` (`versionName`)

## Development Workflow

During development, you can point Capacitor at your local dev server:

```ts
// capacitor.config.ts
server: {
  url: "http://192.168.1.X:3000",
  cleartext: true,
}
```

Then run `npx cap sync` and open in Android Studio. Changes to your web app will hot-reload on the device (on the same network).

## Troubleshooting

| Issue | Solution |
|-------|----------|
| `ANDROID_HOME` not set | Set it to your Android SDK path in `~/.bashrc` or `~/.zshrc` |
| Gradle sync fails | Open `android/` in Android Studio and let it sync |
| Web assets not updating | Run `bun run build && npx cap sync` |
| Capacitor not found | Run `bun install` first |
