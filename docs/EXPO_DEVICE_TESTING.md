# Android device testing

From the repository root:

```powershell
npm ci
npm run dev:mobile
```

Install SDK 58-compatible Android Expo Go from [Expo](https://expo.dev/go).
Connect computer and phone to the same Wi-Fi; scan the terminal QR in Expo Go.
Allow Node through Windows Firewall when prompted. Avoid isolated guest Wi-Fi.
Never use localhost as the phone's server address.

Connection recovery, from `apps/mobile`:

```powershell
npx expo start --lan --clear
# Alternative requiring internet and possibly Expo's tunnel helper:
npx expo start --tunnel
```

For USB debugging, authorize the computer on the phone:

```powershell
adb devices
adb reverse tcp:8081 tcp:8081
cd apps/mobile
npx expo start --android
```

An empty ADB device list is not physical acceptance. If Expo Go reports an SDK
mismatch, install the matching Android build rather than changing individual
React Native packages.

## Complete one-phone collection journey

1. Launch, inspect branding, complete onboarding. Open Emerald Tailored Blazer.
   Test zoom and size guide; try Add to Bag without size, then select a stocked
   size/color. Add one unit, edit variants and quantity in Bag.
2. Create a local customer using fictional contact details and a demo-only
   password. Verify the bag survives sign-in. Check Google/Apple explanations.
3. Checkout with **Gweru collection**. Review configured distance and pilot quote,
   place the demo order, and note its reference in tracking. No money is processed.
4. Me → Developer tools → Demo accounts → Boutique Operations. Confirm switching.
   Studio → Orders: confirm that order's availability, mark ready, request local
   demo dispatch. Note its manual pickup credential in SmartHandoff.
5. Switch to Tawanda Moyo → Courier. Open the matching task, confirm arrival, enter
   the retailer credential (or scan a matching QR displayed on another screen),
   inspect exact goods/counts, save inspection, and confirm courier receipt.
6. Switch to Boutique Operations and acknowledge physical handoff. Return to
   Tawanda, open the completed pickup and create its hub drop-off task.
7. For hub drop-off, hub collection and inter-hub transfer: open the task, check
   parcel/seal/count where shown, request arrival, explicitly record the labeled
   **demo hub acknowledgment**, then prepare the next demo movement.
8. Open pickup-centre delivery, check seal/count and confirm arrival. Courier
   cannot acknowledge the centre's receiving receipt.
9. Switch to Gweru Collection Team → Collect. Open the incoming parcel and enter
   `INCOMING-<parcel ID>`. Check identifier, seal, condition, authorized courier
   and package count. Choose configured available storage, confirm physical
   placement, and confirm receipt. Check the receiving receipt.
10. Sign back into the original local customer. Orders displays the collection
    credential and separate collector PIN after the parcel is ready.
11. Switch to Gweru staff, verify the **customer** credential. Confirm it remains
    READY until physical release. Check parcel/condition/recipient, enter the
    customer's PIN, and confirm release. Verify the receipt and reject repeat code use.
12. Customer tracking must say Collected. Force-stop/reopen Expo Go and confirm
    the session, order, wishlist, bag and preferences persist.

Manual entry uses the same credential checks and supports one-phone testing.
Real QR acceptance requires a matching QR on a second display and the actual
phone camera. Record it separately; do not infer it from manual entry.

## Retailer gallery

Boutique Operations → Studio → Products → Create listing. Add phone photographs,
choose an allowed fashion category, enter USD price/description, configure
sizes/colors and stock per variant. Save a draft, edit and submit for review.
Submission must not publish without ShopSure approval. Restart and check photo
persistence. Deny photo access and verify recovery through settings/Retry.

## Web workspace launchers

Copy `apps/mobile/.env.example` to `.env` in that folder. Set
`EXPO_PUBLIC_WEB_URL` to a reachable HTTPS address or explicit development LAN
address with Vite's port. Obtain it from Vite's Network output; do not commit it.
Run `npm run dev:web`, then restart Expo after environment changes.

Native Platform Operations/Oversight accounts open their corresponding web
workspace. Browser sessions are separate: in a development web build use Account
→ Developer tools for the authorized browser fixture. Check navigation at phone
width and browser Back. Stop Vite; the native launcher should show connection
recovery. No credentials or SSO tokens are passed in the URL.

## Development build

Camera, gallery and SQLite work in Expo Go. Custom native splash/binary behavior
and future integrations requiring additional native code need a development build:

```powershell
cd apps/mobile
npx expo install expo-dev-client
npx eas-cli build --profile development --platform android
npx expo start --dev-client
```

EAS needs an Expo account/project connection. `eas.json` also defines preview APK
and production profiles. With local JDK/Android SDK, use
`npx expo run:android --device`. Native generated folders are ignored. Real
OAuth needs registered package/schemes, public client IDs and backend verification;
never put private provider secrets in Expo configuration.

Record model, Android version, Expo Go SDK/version, commit, connectivity and each
result. Capture safe areas, keyboard, modals, TalkBack, reduced motion, image
clarity, scroll, gallery denial, camera denial/unavailability, wrong QR type,
duplicate scan, stock errors, Back, background/foreground, offline and restart.
