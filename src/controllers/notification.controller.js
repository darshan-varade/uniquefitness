import { Notification } from "../models/notification.model.js";
import { ApiResponse } from "../utils/ApiResponse.js";
import { asyncHandler } from "../utils/asyncHandler.js";

// Get all notifications for a user
const getUserNotifications = asyncHandler(async (req, res) => {
    const notifications = await Notification.find({ userId: req.user._id })
        .sort({ createdAt: -1 })
        .populate("announcementId");
    
    res.status(200).json(
        new ApiResponse(true, "Notifications fetched", notifications)
    );
});

// Get unread notification count
const getUnreadCount = asyncHandler(async (req, res) => {
    const count = await Notification.countDocuments({
        userId: req.user._id,
        isRead: false
    });
    
    res.status(200).json(
        new ApiResponse(true, "Unread count fetched", { unreadCount: count })
    );
});

// Mark notification as read
const markAsRead = asyncHandler(async (req, res) => {
    const { notificationId } = req.params;
    
    const notification = await Notification.findByIdAndUpdate(
        notificationId,
        { isRead: true },
        { new: true }
    );

    if (!notification) {
        return res.status(404).json(new ApiResponse(false, "Notification not found"));
    }

    res.status(200).json(
        new ApiResponse(true, "Notification marked as read", notification)
    );
});

// Mark all notifications as read
const markAllAsRead = asyncHandler(async (req, res) => {
    await Notification.updateMany(
        { userId: req.user._id, isRead: false },
        { isRead: true }
    );

    res.status(200).json(
        new ApiResponse(true, "All notifications marked as read")
    );
});

// Delete a notification
const deleteNotification = asyncHandler(async (req, res) => {
    const { notificationId } = req.params;
    
    const notification = await Notification.findByIdAndDelete(notificationId);

    if (!notification) {
        return res.status(404).json(new ApiResponse(false, "Notification not found"));
    }

    res.status(200).json(
        new ApiResponse(true, "Notification deleted")
    );
});

export {
    getUserNotifications,
    getUnreadCount,
    markAsRead,
    markAllAsRead,
    deleteNotification
};
