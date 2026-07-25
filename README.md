# Keenenter Chat - Frontend

This is the React frontend for the Keenenter Web Chat Application. It contains both the visitor chat widget and the administrative portal dashboard.

## Setup Instructions

1. **Install Dependencies**
   Run the following command in your terminal to install the project dependencies:
   ```bash
   npm install
   ```

   *Note: If you are running on Windows, you may need to install the native platform binding for Vite/Rolldown locally:*
   ```bash
   npm install @rolldown/binding-win32-x64-msvc --no-save
   ```

2. **Configure Environment Variables**
   Create a `.env` file in the root of the frontend folder and configure the API URL of your backend:
   ```env
   VITE_API_BASE_URL=http://localhost:5276
   ```

3. **Run Development Server**
   Start the local development server:
   ```bash
   npm run dev
   ```
   The application will run locally at `http://localhost:5173`.

4. **Build for Production**
   Generate production-ready assets:
   ```bash
   npm run build
   ```
   The output files will be built in the `dist` directory.
