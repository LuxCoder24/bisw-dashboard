# Under-maintenance page

The dashboard (index.html) and the TV display (tv.html) can show a full-screen
"We'll be back soon" page while you work on the site. Staff sign-in keeps working,
so you can always switch it off again.

## Who can use it

Only the site owner. In Firebase Console → Firestore → `staff` → your own document
(the one named with your account's UID), add a field `owner` of type **boolean** set to
`true`. Other staff never see the button, and the Firestore rules refuse their attempts
to switch maintenance on, or to change the screen while maintenance is running.

## Show it on every screen

1. Sign in at admin.html and open **Screen display**.
2. Pick how long it should stay up (1 hour to 1 week).
3. Choose **Show maintenance page** and confirm.

Screens switch within about 30 seconds (the TV polls every 30 s; the desktop board
updates live). No reload is needed.

## Bring the dashboard back

Choose **Show everyday dashboard**, or let the time run out. Screens switch back on their own.

## Preview it on one screen only

Add `?maintenance=1` to the address, for example `tv.html?maintenance=1`.
This changes nothing in Firestore and affects only that browser tab.

## One-time setup

The Firestore rules must allow the new `maintenance` view. After this change is on
main, publish `firestore.rules` in Firebase Console → Firestore → Rules. Until then the
**Show maintenance page** button will fail with a permission error; nothing else changes.
