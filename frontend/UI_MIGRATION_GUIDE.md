# UI Migration Guide: Moving API Layer to New Next.js Template

## Overview
This guide helps you migrate your existing API layer (services, hooks, types) to a new Next.js UI template while preserving all backend functionality.

## 🚀 Quick Start

### Step 1: Run Migration Script
```bash
# Make script executable
chmod +x migrate-api.sh

# Run migration (replace with your new template path)
./migrate-api.sh /path/to/your/new-nextjs-template
```

## 📋 Manual Migration Steps

### Step 2: Install Required Dependencies

In your new UI template, install these dependencies:

```bash
# Core dependencies
npm install @tanstack/react-query axios

# UI dependencies (if not already installed)
npm install lucide-react sonner

# Development dependencies
npm install -D @types/node
```

### Step 3: Copy Essential Providers

Copy these provider files to your new template:

#### A. Query Provider
```typescript
// src/providers/QueryProvider.tsx
'use client';

import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { ReactQueryDevtools } from '@tanstack/react-query-devtools';
import { useState } from 'react';

export function QueryProvider({ children }: { children: React.ReactNode }) {
  const [queryClient] = useState(
    () =>
      new QueryClient({
        defaultOptions: {
          queries: {
            staleTime: 60 * 1000, // 1 minute
            refetchOnWindowFocus: false,
          },
        },
      })
  );

  return (
    <QueryClientProvider client={queryClient}>
      {children}
      <ReactQueryDevtools initialIsOpen={false} />
    </QueryClientProvider>
  );
}
```

#### B. Toast Provider
```typescript
// src/providers/ToastProvider.tsx
'use client';

import { createContext, useContext } from 'react';
import { toast } from 'sonner';

interface ToastContextType {
  success: (message: string) => void;
  error: (message: string) => void;
  info: (message: string) => void;
}

const ToastContext = createContext<ToastContextType | null>(null);

export function ToastProvider({ children }: { children: React.ReactNode }) {
  const contextValue: ToastContextType = {
    success: (message: string) => toast.success(message),
    error: (message: string) => toast.error(message),
    info: (message: string) => toast.info(message),
  };

  return (
    <ToastContext.Provider value={contextValue}>
      {children}
    </ToastContext.Provider>
  );
}

export const useToastContext = () => {
  const context = useContext(ToastContext);
  if (!context) {
    throw new Error('useToastContext must be used within ToastProvider');
  }
  return context;
};
```

#### C. Auth Context
```typescript
// src/contexts/AuthContext.tsx
'use client';

import { createContext, useContext, useReducer, useEffect } from 'react';
import { User, AuthState, AuthAction, AuthMeResponse } from '@/types/auth';
import { apiService } from '@/services/api/base';
import { ENDPOINTS } from '@/services/api/endpoints';

const AuthContext = createContext<{
  state: AuthState;
  dispatch: React.Dispatch<AuthAction>;
} | null>(null);

function authReducer(state: AuthState, action: AuthAction): AuthState {
  switch (action.type) {
    case 'LOGIN_SUCCESS':
      return {
        ...state,
        user: action.payload,
        isAuthenticated: true,
        loading: false,
      };
    case 'LOGOUT':
      return {
        ...state,
        user: null,
        isAuthenticated: false,
        loading: false,
      };
    case 'SET_LOADING':
      return {
        ...state,
        loading: action.payload,
      };
    default:
      return state;
  }
}

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [state, dispatch] = useReducer(authReducer, {
    user: null,
    isAuthenticated: false,
    loading: true,
  });

  useEffect(() => {
    const checkAuth = async () => {
      const token = localStorage.getItem('authToken');
      if (token) {
        try {
          const response: AuthMeResponse = await apiService.get(ENDPOINTS.AUTH.ME);
          if (response.success && response.user) {
            dispatch({ type: 'LOGIN_SUCCESS', payload: response.user });
          } else {
            localStorage.removeItem('authToken');
            dispatch({ type: 'LOGOUT' });
          }
        } catch (error) {
          localStorage.removeItem('authToken');
          dispatch({ type: 'LOGOUT' });
        }
      } else {
        dispatch({ type: 'LOGOUT' });
      }
      dispatch({ type: 'SET_LOADING', payload: false });
    };

    const timer = setTimeout(checkAuth, 100);
    return () => clearTimeout(timer);
  }, []);

  return (
    <AuthContext.Provider value={{ state, dispatch }}>
      {children}
    </AuthContext.Provider>
  );
}

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within AuthProvider');
  }
  return context;
};
```

### Step 4: Update Root Layout

Update your new template's `src/app/layout.tsx`:

```typescript
import { QueryProvider } from '@/providers/QueryProvider';
import { ToastProvider } from '@/providers/ToastProvider';
import { AuthProvider } from '@/contexts/AuthContext';
import { Toaster } from 'sonner';

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en">
      <body>
        <QueryProvider>
          <AuthProvider>
            <ToastProvider>
              {children}
              <Toaster position="top-right" />
            </ToastProvider>
          </AuthProvider>
        </QueryProvider>
      </body>
    </html>
  );
}
```

### Step 5: Environment Variables

Copy your `.env.local` file or add these variables to your new template:

```bash
# API Configuration
NEXT_PUBLIC_API_BASE_URL=your_api_base_url
NEXT_PUBLIC_APP_ENV=development

# Add any other environment variables your API needs
```

### Step 6: Update Package.json Scripts (if needed)

Ensure your new template has these scripts:

```json
{
  "scripts": {
    "dev": "next dev",
    "build": "next build",
    "start": "next start",
    "lint": "next lint"
  }
}
```

## 🔧 Integration Steps

### Step 7: Create Sample Pages Using Your API

Create a test page to verify the API integration:

```typescript
// src/app/test-api/page.tsx
'use client';

import { useAuth } from '@/contexts/AuthContext';
import { useSubscriptionStatus } from '@/hooks/api/useSubscription';

export default function TestApiPage() {
  const { state } = useAuth();
  const { data: subscription, isLoading } = useSubscriptionStatus();

  if (isLoading) return <div>Loading...</div>;

  return (
    <div className="p-8">
      <h1>API Integration Test</h1>
      <div className="mt-4">
        <h2>Auth Status:</h2>
        <pre>{JSON.stringify(state, null, 2)}</pre>
      </div>
      <div className="mt-4">
        <h2>Subscription Status:</h2>
        <pre>{JSON.stringify(subscription, null, 2)}</pre>
      </div>
    </div>
  );
}
```

### Step 8: Update Import Paths (if needed)

If your new template has different folder structure, update import paths in:
- API hooks
- Service files
- Type imports

## 🎨 UI Development

### Step 9: Build New UI Components

Now you can focus on building new UI components using your new template's design system while using the existing API hooks:

```typescript
// Example: New Plans Page Component
'use client';

import { usePublicAgencyPlans } from '@/hooks/api/usePublicPlans';
import { useCreateCheckoutSession } from '@/hooks/api/useSubscription';

export default function NewPlansPage() {
  const { data: plans, isLoading } = usePublicAgencyPlans();
  const createCheckout = useCreateCheckoutSession();

  // Use your new UI template's components here
  // The API logic remains the same!
  
  return (
    <div>
      {/* Your new UI design */}
      {plans?.map(plan => (
        <div key={plan._id}>
          {/* New UI components with same data */}
        </div>
      ))}
    </div>
  );
}
```

## ✅ Verification Checklist

- [ ] All API files copied successfully
- [ ] Dependencies installed
- [ ] Providers added to layout
- [ ] Environment variables configured
- [ ] Test page shows API data
- [ ] No TypeScript errors
- [ ] Authentication works
- [ ] API calls return expected data

## 🚨 Common Issues & Solutions

### Issue: Import path errors
**Solution:** Update import paths to match new template structure

### Issue: Missing dependencies
**Solution:** Install missing packages: `npm install @tanstack/react-query axios`

### Issue: Environment variables not working
**Solution:** Ensure `.env.local` is in root directory and variables start with `NEXT_PUBLIC_`

### Issue: API calls failing
**Solution:** Check API base URL in environment variables and network requests

## 📞 Support

If you encounter issues:
1. Check browser console for errors
2. Verify API endpoints are accessible
3. Ensure all providers are properly wrapped
4. Test with the sample test page first

---

**Next Steps:** Once API integration is verified, you can focus entirely on building your new UI components using your template's design system while leveraging all existing backend functionality!