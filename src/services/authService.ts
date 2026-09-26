/**
 * @file src/services/authService.ts
 * @description Supabase Authentication & Profile Database Queries
 * 
 * FOR BEGINNERS:
 * When a user signs up using Supabase Auth, their authentication identity is stored
 * in Supabase's internal `auth.users` table.
 * To store extra custom information (like role: 'patient' | 'doctor' | 'admin', full_name, phone),
 * we sync it to our custom public `profiles` PostgreSQL table.
 */

import { supabase, isSupabaseConfigured } from './supabaseClient';
import { UserProfile, UserRole } from '../types';

/**
 * Fetch a user's profile by their unique UUID from the 'profiles' PostgreSQL table
 */
export async function getUserProfile(userId: string): Promise<UserProfile | null> {
  if (!isSupabaseConfigured || !supabase) {
    return null;
  }

  try {
    const { data, error } = await supabase
      .from('profiles')
      .select('*')
      .eq('id', userId)
      .single();

    if (error) {
      console.warn('Could not fetch profile from Supabase:', error.message);
      return null;
    }

    return data as UserProfile;
  } catch (err) {
    console.error('Unexpected error fetching profile:', err);
    return null;
  }
}

/**
 * Upsert / Create a user's profile row in the 'profiles' PostgreSQL table
 */
export async function upsertUserProfile(profile: UserProfile): Promise<{ success: boolean; error?: string }> {
  if (!isSupabaseConfigured || !supabase) {
    return { success: true }; // Local demo mode
  }

  try {
    const { error } = await supabase
      .from('profiles')
      .upsert({
        id: profile.id,
        full_name: profile.full_name,
        email: profile.email,
        role: profile.role,
        phone: profile.phone || '',
      });

    if (error) {
      return { success: false, error: error.message };
    }

    return { success: true };
  } catch (err: any) {
    return { success: false, error: err.message || 'Failed to save profile' };
  }
}
