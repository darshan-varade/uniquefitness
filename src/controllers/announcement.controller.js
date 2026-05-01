import { Announcement } from "../models/announcement.model.js";
import { Notification } from "../models/notification.model.js";
import { User } from "../models/user.model.js";
import { ApiResponse } from "../utils/ApiResponse.js";
import { asyncHandler } from "../utils/asyncHandler.js";
import { initializeFirebase, sendPushNotificationToMultiple } from "../utils/firebase.js";

// Helper function to send notifications to all users
const notifyAllUsers = async (announcementId, announcementTitle, announcementContent) => {
    try {
        // Get all users (excluding admins if needed)
        const users = await User.find({});
        
        // Create notifications in DB
        if (users.length > 0) {
            const notificationDocs = users.map(user => ({
                userId: user._id,
                announcementId: announcementId,
                title: announcementTitle,
                content: announcementContent
            }));
            
            await Notification.insertMany(notificationDocs);
            // console.log(`✅ In-app notifications created for ${users.length} users`); // Keep for critical debugging if needed

            // Send FCM push notifications
            const usersWithTokens = users.filter(user => user.fcmToken && user.fcmToken.trim());
            const fcmTokens = usersWithTokens.map(user => user.fcmToken);

            if (fcmTokens.length > 0) {
                try {
                    initializeFirebase();
                    const result = await sendPushNotificationToMultiple(
                        fcmTokens,
                        announcementTitle,
                        announcementContent,
                        {
                            announcementId: announcementId.toString(),
                            type: "announcement"
                        }
                    );
                    // console.log(`✅ FCM notifications sent - Success: ${result.success}, Failed: ${result.failed}`); // Keep for critical debugging if needed
                    
                    if (result.failed > 0) {
                        console.warn(`⚠️ ${result.failed} FCM tokens failed - they may be invalid or expired`);
                    }
                } catch (fcmError) {
                    console.error("❌ FCM Error during announcement notification:", fcmError.message);
                    // Don't fail - in-app notifications were created
                }
            } // else {
                // console.log("ℹ️ No FCM tokens found - users haven't registered devices yet"); // Keep for critical debugging if needed
            // }
        }
    } catch (error) {
        console.error("❌ Error notifying users for announcement:", error);
        // Don't throw error - announcement should still be created
    }
};

// ---------------- CREATE ANNOUNCEMENT ----------------
const createAnnouncement = asyncHandler(async (req, res) => {
    const announcement = await Announcement.create({
        ...req.body,
        createdBy: req.user._id
    });

    // Send notifications to all users
    // Note: We wait for it but don't fail if it errors
    try {
        await notifyAllUsers(announcement._id, announcement.title, announcement.content);
    } catch (notificationError) {
        console.error("⚠️ Notification error (non-blocking):", notificationError);
        // Don't throw - announcement is already created
    }

    res.status(201).json(new ApiResponse(true, "Announcement created", announcement));
});

// ---------------- UPDATE ANNOUNCEMENT ----------------
const updateAnnouncement = asyncHandler(async (req, res) => {
    const announcement = await Announcement.findByIdAndUpdate(
        req.params.id,
        { $set: { ...req.body, publishDate: Date.now() } },
        { new: true, runValidators: true }
    );

    if (!announcement) {
        return res.status(404).json(new ApiResponse(false, "Announcement not found"));
    }

    res.status(200).json(new ApiResponse(true, "Announcement updated", announcement));
});

// ---------------- DELETE ANNOUNCEMENT ----------------
const deleteAnnouncement = asyncHandler(async (req, res) => {
    const announcementId = req.params.id;
    
    // Delete announcement
    const announcement = await Announcement.findByIdAndDelete(announcementId);
    if (!announcement) {
        return res.status(404).json(new ApiResponse(false, "Announcement not found"));
    }

    // Delete all associated notifications
    await Notification.deleteMany({ announcementId });
    
    res.status(200).json(new ApiResponse(true, "Announcement and notifications deleted"));
});

// ---------------- GET ALL ANNOUNCEMENTS (latest first) ----------------
const getAllAnnouncements = asyncHandler(async (req, res) => {
    const announcements = await Announcement.find().sort({ publishDate: -1 }); // latest first
    res.status(200).json(new ApiResponse(true, "Announcements fetched", announcements));
});

// ---------------- GET SINGLE ANNOUNCEMENT ----------------
const getAnnouncement = asyncHandler(async (req, res) => {
    const announcement = await Announcement.findById(req.params.id);
    if (!announcement) {
        return res.status(404).json(new ApiResponse(false, "Announcement not found"));
    }
    res.status(200).json(new ApiResponse(true, "Announcement fetched", announcement));
});


export {
    getAllAnnouncements,
    getAnnouncement,
    updateAnnouncement,
    deleteAnnouncement,
    createAnnouncement
}