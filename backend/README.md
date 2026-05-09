# Backend Folder

This folder is reserved for the backend API server.

## Setup Instructions

1. Create your backend structure (e.g., Node.js/Express, Python/Django, etc.)
2. Initialize package management:
   ```bash
   npm init -y
   ```
3. Install dependencies as needed
4. Configure CORS to allow requests from `http://localhost:5173`

## Example: Node.js/Express Backend

```bash
npm install express cors dotenv
```

Configure server to listen on port 5000 (or your preferred port) with CORS enabled.

## API Integration

In the frontend, configure the API base URL in an environment variable:
- Development: `http://localhost:5000`
- Production: Your deployed API URL
