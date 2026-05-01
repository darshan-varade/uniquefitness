# Quick Fix for 401 Error - Frontend

## The Problem
Your React app is not sending the authentication token when creating announcements.

## The Solution

Your frontend axios/fetch call **must** include the Authorization header with the token:

### If Using Axios

```javascript
// ❌ WRONG - Will get 401
axios.post('/api/v1/announcement', {
    title: 'Test',
    content: 'Test content'
})

// ✅ CORRECT - Will work
import axios from 'axios'

const token = localStorage.getItem('accessToken')
axios.post('/api/v1/announcement', 
    {
        title: 'Test',
        content: 'Test content'
    },
    {
        headers: {
            'Authorization': `Bearer ${token}`
        }
    }
)
```

### Better: Use Axios Interceptor

```javascript
// setup-axios.js or api.js
import axios from 'axios'

const api = axios.create({
    baseURL: process.env.REACT_APP_API_URL,
})

// Add token to ALL requests automatically
api.interceptors.request.use((config) => {
    const token = localStorage.getItem('accessToken')
    if (token) {
        config.headers.Authorization = `Bearer ${token}`
    }
    return config
})

// Handle 401 - redirect to login
api.interceptors.response.use(
    response => response,
    error => {
        if (error.response?.status === 401) {
            localStorage.removeItem('accessToken')
            window.location.href = '/login'
        }
        return Promise.reject(error)
    }
)

export default api
```

Then use it everywhere:
```javascript
// In your component
import api from './api'

const createAnnouncement = async (title, content) => {
    const response = await api.post('/announcement', { title, content })
    return response.data
}
```

## If Using Fetch API

```javascript
const token = localStorage.getItem('accessToken')

fetch('/api/v1/announcement', {
    method: 'POST',
    headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${token}`  // ← THIS IS REQUIRED
    },
    body: JSON.stringify({
        title: 'Test',
        content: 'Test content'
    })
})
```

## Verification Checklist

- [ ] Token is stored in localStorage after login
- [ ] Axios interceptor is configured to add Authorization header
- [ ] Token is in format: `Bearer <token-string>` (NOT just the token)
- [ ] Token hasn't expired (check browser DevTools)
- [ ] Making request as logged-in admin user (not regular user)

## How to Check It's Working

1. Open **Browser DevTools** (F12)
2. Go to **Network** tab
3. Create an announcement
4. Click on the POST request to `/announcement`
5. Look for **Request Headers**
6. Should see: `Authorization: Bearer eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...`

If you see this header → Your frontend is correct!
If no Authorization header → You need to fix your axios setup!

## Common Frontend Issues

### Issue: No Authorization Header Sent
**Fix:**
```javascript
// Add this to your axios/fetch call
headers: {
    'Authorization': `Bearer ${token}`
}
```

### Issue: Token is Undefined  
**Check:**
```javascript
const token = localStorage.getItem('accessToken')
console.log('Token:', token)  // Should show token string, not undefined
```

### Issue: Token Works for Some APIs but Not Announcements
**Check:** Verify announcement route has `verifyJWT` middleware in [src/routes/announcement.route.js](src/routes/announcement.route.js)

### Issue: Getting 403 Instead of 401
**This is better!** It means:
- ✅ Authentication passed (token is valid)
- ❌ Authorization failed (user is not admin)

Check that logged-in user has `role: "admin"` in database.

---

**Still getting 401?** Check the server logs after creating announcement and share any error messages.
