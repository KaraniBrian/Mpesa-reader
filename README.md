# M-Pesa Reader

## Objective
Help any M-Pesa user understand where their money goes, without scrolling through hundreds of SMS messages, and stay inside a monthly spending limit and saving target. It works offline and keeps all data on the phone.

## What it does
- Reads M-Pesa SMS (sender "MPESA") and turns each into a row: type, name, amount, fee, balance, date.
- Auto-syncs when you open the app. Paste import works if SMS access is refused.
- Search, filter by type and period (this month, last month, all time).
- Auto-categories (bills, food and shopping, transport, loans, cash, airtime, income).
- Monthly goals: spending limit and saving target, with progress bars and over-limit warnings.
- Insights: spending by category and top places you paid. Export CSV for Excel. Delete all data.

## Two SIM cards
Each SIM is its own account. The app reads which SIM each message arrived on, keeps separate balances, goals and totals per account, and lets you view one account or both. You can rename accounts (for example "Personal" and "Business") under Insights. A transfer between your own two lines shows as money out on one and money in on the other in the combined view.

## What you need
Phone: Android 8 or newer. iPhones cannot let apps read SMS.
Computer: Node.js 20 LTS, and either:
 A) EASIEST (no Android Studio): a free Expo account (expo.dev) and internet while building:
      npm install
      npx expo install --fix
      npm install -g eas-cli
      eas login
      eas build -p android --profile preview
    Download the APK link it gives you, open it on your phone, allow "install unknown apps".
 B) Local build: Android Studio (SDK 35), JDK 17, ANDROID_HOME set, phone with USB debugging:
      npm install
      npx expo install --fix
      npx expo prebuild --platform android
      npx expo run:android
After installing, the app itself needs no internet.

## Files
App.js (screens) · src/parser.js (SMS to data) · src/categories.js (categories, totals)
src/db.js (SQLite) · src/sms.js (SMS permission) · src/ui.js (shared styles, helpers)

## Notes
- Expo Go will not work; SMS needs native code, so use a build as above.
- Google Play restricts READ_SMS. Share the APK directly.
- If a message is not recognised, add a pattern in src/parser.js.
