# CCA Tenis Damas - Pair Randomizer & Match Statistics

A web application for managing women's tennis sessions at Club de Campo Armenia, randomizing pairs, and tracking match statistics. Built with React, Vite, Supabase, and deployed on Vercel.

## Features

- **Player Management**: Add and manage a pool of players (typically ~12 people)
- **Pair Randomization**: Select 4 players and generate random pairs (2 pairs), ensuring no consecutive repeats
- **Match Arrangement**: Automatically arranges which pair plays against which pair
- **Match Results**: Record match results with scores (supports multiple sets)
- **Statistics**: Track wins, losses, win rates, and other player statistics
- **Cloud Storage**: Data stored in Supabase PostgreSQL database (with localStorage fallback)
- **Mobile-Friendly**: Fully responsive design optimized for phone screens

## Getting Started

### Prerequisites

- Node.js 18+ installed
- A Supabase account (free tier available)

### Local Development Setup

1. **Clone and install dependencies:**
   ```bash
   npm install
   ```

2. **Set up Supabase:**
   - Go to [supabase.com](https://supabase.com) and create a free account
   - Create a new project
   - Go to Project Settings → API to get your project URL and anon key
   - Go to SQL Editor and run the SQL from `supabase/schema.sql` to create the tables

3. **Configure environment variables:**
   ```bash
   cp .env.example .env.local
   ```
   Then edit `.env.local` and add your Supabase credentials:
   ```
   VITE_SUPABASE_URL=your_project_url
   VITE_SUPABASE_ANON_KEY=your_anon_key
   ```

4. **Run the development server:**
   ```bash
   npm run dev
   ```

   The app will be available at `http://localhost:5173`

   **Note:** If you don't set up Supabase, the app will automatically fall back to localStorage.

### Build for Production

```bash
npm run build
```

## Deployment

### Deploy to Vercel (Recommended)

1. **Push your code to GitHub**

2. **Connect to Vercel:**
   - Go to [vercel.com](https://vercel.com)
   - Sign in with GitHub
   - Click "New Project"
   - Import your repository

3. **Add Environment Variables:**
   - In Vercel project settings, go to Environment Variables
   - Add:
     - `VITE_SUPABASE_URL` = your Supabase project URL
     - `VITE_SUPABASE_ANON_KEY` = your Supabase anon key

4. **Deploy:**
   - Vercel will automatically detect Vite and deploy
   - Your app will be live at `your-project.vercel.app`

### Supabase Database Setup

1. **Create tables:**
   - In Supabase dashboard, go to SQL Editor
   - Copy and paste the contents of `supabase/schema.sql`
   - Click "Run" to execute

2. **Verify tables:**
   - Go to Table Editor in Supabase
   - You should see three tables: `players`, `matches`, and `pair_history`

## Usage

1. **Add Players**: Go to the Players tab and add all players who might participate
2. **Randomize Pairs**: Select 4 players for the current session and generate random pairs (2 pairs) with match arrangement
3. **Record Matches**: After each match, record the results with scores (you can add multiple sets)
4. **View Statistics**: Check the Statistics tab to see player performance

## Data Storage

- **With Supabase**: Data is stored in a PostgreSQL database in the cloud, accessible from any device
- **Without Supabase**: Falls back to localStorage (browser-only, device-specific)

## Testing

The project includes comprehensive unit tests using Vitest:

```bash
# Run tests in watch mode
npm test

# Run tests once
npm test -- --run

# Run tests with UI
npm test:ui

# Run tests with coverage
npm test:coverage
```

### Test Coverage

- ✅ **Score Calculation**: Tests for point calculation, tournament bonuses, and knockout phase bonuses
- ✅ **Tournament Utilities**: Tests for pair generation, tournament structure, and bracket generation
- ✅ **Storage Operations**: Placeholder for integration tests

See `src/test/README.md` for more details.

## Tech Stack

- **Frontend**: React 18, Vite
- **Backend/Database**: Supabase (PostgreSQL)
- **Testing**: Vitest, React Testing Library
- **Deployment**: Vercel
- **Styling**: CSS with mobile-first responsive design

## Project Structure

```
cca-tenis-damas/
├── src/
│   ├── components/     # React components
│   ├── lib/            # Supabase client
│   ├── utils/          # Storage utilities and tournament logic
│   │   └── __tests__/  # Unit tests
│   ├── test/           # Test setup and configuration
│   └── App.jsx         # Main app component
├── supabase/
│   └── schema.sql      # Database schema
├── .env.example        # Environment variables template
└── vercel.json         # Vercel deployment config
```

## License

MIT

