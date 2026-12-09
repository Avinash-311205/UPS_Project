# ResilienceX

ResilienceX is organized as a React + TypeScript frontend in `frontend/` and an ASP.NET Core backend in `Backend/`.

## Run locally

Start the backend in one terminal. Configure the database and JWT key using .NET user secrets (do not commit database credentials):

```sh
cd Backend/Backend
dotnet user-secrets set "ConnectionStrings:DefaultConnection" "Server=localhost;Database=resilienceX;User=YOUR_DB_USER;Password=YOUR_DB_PASSWORD;"
dotnet user-secrets set "Jwt:Key" "YOUR_RANDOM_SECRET_KEY_AT_LEAST_32_CHARACTERS"
dotnet ef database update
dotnet run --launch-profile http
```

The HTTP launch profile listens on `http://localhost:5123`. In another terminal, start the frontend:

```sh
cd frontend
npm install
npm run dev
```

Vite proxies `/api` requests from the frontend to the backend at `http://localhost:5123`. Authenticated frontend requests include the session's JWT bearer token. The frontend is connected to the backend APIs for systems, dependencies, business operations, incidents, and impact analysis.

Apply EF migrations before running the app; in particular, the operational-data migration adds the tables used for shipments, continuity plans, temporary shipment updates, and attack-simulation results. After a user signs in, the dashboard seeds the supplied operational records for that user's tenant if they are missing. Existing tenant records are left unchanged.

The backend stores password hashes, not plaintext passwords.

## Email authentication

Registration requires a username (up to 50 characters), email, and password (at least 8 characters). Sign-in requires the registered email and password. The frontend does not contain demo-account fallbacks.

## Google sign-in

Create a Google OAuth client ID for the app's origin, then configure the same client ID for both the frontend and backend:

```sh
# frontend/.env.local
VITE_GOOGLE_CLIENT_ID=your-client-id.apps.googleusercontent.com

# Backend (from Backend/Backend)
dotnet user-secrets set "Google:ClientId" "your-client-id.apps.googleusercontent.com"
```

Google credentials are validated by the backend; a verified Google email can register or sign in. The Google button remains unavailable until the OAuth client ID is configured. Never share database passwords or commit them to source control.
