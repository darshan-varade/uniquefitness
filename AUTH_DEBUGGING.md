# 401 Unauthorized Error - Debugging Guide

## Problem
Frontend gets `401 Unauthorized` error when trying to create announcement as admin.

## Root Cause Analysis

The error occurs because:
1. **Token is not being sent** in the Authorization header
2. **Token is expired or invalid**
3. **Token format is wrong** (should be `Bearer <token>`)
4. **User role is not "admin"** in the database

## Quick Diagnostic Steps

### Step 1: Check if You're Logged In as Admin
The 401 error happens at the `verifyJWT` middleware, which means:
- Token is either missing or invalid
- Check browser console → verify user is logged in
- Check if admin user has the role `"admin"` in the database

### Step 2: Verify Frontend is Sending Token Correctly
Check your Axios instance / API client. It should look like:

```javascript
// ❌ WRONG - No Authorization header
axios.post('/api/v1/announcement', { title, content })

// ✅ CORRECT - With Authorization header
axios.post('/api/v1/announcement', { title, content }, {
    headers: {
        'Authorization': `Bearer ${accessToken}`
    }
})

// OR if using axios instance with interceptor
const api = axios.create({
    baseURL: 'https://api.example.com',
})

api.interceptors.request.use((config) => {
    const token = localStorage.getItem('accessToken')
    if (token) {
        config.headers.Authorization = `Bearer ${token}`
    }
    return config
})
```

### Step 3: Check Token Storage
Make sure token is being stored after login:

```javascript
// After successful login
localStorage.setItem('accessToken', response.data.accessToken)
localStorage.setItem('refreshToken', response.data.refreshToken)

// Before making admin requests
const token = localStorage.getItem('accessToken')
console.log('Token:', token) // Should show token string, not undefined/null
```

### Step 4: Database Verification
Check if your admin user has the correct role:

```javascript
// In MongoDB
db.admins.findOne({ email: 'admin@example.com' })
// Should have: { role: 'admin', ... }

// If admin user is in users collection
db.users.findOne({ email: 'admin@example.com' })
// Should have: { role: 'admin', ... }
```

### Step 5: Network Inspector
Open Browser DevTools → Network tab:

1. Click on the failed POST request to `/api/v1/announcement`
2. Check **Request Headers** section
3. Should show:
   ```
   Authorization: Bearer eyJhbGciOiJIUzI1NiIs...
   ```
4. If missing → This is your issue!

## Server-Side Debugging

### Check Server Logs
When you try to create an announcement, watch the server console:

```
❌ 401 Error: No token found in cookies or Authorization header
// OR
❌ 401 Error: Invalid token - <error message>
// OR
❌ 403 Error: Access denied. User role: <role>, Required: admin
```

### Test with cURL
Test the endpoint directly from terminal:

```bash
# 1. Login first
curl -X POST http://localhost:5000/api/v1/user/login \
  -H "Content-Type: application/json" \
  -d '{
    "email": "admin@example.com",
    "password": "password"
  }'

# Copy the accessToken from response

# 2. Create announcement with token
curl -X POST http://localhost:5000/api/v1/announcement \
  -H "Authorization: Bearer <your-token-here>" \
  -H "Content-Type: application/json" \
  -d '{
    "title": "Test Announcement",
    "content": "This is a test"
  }'
```

## Common Issues & Solutions

### Issue 1: "No token found"
**Problem:** Token is not being sent
**Solutions:**
- [ ] Check if user is actually logged in
- [ ] Verify token is stored in localStorage/cookies
- [ ] Ensure axios is configured with Authorization header
- [ ] Check if interceptor is working correctly

**Example Fix:**
```javascript
// Before API call, verify token exists
const token = localStorage.getItem('accessToken')
if (!token) {
    console.error('No token found - user is not logged in')
    // Redirect to login
    return
}

// Then make request with token
axios.post('/api/v1/announcement', data, {
    headers: { 'Authorization': `Bearer ${token}` }
})
```

### Issue 2: "Invalid token"
**Problem:** Token exists but is expired or malformed
**Solutions:**
- [ ] Check token expiration time
- [ ] Verify token wasn't modified
- [ ] Try refreshing the token using refresh endpoint
- [ ] Re-login to get new token

**Check Token Expiration:**
```javascript
// Decode token to see expiration
const token = localStorage.getItem('accessToken')
const decoded = JSON.parse(atob(token.split('.')[1]))
const expiresAt = new Date(decoded.exp * 1000)
console.log('Token expires at:', expiresAt)
console.log('Is expired?', new Date() > expiresAt)
```

### Issue 3: "Access denied. User role is not admin"
**Problem:** User is logged in but doesn't have admin role
**Solutions:**
- [ ] Verify user account is an admin (check database)
- [ ] Make sure you're logged in as admin, not regular user
- [ ] Check Admin model vs User model

**Verify Admin Role:**
```javascript
// In browser console
const token = localStorage.getItem('accessToken')
const decoded = JSON.parse(atob(token.split('.')[1]))
console.log('User ID:', decoded._id)
console.log('User role:', decoded.role) // Should be 'admin'
```

## Implementation Checklist

### Backend ✅ Fixed
- [x] verifyJWT middleware now logs 401 errors
- [x] verifyAdmin middleware now logs 403 errors
- [x] Announcement controller wrapped with asyncHandler
- [x] Better error messages in middleware

### Frontend - You Need to Check
- [ ] Axios interceptor sets Authorization header correctly
- [ ] Token is stored after login
- [ ] Token is sent with announcement creation request
- [ ] Token hasn't expired

## Frontend Code Example

Here's what your announcement creation should look like:

```javascript
// API Client Setup
import axios from 'axios'

const API = axios.create({
    baseURL: process.env.REACT_APP_API_URL,
    withCredentials: true // For cookies if using them
})

// Add token to all requests
API.interceptors.request.use((config) => {
    const token = localStorage.getItem('accessToken')
    if (token) {
        config.headers.Authorization = `Bearer ${token}`
        console.log('✅ Token added to request')
    } else {
        console.warn('⚠️ No token found in localStorage')
    }
    return config
})

// Handle 401 errors
API.interceptors.response.use(
    response => response,
    error => {
        if (error.response?.status === 401) {
            console.error('❌ 401 Unauthorized - Token missing or invalid')
            // Redirect to login
            localStorage.removeItem('accessToken')
            window.location.href = '/login'
        }
        return Promise.reject(error)
    }
)

// Create Announcement
export const createAnnouncement = async (title, content) => {
    try {
        const response = await API.post('/announcement', {
            title,
            content
        })
        console.log('✅ Announcement created:', response.data)
        return response.data
    } catch (error) {
        console.error('❌ Error creating announcement:', error.response?.data || error.message)
        throw error
    }
}
```

## Still Getting 401? Checklist:

- [ ] Restart the server
- [ ] Clear browser cache/localStorage
- [ ] Re-login to get fresh token
- [ ] Verify admin user exists in database with role "admin"
- [ ] Check server logs for exact error message
- [ ] Test with cURL command to isolate frontend issue
- [ ] Verify CORS is configured correctly
- [ ] Check if token is being sent in Request Headers (DevTools)

## Testing Flow

1. ✅ Login as admin
2. ✅ Copy token from response
3. ✅ Check token in localStorage
4. ✅ Make request with that token
5. ✅ If still 401, share server logs
