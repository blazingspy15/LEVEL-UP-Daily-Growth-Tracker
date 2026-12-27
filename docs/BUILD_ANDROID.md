# Building & Signing LEVEL UP for Android

## Prerequisites
- **Node.js** 18+ (tested with LTS v26.15.1)
- **JDK 17** (Eclipse Temurin 17 recommended — pin `JAVA_HOME` to JDK 17)
- **Android SDK** Platform 34 (API 34) & Build Tools 34.0.0+
- **android/local.properties** pointing to your local SDK:
  ```properties
  sdk.dir=C\:\\Users\\YOUR_USER\\AppData\\Local\\Android\\Sdk
  ```
  *(This file is gitignored and must not be committed.)*

## 1. Sync Web App to Android
```bash
npm run cap:sync
```

## 2. Build Debug APK (for immediate testing)
```bash
cd android
./gradlew assembleDebug
# Windows PowerShell:
.\gradlew.bat assembleDebug
```
Output:
```
android/app/build/outputs/apk/debug/app-debug.apk
```

## 3. Generate a Release Keystore (Securely, Locally)
Never commit `.jks` / `.keystore` files or passwords to GitHub!

```bash
keytool -genkey -v -keystore levelup-release.jks -alias levelup -keyalg RSA -keysize 2048 -validity 10000
```

Create `android/key.properties` (already in `.gitignore`):
```properties
storePassword=YOUR_STRONG_PASSWORD
keyPassword=YOUR_KEY_PASSWORD
keyAlias=levelup
storeFile=/absolute/path/to/levelup-release.jks
```

## 4. Build Release APK & Google Play AAB
```bash
# Release APK (signed automatically when android/key.properties exists)
npm run android:release

# Release App Bundle (.aab) for Google Play Store
npm run android:bundle
```
Outputs:
- `android/app/build/outputs/apk/release/app-release.apk` (or `app-release-unsigned.apk` if `key.properties` is absent)
- `android/app/build/outputs/bundle/release/app-release.aab`

## 5. Updating the App in the Future
1. Bump `versionCode` (integer) and `versionName` (semver, e.g., `"1.1.0"`) in `android/app/build.gradle`.
2. Update `version` in `package.json`.
3. Run `npm run cap:sync` and rebuild your APK/AAB.
4. Push changes and publish a new GitHub Release tag (e.g., `v1.1.0`) with the new APK attached.
