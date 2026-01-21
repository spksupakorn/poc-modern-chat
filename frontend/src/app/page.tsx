'use client';

import { useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { authService } from '@/services/auth.service';

export default function Home() {
  const router = useRouter();

  useEffect(() => {
    // Check authentication and redirect
    const checkAuth = () => {
      if (authService.isAuthenticated()) {
        router.push('/inbox');
      } else {
        router.push('/login');
      }
    };
    
    checkAuth();
  }, [router]);

  return (
    <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-blue-500 via-purple-500 to-pink-500">
      <div className="text-center">
        <div className="relative">
          <div className="animate-spin rounded-full h-20 w-20 border-4 border-white/20 mx-auto"></div>
          <div className="animate-spin rounded-full h-20 w-20 border-t-4 border-white absolute top-0 left-1/2 transform -translate-x-1/2"></div>
        </div>
        <p className="mt-6 text-white font-semibold text-lg">Loading Modern Chat...</p>
      </div>
    </div>
  );
}
