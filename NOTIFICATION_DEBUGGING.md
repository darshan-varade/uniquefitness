# Real-time Notification Debugging Guide

## Problem
Announcements created through admin don't trigger real-time FCM notifications, but Firebase campaigns work fine.

## Root Causes Fixed

### 1. ✅ Improved Firebase Initialization Logging
- Added detailed console logs to track Firebase initialization
- Better error messages showing exactly what's failing

### 2. ✅ Better Token Validation
- Now filters out empty/invalid FCM tokens
- Logs how many valid tokens exist vs. total users
- Shows why notifications might not be sent

### 3. ✅ Enhanced Error Reporting
- Added step-by-step logging throughout notification process
- Shows exactly where the flow breaks

## Debugging Steps to Check

### Step 1: Verify Users Have Registered FCM Tokens
Run this in MongoDB to check if users have tokens:
```javascript
db.users.find({ fcmToken: { $exists: true, $ne: null, $ne: "" } }).count()
```

Expected: Should show count of users with FCM tokens
If 0: Users haven't called the `/api/v1/user/fcm-token` endpoint yet

### Step 2: Verify FCM Token Registration Endpoint
Your app clients should call:
```
POST /api/v1/user/fcm-token
Headers: Authorization: Bearer <token>
Body: { "fcmToken": "<device-fcm-token>" }
```

Make sure your mobile/web app is calling this endpoint after login.

### Step 3: Check Server Logs During Announcement Creation
When you create an announcement, you should see logs like:
```
🔔 Starting notification process for announcement: <id>
📱 Found 25 users to notify
✅ In-app notifications created for 25 users
📲 Found 18 users with valid FCM tokens
🔥 Initializing Firebase Admin SDK...
🔥 Firebase initialized successfully
📤 Sending FCM push notifications to 18 tokens...
✅ FCM notifications sent - Success: 18, Failed: 0
```

If you don't see these logs → Check that createAnnouncement is actually being called

### Step 4: Check Firebase Service Account Configuration
Verify in your `.env` file:
```
FIREBASE_SERVICE_ACCOUNT=<valid-json-credentials>
FIREBASE_PROJECT_ID=<your-project-id>
```

Test Firebase initialization by:
1. Creating a test announcement
2. Checking server logs for Firebase initialization errors
3. Look for messages like: `Error initializing Firebase: ...`

### Step 5: Check Firebase Console
1. Go to Firebase Console → Your Project
2. Check "Cloud Messaging" → Recent messages
3. Verify your tokens are listed
4. Check for any error messages

## Common Issues & Solutions

### Issue 1: "Found 0 users with valid FCM tokens"
**Causes:**
- Users haven't registered their FCM token
- FCM tokens are empty/null in database

**Solution:**
- Ensure mobile/web app calls `/api/v1/user/fcm-token` endpoint after user logs in
- Verify tokens are being saved to the database

### Issue 2: "FCM notifications failed"
**Causes:**
- Firebase credentials are invalid
- Service account JSON is malformed in .env
- FCM tokens are expired or invalid

**Solution:**
- Verify `FIREBASE_SERVICE_ACCOUNT` is a valid JSON string
- Ensure `FIREBASE_PROJECT_ID` matches your Firebase project
- Check Firebase console for token validity

### Issue 3: Logs show success but users don't receive notifications
**Causes:**
- App not properly handling FCM messages
- Service worker not configured correctly
- Device registration incomplete

**Solution:**
- Verify client-side Firebase setup is correct
- Check service worker is registered (for web)
- Ensure app is listening to `onMessage()` and `onBackgroundMessage()`

## Testing the Full Flow

### 1. Test via MongoDB
```javascript
// Check user with FCM token
db.users.findOne({ fcmToken: { $exists: true, $ne: null } })

// Check announcements created
db.announcements.find().sort({ createdAt: -1 }).limit(1)

// Check notifications created
db.notifications.find({ announcementId: <id> }).count()
```

### 2. Test via Admin API
```bash
# 1. Login as admin
curl -X POST http://localhost:5000/api/v1/user/login \
  -H "Content-Type: application/json" \
  -d '{"email":"admin@example.com","password":"password"}'

# 2. Create announcement with auth token
curl -X POST http://localhost:5000/api/v1/announcement \
  -H "Authorization: Bearer <token>" \
  -H "Content-Type: application/json" \
  -d '{
    "title": "Test Announcement",
    "content": "This is a test"
  }'

# 3. Check server logs for notification process
```

### 3. Monitor Logs in Real-time
```bash
# If using PM2
pm2 logs your-app-name

# If running with node
# Just watch console output during announcement creation
```

## Expected Behavior

When you create an announcement through admin panel:

1. ✅ Announcement is saved to database
2. ✅ In-app notifications are created in DB for all users
3. ✅ FCM notifications are queued for all users with tokens
4. ✅ Firebase receives the requests
5. ✅ Users' devices receive the notifications in real-time
6. ✅ Users see notifications in their app/on device

If any step is missing, check the server logs for that specific step.

## Key Improvements Made

1. **Better Error Logging** - Now shows exactly where in the process errors occur
2. **Token Validation** - Filters empty tokens before attempting to send
3. **Detailed Metrics** - Shows how many users/tokens at each stage
4. **Error Context** - FCM errors now show error details for debugging

## Next Steps

1. Create a test announcement and **watch the server logs carefully**
2. Match the logs against the expected behavior above
3. If logs stop at a certain point, that's your issue
4. Share the server logs (especially any error messages) for further debugging
