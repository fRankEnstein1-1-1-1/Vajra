# VAJRA admin setup

The admin area is available at `/admin`. It uses Firebase Email/Password Authentication and an administrator allowlist in Firestore. There is deliberately no public sign-up flow.

## 1. Deploy Firestore rules

From the project root (the folder containing `firebase.json`):

```bash
firebase login
firebase use YOUR_FIREBASE_PROJECT_ID
firebase deploy --only firestore:rules
```

Alternatively, copy the contents of `firestore.rules` into Firebase Console → Firestore Database → Rules and publish them.

## 2. Provision the first administrator

1. In Firebase Console, open Authentication → Users.
2. Add the administrator's email and a temporary/initial password. The administrator can change their password using Firebase's password-reset flow once that is implemented, or the account can be reset by the project owner in the console.
3. Copy the user's Firebase UID from the Authentication user list.
4. Open Firestore Database → Data.
5. Create a collection named `admins`.
6. Create a document whose document ID is exactly the Firebase UID.
7. Add these fields:
   - `role` (string): `admin`
   - `active` (boolean): `true`
8. Visit `/admin` and sign in using that Authentication account.

The admin marker must be created manually in the Firebase Console. The application cannot create or modify admin records. To revoke access, set `active` to `false` or delete that admin document.

## 3. Product catalogue data

Each document in `products` represents one design. Its document ID and `productId` should match (for example `KUR001`). Size variants are stored in a `variants` array. Each variant includes `sku`, `size`, `price`, `quantity`, and `available`.

Only documents with `published: true` are visible on the public website. Admins can view drafts and manage all product documents.

## 4. Cloudinary

The admin upload form uses the configured unsigned upload preset. The frontend requires only `VITE_CLOUDINARY_CLOUD_NAME` and `VITE_CLOUDINARY_UPLOAD_PRESET`. Never put the Cloudinary API secret in Vite environment variables or browser code.

Deleting a product removes its Firestore document but intentionally does not delete Cloudinary assets. Secure deletion requires a trusted server-side process; the browser must not receive the Cloudinary API secret.
