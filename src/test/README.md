# Testing Guide

This project uses [Vitest](https://vitest.dev/) for unit testing and [React Testing Library](https://testing-library.com/react) for component testing.

## Running Tests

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

## Test Structure

Tests are located in `src/utils/__tests__/` directory:

- `scoreCalculation.test.js` - Tests for score calculation logic
- `tournament.test.js` - Tests for tournament utility functions
- `storage.test.js` - Tests for storage operations (with mocked Supabase)

## What's Tested

### Score Calculation (`scoreCalculation.test.js`)
- ✅ Regular match point calculation (game difference)
- ✅ Tournament base bonus (2 points)
- ✅ Knockout phase bonuses:
  - Quarterfinal: +1 point (total 3 bonus)
  - Semifinal: +2 points (total 4 bonus)
  - Final: +3 points (total 5 bonus)
- ✅ Group phase matches (base 2 points only)
- ✅ Edge cases (zero difference, large differences, missing scores)

### Tournament Utilities (`tournament.test.js`)
- ✅ Pair generation from players
- ✅ Tournament structure determination
- ✅ Group phase generation
- ✅ Knockout bracket generation
- ✅ Edge cases (odd number of players, various pair counts)

### Storage Operations (`storage.test.js`)
- ✅ Match saving with Supabase (mocked)
- ✅ Score entry creation
- ✅ Tournament metadata handling

## Adding New Tests

1. Create test files in `src/utils/__tests__/` or alongside components
2. Use `describe` blocks to group related tests
3. Use `it` or `test` for individual test cases
4. Mock external dependencies (like Supabase) using `vi.mock()`

## Example Test

```javascript
import { describe, it, expect } from 'vitest'
import { myFunction } from '../myModule'

describe('myFunction', () => {
  it('should do something', () => {
    const result = myFunction('input')
    expect(result).toBe('expected output')
  })
})
```

