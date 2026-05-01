import admin from "firebase-admin";
import { getMessaging } from "firebase-admin/messaging";

let firebaseApp;

const initializeFirebase = () => {
    if (firebaseApp) {
        return firebaseApp;
    }

    try {
        if (!process.env.FIREBASE_SERVICE_ACCOUNT) {
            console.error("❌ FIREBASE_SERVICE_ACCOUNT environment variable is not set.");
            throw new Error("Firebase initialization failed: Service account not set.");
        }
        if (!process.env.FIREBASE_PROJECT_ID) {
            console.error("❌ FIREBASE_PROJECT_ID environment variable is not set.");
            throw new Error("Firebase initialization failed: Project ID not set.");
        }

        const serviceAccount = JSON.parse(process.env.FIREBASE_SERVICE_ACCOUNT);
        
        firebaseApp = admin.initializeApp({
            credential: admin.credential.cert(serviceAccount),
            projectId: process.env.FIREBASE_PROJECT_ID
        });

        return firebaseApp;
    } catch (error) {
        console.error("❌ Error initializing Firebase:", error.message);
        throw new Error(`Firebase initialization failed: ${error.message}`);
    }
};

// Send push notification to a user
const sendPushNotification = async (fcmToken, title, body, data = {}) => {
    try {
        if (!fcmToken) {
            return false;
        }

        const app = initializeFirebase();
        const messaging = getMessaging(app);

        const message = {
            notification: {
                title: title,
                body: body
            },
            data: data,
            token: fcmToken
        };

        const response = await messaging.send(message);
        return true;
    } catch (error) {
        console.error("❌ Error sending push notification:", error);
        return false;
    }
};

// Send push notifications to multiple users
const sendPushNotificationToMultiple = async (fcmTokens, title, body, data = {}) => {
    try {
        if (!fcmTokens || fcmTokens.length === 0) {
            return { success: 0, failed: 0 };
        }

        const validTokens = fcmTokens.filter(token => token && token.trim().length > 0);

        if (validTokens.length === 0) {
            return { success: 0, failed: 0 };
        }

        const app = initializeFirebase();
        const messaging = getMessaging(app);

        const message = {
            notification: {
                title: title,
                body: body
            },
            data: data
        };

        let success = 0;
        let failed = 0;

        // Change to sendEachForMulticast
        const response = await messaging.sendEachForMulticast({
            ...message,
            tokens: validTokens
        });

        success = response.successCount;
        failed = response.failureCount;

        if (response.failureCount > 0) {
            const failedTokens = [];
            response.responses.forEach((resp, idx) => {
                if (!resp.success) {
                    failedTokens.push({
                        token: validTokens[idx].substring(0, 20) + "...",
                        error: resp.error?.message || "Unknown error"
                    });
                }
            });
            console.warn("⚠️ Failed FCM tokens:", failedTokens);
        }

        return { success, failed };
    } catch (error) {
        console.error("❌ Error sending multicast notifications:", error.message);
        return { success: 0, failed: fcmTokens.length };
    }
};

export { initializeFirebase, sendPushNotification, sendPushNotificationToMultiple };
