import { Router } from "express";
import { verifyJWT } from "../middlewares/auth.middleware.js";
import {
    getUserNotifications,
    getUnreadCount,
    markAsRead,
    markAllAsRead,
    deleteNotification
} from "../controllers/notification.controller.js";

const router = Router();

router.use(verifyJWT); // All routes require authentication

// Get user notifications
router.get("/", getUserNotifications);

// Get unread count
router.get("/unread/count", getUnreadCount);

// Mark notification as read
router.put("/:notificationId/read", markAsRead);

// Mark all as read
router.put("/read/all", markAllAsRead);

// Delete notification
router.delete("/:notificationId", deleteNotification);

export default router;
