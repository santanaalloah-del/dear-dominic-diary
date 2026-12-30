import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import {
  Outlet,
  Link,
  createRootRouteWithContext,
  useRouter,
  HeadContent,
  Scripts,
} from "@tanstack/react-router";
import { useEffect, type ReactNode } from "react";
import { supabase } from "@/integrations/supabase/client";
import { refreshDiarioPushRegistration } from "@/lib/push-notifications";

const ONESIGNAL_APP_ID = "16858aa1-a487-41b1-9ac6-1a97684f240b";
const ONESIGNAL_SAFARI_WEB_ID = "web.onesignal.auto.44737891-769a-4856-a052-0f3c94719003";

import appCss from "../styles.css?url";
import visualSystemCss from "../visual-system.css?url";
import artDirectionCss from "../diary-art-direction.css?url";
import cozyGameUiCss from "../cozy-game-ui.css?url";
import { reportLovableError } from "../lib/lovable-error-reporting";
import { useTimeMood } from "../lib/time-mood";

function NotFoundComponent() {
  return (
    <div className="flex min-h-screen items-center justify-center bg-background px-4">
      <div className="max-w-md text-center">
        <h1 className="text-7xl font-bold text-foreground">404</h1>
        <h2 className="mt-4 text-xl font-semibold text-foreground">Page not found</h2>
        <p className="mt-2 text-sm text-muted-foreground">
          The page you're looking for doesn't exist or has been moved.
        </p>
        <div className="mt-6">
          <Link
            to="/"
            className="inline-flex items-center justify-center rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground transition-colors hover:bg-primary/90"
          >
            Go home
          </Link>
        </div>
      </div>
    </div>
  );
}

function ErrorComponent({ error, reset }: { error: Error; reset: () => void }) {
  console.error(error);
  const router = useRouter();
  useEffect(() => {
    reportLovableError(error, { boundary: "tanstack_root_error_component" });
  }, [error]);

  return (
    <div className="flex min-h-screen items-center justify-center bg-background px-4">
      <div className="max-w-md text-center">
        <h1 className="text-xl font-semibold tracking-tight text-foreground">
          This page didn't load
        </h1>
        <p className="mt-2 text-sm text-muted-foreground">
          Something went wrong on our end. You can try refreshing or head back home.
        </p>
        <div className="mt-6 flex flex-wrap justify-center gap-2">
          <button
            onClick={() => {
              router.invalidate();
              reset();
            }}
            className="inline-flex items-center justify-center rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground transition-colors hover:bg-primary/90"
          >
            Try again
          </button>
          <a
            href="/"
            className="inline-flex items-center justify-center rounded-md border border-input bg-background px-4 py-2 text-sm font-medium text-foreground transition-colors hover:bg-accent"
          >
            Go home
          </a>
        </div>
      </div>
    </div>
  );
}

export const Route = createRootRouteWithContext<{ queryClient: QueryClient }>()({
  head: () => ({
    meta: [
      { charSet: "utf-8" },
      { name: "viewport", content: "width=device-width, initial-scale=1" },
      { title: "Diário" },
      { name: "description", content: "A private corner for the pieces of a life." },
      { name: "author", content: "Diário" },
      { property: "og:title", content: "Diário" },
      { property: "og:description", content: "A private corner for the pieces of a life." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
    links: [
      {
        rel: "stylesheet",
        href: appCss,
      },
      {
        rel: "stylesheet",
        href: visualSystemCss,
      },
      {
        rel: "stylesheet",
        href: artDirectionCss,
      },
      {
        rel: "stylesheet",
        href: cozyGameUiCss,
      },
      { rel: "icon", href: "/favicon.png", type: "image/png" },
      { rel: "apple-touch-icon", href: "/apple-touch-icon.png" },
      { rel: "manifest", href: "/manifest.webmanifest" },
      { rel: "preconnect", href: "https://cdn.onesignal.com" },
      { rel: "preconnect", href: "https://fonts.googleapis.com" },
      { rel: "preconnect", href: "https://fonts.gstatic.com", crossOrigin: "anonymous" },
      { rel: "stylesheet", href: "https://fonts.googleapis.com/css2?family=Caveat:wght@400;500;600&family=Cormorant+Garamond:ital,wght@0,300;0,400;0,500;0,600;0,700;1,300;1,400;1,500&family=Libre+Franklin:wght@300;400;500;600;700&display=swap" },
    ],
  }),
  shellComponent: RootShell,
  component: RootComponent,
  notFoundComponent: NotFoundComponent,
  errorComponent: ErrorComponent,
});

function VisualThemeSync() {
  const { visualTheme } = useTimeMood();

  useEffect(() => {
    const root = document.documentElement;
    root.style.setProperty("--background", visualTheme.background);
    root.style.setProperty("--foreground", visualTheme.text);
    root.style.setProperty("--card", visualTheme.surfaceRaised);
    root.style.setProperty("--surface", visualTheme.surface);
    root.style.setProperty("--surface-raised", visualTheme.surfaceRaised);
    root.style.setProperty("--surface-deep", visualTheme.surfaceDeep);
    root.style.setProperty("--text", visualTheme.text);
    root.style.setProperty("--text-soft", visualTheme.textSoft);
    root.style.setProperty("--muted-foreground", visualTheme.textSoft);
    root.style.setProperty("--interactive", visualTheme.accent);
    root.style.setProperty("--accent-soft", visualTheme.accent);
    root.style.setProperty("--ink", visualTheme.accentDeep);
    root.style.setProperty("--border", visualTheme.border);
    root.style.setProperty("--divider", visualTheme.divider);
    root.style.setProperty("--grain-opacity", String(visualTheme.grainOpacity));
    root.dataset.diarioTimeTheme = "continuous";
  }, [visualTheme]);

  return null;
}

function RootShell({ children }: { children: ReactNode }) {
  return (
    <html lang="en">
      <head>
        <HeadContent />
      </head>
      <body>
        <VisualThemeSync />
        {children}
        <Scripts />
      </body>
    </html>
  );
}

function OneSignalBootstrap() {
  useEffect(() => {
    if (typeof window === "undefined") return;

    const w = window as any;
    w.OneSignalDeferred = w.OneSignalDeferred || [];
    let disposed = false;
    let authSubscription: { unsubscribe: () => void } | null = null;
    let pushSubscription: any = null;
    let onSubscriptionChange: (() => void) | null = null;

    w.OneSignalDeferred.push(async (OneSignal: any) => {
      await OneSignal.init({
        appId: ONESIGNAL_APP_ID,
        safari_web_id: ONESIGNAL_SAFARI_WEB_ID,
        serviceWorkerPath: "/OneSignalSDKWorker.js",
        serviceWorkerParam: { scope: "/" },
        notifyButton: { enable: false },
        allowLocalhostAsSecureOrigin: true,
      });
      if (disposed) return;

      const refreshCurrentSession = async () => {
        const { data } = await supabase.auth.getSession();
        if (!disposed && data.session?.user.id) {
          await refreshDiarioPushRegistration(data.session.user.id, OneSignal);
        }
      };

      authSubscription = supabase.auth.onAuthStateChange((_event, session) => {
        if (session?.user.id) {
          void refreshDiarioPushRegistration(session.user.id, OneSignal).catch((error) => {
            console.warn("Could not refresh OneSignal registration after auth change:", error);
          });
        }
      }).data.subscription;

      onSubscriptionChange = () => {
        void refreshCurrentSession().catch((error) => {
          console.warn("Could not refresh changed OneSignal subscription:", error);
        });
      };
      pushSubscription = OneSignal.User?.PushSubscription;
      pushSubscription?.addEventListener?.("change", onSubscriptionChange);
      await refreshCurrentSession();
    });

    if (!document.querySelector('script[data-diario-onesignal="true"]')) {
      const script = document.createElement("script");
      script.src = "https://cdn.onesignal.com/sdks/web/v16/OneSignalSDK.page.js";
      script.defer = true;
      script.dataset.diarioOnesignal = "true";
      document.head.appendChild(script);
    }

    return () => {
      disposed = true;
      authSubscription?.unsubscribe();
      if (onSubscriptionChange) {
        pushSubscription?.removeEventListener?.("change", onSubscriptionChange);
      }
    };
  }, []);

  return null;
}

function RootComponent() {
  const { queryClient } = Route.useRouteContext();

  return (
    <QueryClientProvider client={queryClient}>
      <OneSignalBootstrap />
      {/* Required: nested routes render here. Removing <Outlet /> breaks all child routes. */}
      <Outlet />
    </QueryClientProvider>
  );
}
