'use client';

import { useTranslations } from 'next-intl';
import { useSearchParams } from 'next/navigation';
import type { ReactNode } from 'react';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';

const trigger =
  'font-semibold text-ink-soft data-active:font-bold data-active:bg-card dark:data-active:bg-background dark:data-active:border-input';

/**
 * Email and password, or a texted code: the same choice on sign-in and create-account.
 * `?method=phone` opens on the code, as for officials invited by text message.
 */
export function MethodTabs({ email, phone }: { email: ReactNode; phone: ReactNode }) {
  const t = useTranslations('auth');
  const method = useSearchParams().get('method') === 'phone' ? 'phone' : 'email';
  return (
    <Tabs defaultValue={method} className="gap-4">
      <TabsList className="w-full group-data-horizontal/tabs:h-10">
        <TabsTrigger value="email" className={trigger}>
          {t('methodEmail')}
        </TabsTrigger>
        <TabsTrigger value="phone" className={trigger}>
          {t('methodPhone')}
        </TabsTrigger>
      </TabsList>
      <TabsContent value="email">{email}</TabsContent>
      <TabsContent value="phone">{phone}</TabsContent>
    </Tabs>
  );
}
